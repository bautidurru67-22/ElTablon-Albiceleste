"""Discover public Mayores cards on fresh pages to avoid stale season filters."""
import json
import re
import time
import sys
from playwright.sync_api import expect
from playwright.sync_api import sync_playwright

BASE = "https://www.femebal.com/tournament-tracker/"
CARD = ".tournament-box.clickable"

def open_catalog(browser):
    p = browser.new_page(locale="es-AR")
    p.set_default_timeout(20000)
    response = p.goto(BASE+"?noAdv=0", wait_until="domcontentloaded")
    if not response or not response.ok:
        raise RuntimeError("Catalog unavailable")
    p.get_by_role("link",name="Femebal Community App").wait_for(state="attached")
    p.on("response",lambda res: p.close() if res.status in (403,429) and res.url.startswith(BASE) else None)
    p.get_by_text("Ver otras temporadas", exact=False).last.click()
    expect(p.get_by_role("combobox").first).to_have_text(re.compile("20[0-9]{2}"),timeout=20000)
    p.get_by_role("combobox").first.click()
    p.get_by_role("option", name=re.compile("^20[0-9]{2}$")).first.wait_for()
    return p

def select(p, year, branch):
    year_option=p.get_by_role("option", name=year, exact=True)
    if year_option.get_attribute("aria-selected")=="true":
        p.keyboard.press("Escape")
    else:
        year_option.click()
    expect(p.get_by_role("combobox").first).to_contain_text(year,timeout=15000)
    time.sleep(3)
    p.get_by_role("combobox").nth(1).click()
    choice=p.get_by_role("option", name=branch, exact=True)
    if choice.is_disabled():
        print(year,branch,"disabled",file=sys.stderr)
        return []
    choice.click()
    expect(p.get_by_role("combobox").nth(1)).to_contain_text(branch,timeout=15000)
    p.get_by_role("combobox").nth(2).click()
    option = p.get_by_role("option", name=re.compile("^Mayores"))
    count = int(re.search(r"\((\d+) torneos?\)", option.inner_text())[1])
    option.click()
    p.locator(CARD).nth(count-1).wait_for()
    cards = p.locator(CARD).evaluate_all("""xs => xs.map(x => [
        x.parentElement.parentElement.parentElement.parentElement.innerText.split('\\n')[0],
        x.innerText.split('\\n').pop()])""")
    if len(cards)!=count or len(set(map(tuple,cards)))!=count:
        raise ValueError("Ambiguous catalog")
    expect(p.get_by_role("combobox").first).to_contain_text(year)
    expect(p.get_by_role("combobox").nth(1)).to_contain_text(branch)
    return cards

def discover(browser, resolve=False):
    p=open_catalog(browser)
    years=[s.strip() for s in p.get_by_role("option").all_inner_texts()
           if re.fullmatch("20[0-9]{2}",s.strip()) and int(s)>=2024]
    p.close()
    for year in years:
        for branch in ("Masculino","Femenino"):
            time.sleep(5)
            p=open_catalog(browser)
            cards=select(p,year,branch)
            p.close()
            for i,(division,title) in enumerate(cards):
                row=dict(season=year,branch=branch,division=division,title=title)
                if resolve:
                    time.sleep(10)
                    p=open_catalog(browser)
                    if select(p,year,branch)!=cards:
                        raise RuntimeError("Catalog changed")
                    p.locator(CARD).nth(i).click()
                    p.wait_for_url(re.compile("^"+re.escape(BASE)+"[^/?#]+$"))
                    row["source_url"]=p.url
                    p.close()
                yield row

if __name__=="__main__":
    import sys
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for record in discover(browser,"--resolve" in sys.argv):
            print(json.dumps(record,ensure_ascii=False),flush=True)
        browser.close()
