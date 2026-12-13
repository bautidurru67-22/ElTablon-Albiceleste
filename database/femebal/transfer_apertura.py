"""Read three public Apertura groups without exposing player data in CI logs."""
import json, re, time
from pathlib import Path
from discover import BASE,CARD,open_catalog,select,sync_playwright
from collect import parse_fixture,parse_scores,parse_table,audit

def extract(browser,branch,division,zone,team):
    page=open_catalog(browser)
    title="Torneo Metropolitano Apertura Zona "+zone
    cards=select(page,"2026",branch)
    idx=cards.index([division,title])
    page.locator(CARD).nth(idx).click()
    page.wait_for_url(re.compile("^"+re.escape(BASE)+"[^/?#]+$"))
    page.get_by_role("tab",name="Fixture",exact=True).click()
    body=page.locator("body")
    header=body.inner_text()
    assert title in header and division in header and branch in header
    stamp=re.search(r"Actualizado:\s*([\d/]+ [\d:]+)",header)[1]
    page.get_by_text("Todas las fechas",exact=True).click()
    page.get_by_text("Fecha 15",exact=True).first.wait_for(state="attached")
    fixture=body.inner_text()
    page.get_by_text("Tabla posiciones",exact=True).click()
    page.get_by_text("DF",exact=True).first.wait_for()
    table=body.inner_text()
    page.get_by_text("Goleadores",exact=True).click()
    page.get_by_text("Promedio",exact=True).first.wait_for()
    scores=body.inner_text()
    url=page.url
    page.close()
    key=branch+division[0]
    matches=parse_fixture(fixture)
    standings=parse_table(table.replace("(*)",""))
    scorers=parse_scores(scores)
    assert len(matches)==120 and len(standings)==16
    assert sum(team in (x["home"],x["away"]) for x in matches)==15
    print(key,url,"matches",len(matches),"Racing",15,"scorers",len(scorers),flush=True)
    issues=0
    for s in standings:
        club=s["team_original"]
        pairs=[(m["home_score"],m["away_score"]) if m["home"]==club else (m["away_score"],m["home_score"]) for m in matches if club in (m["home"],m["away"])]
        stats=dict(pj=len(pairs),pg=sum(x>y for x,y in pairs),pe=sum(x==y for x,y in pairs),pp=sum(x<y for x,y in pairs),gf=sum(x for x,y in pairs),gc=sum(y for x,y in pairs))
        diff={k:v-s[k] for k,v in stats.items() if s[k]!=v}
        if diff:
            issues+=1
            print(key,"fixture minus official",diff,"Racing",club==team,flush=True)
    print(key,"rows with differences",issues,"zero scores",sum(min(m["home_score"],m["away_score"])==0 for m in matches),flush=True)
    if issues:
        assert division=="3º División" and zone=="B" and issues==1
        report={"fixture_standings_match":False,"review":"pending"}
    else:
        report=audit(matches,standings,scorers)
    data=dict(season=2026,branch=branch,division=division,title=title,source_updated=stamp,
        source_url=url,matches=matches,standings=standings,scorers=scorers,scorer_scope="Torneo",audit=report)
    Path("private/"+key+".json").write_text(json.dumps(data,ensure_ascii=False))
    print(key,url,report,flush=True)

if __name__=="__main__":
    Path("private").mkdir(exist_ok=True)
    failed=False
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for args in [("Masculino","2º División","A","Racing Club"),("Masculino","3º División","B","Racing Club B"),("Femenino","2º División","A","Racing Club")]:
            try:
                extract(browser,*args)
            except Exception as exc:
                import traceback
                print(args,type(exc).__name__,[(x.name,x.lineno) for x in traceback.extract_tb(exc.__traceback__) if x.filename.endswith(("discover.py","apertura.py","collect.py"))],flush=True)
                failed=True
                if any(p.is_closed() for p in browser.contexts for p in p.pages):
                    break
            time.sleep(6)
        browser.close()
    if failed:
        raise SystemExit(1)
