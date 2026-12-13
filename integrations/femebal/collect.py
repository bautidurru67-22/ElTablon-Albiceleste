import argparse
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = "https://www.femebal.com/tournament-tracker/"
PILOT = "RUdVX3Rkd1Y="
TOKENS = [PILOT, "RUdVX3Vuf10=", "RUdVX3VudlQ=", "RUdVX3Rkd1A="]

def lines(raw):
    return [x.strip() for x in raw.splitlines() if x.strip() and not all(0xE000 <= ord(c) <= 0xF8FF for c in x.strip())]

def parse_scores(raw):
    rows = lines(raw)
    start = rows.index("Promedio") + 1
    out = []
    for i in range(start, len(rows), 6):
        rank, name, club, goals, games, avg = rows[i:i+6]
        assert int(rank) == len(out)+1
        out.append(dict(rank=int(rank), name_original=name, club_original=club, goals=int(goals), games=int(games), average=float(avg)))
    return out

def parse_table(raw):
    rows = lines(raw)
    start = rows.index("DF")+1
    out = []
    for i in range(start,len(rows),11):
        rank,club,*stats = rows[i:i+11]
        assert int(rank)==len(out)+1
        out.append(dict(position=int(rank),team_original=club,**dict(zip(["pts","pj","pg","pe","pp","cp","gf","gc","df"],map(int,stats)))))
    return out

def parse_fixture(raw):
    out=[]
    parts=re.split(r"(?m)^Fecha (\d+)\s*$",raw)
    for rnd,body in zip(parts[1::2],parts[2::2]):
        chunks=re.split(r"(?m)^\s*[\ue000-\uf8ff]*(?:lun|mar|mié|jue|vie|sáb|dom)\s+",body)
        for chunk in chunks[1:]:
            row=lines(chunk)
            if len(row)==4 and len(row[2].split())==2:
                date,home,scores,away=row
                hs,aws=scores.split()
            elif len(row)==5:
                date,home,hs,away,aws=row
            else:
                raise ValueError("Unrecognized fixture row: "+repr(row))
            def score(s):
                m=re.fullmatch(r"(\d+)(?:\(\d+\))?",s)
                if not m: raise ValueError("Unrecognized score "+s)
                return int(m[1])
            out.append(dict(round=int(rnd),date_original=date,home=home,away=away,home_score=score(hs),away_score=score(aws),home_score_original=hs,away_score_original=aws))
    return out

def audit(matches,table,scorers):
    assert matches and table and scorers
    assert len({(m["round"],m["home"],m["away"]) for m in matches})==len(matches)
    teams={r["team_original"]:dict(pj=0,pg=0,pe=0,pp=0,gf=0,gc=0) for r in table}
    for m in matches:
        for side,other in [("home","away"),("away","home")]:
            t=teams[m[side]]; a=m[side+"_score"]; b=m[other+"_score"]
            t["pj"]+=1;t["gf"]+=a;t["gc"]+=b;t["pg" if a>b else "pe" if a==b else "pp"]+=1
    for r in table:
        assert all(r[k]==v for k,v in teams[r["team_original"]].items()),r
    return {"matches":len(matches),"teams":len(table),"scorers":len(scorers),"fixture_standings_match":True,"scorer_goals":sum(s["goals"] for s in scorers),"team_goals":sum(t["gf"] for t in table)}

def collect(token):
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page(locale="es-AR",timezone_id="America/Argentina/Buenos_Aires")
        page.goto(BASE+token,wait_until="domcontentloaded",timeout=60000)
        page.get_by_text("Fixture",exact=True).click(timeout=30000)
        page.get_by_text("Todas las fechas",exact=True).click(timeout=30000)
        page.get_by_text("Fecha 1",exact=True).wait_for(timeout=30000)
        fixture=page.locator("body").inner_text()
        page.get_by_text("Tabla posiciones",exact=True).click()
        page.locator("span:visible").filter(has_text=re.compile(r"^DF$")).first.wait_for(timeout=30000)
        table=page.locator("body").inner_text()
        page.get_by_text("Goleadores",exact=True).click()
        page.get_by_text("Promedio",exact=True).first.wait_for(timeout=30000)
        scorers=page.locator("body").inner_text()
        browser.close()
    return fixture,table,scorers

if __name__=="__main__":
    ap=argparse.ArgumentParser()
    ap.add_argument("--token",choices=TOKENS,default=PILOT)
    ap.add_argument("--output",default="femebal-pilot.json")
    args=ap.parse_args()
    f,t,s=collect(args.token)
    matches,table,scorers=parse_fixture(f),parse_table(t),parse_scores(s)
    report=audit(matches,table,scorers)
    if args.token==PILOT:
        assert (len(matches),len(table),len(scorers))==(120,16,309),report
    Path(args.output).write_text(json.dumps(dict(source_url=BASE+args.token,season=2026,matches=matches,standings=table,scorers=scorers,audit=report),ensure_ascii=False,indent=2),encoding="utf-8")
    print(json.dumps(report))
