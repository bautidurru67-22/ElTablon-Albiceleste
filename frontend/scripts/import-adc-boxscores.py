#!/usr/bin/env python3
"""Import only validated official AdC box scores into the public archive.
No credentials, no private API, no guessed endpoints. The manifest is populated
from the public fixture and reconciled with the archive's existing match keys.
"""
import argparse
import json
import re
import time
from html.parser import HTMLParser
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "data/adc-2026-manifest.json"
EVIDENCE = ROOT / "public/archivo/rd-evidence-basquet.json"
REPORT = ROOT / "data/adc-2026-import-report.json"

class Tables(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.tables, self.table, self.row, self.cell = [], None, None, None
        self.hidden_span = 0
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.hidden_span:
            if tag == "span": self.hidden_span += 1
            return
        if self.cell is not None and tag == "span" and "d-none" in a.get("class", "").split():
            self.hidden_span = 1
            return
        if tag == "table" and "tabla-estadisticas" in a.get("class", "").split():
            self.table = []
        elif self.table is not None:
            if tag == "tr": self.row = []
            elif tag in ("td", "th") and self.row is not None: self.cell = []
    def handle_data(self, data):
        if self.cell is not None and not self.hidden_span: self.cell.append(data)
    def handle_endtag(self, tag):
        if self.hidden_span:
            if tag == "span": self.hidden_span -= 1
            return
        if self.table is None: return
        if tag in ("td", "th") and self.cell is not None and self.row is not None:
            self.row.append(" ".join("".join(self.cell).split()))
            self.cell = None
        elif tag == "tr" and self.row is not None:
            self.table.append(self.row)
            self.row = None
        elif tag == "table":
            self.tables.append(self.table)
            self.table = self.row = self.cell = None

INT_COLS = {"points": 4, "defensive_rebounds": 11, "offensive_rebounds": 12,
            "rebounds": 13, "assists": 14, "steals": 15, "turnovers": 16,
            "blocks": 17, "blocks_received": 18, "fouls_committed": 19,
            "fouls_received": 20, "valuation": 21, "plus_minus": 22}
SHOT_COLS = {"two_pointers": 5, "three_pointers": 7, "free_throws": 9}
TOTAL_COLS = [("Puntos",2),("Tiros de 2",3),("Tiros de 3",5),
              ("Tiros libres",7),("Rebotes",11),("Rebotes defensivos",9),
              ("Rebotes ofensivos",10),("Asistencias",12),("Robos",13),
              ("Pérdidas",14),("Tapones",15),("Faltas",17),("Valoración",19)]

def parse_table(rows, expected):
    headers = next((r for r in rows if len(r) == 23 and r[2].lower() == "nombre"), None)
    if not headers or headers[3].lower() != "min" or headers[4].upper() != "PTOS":
        raise ValueError("encabezado inesperado")
    totals = next((r for r in rows if len(r) == 21 and r[0].lower() == "totales"), None)
    if not totals or int(totals[2]) != expected: raise ValueError("total no coincide")
    players = []
    for r in rows:
        if len(r) != 23 or not re.fullmatch(r"\d+\s*\*?", r[1]):
            continue
        if not r[2] or not re.fullmatch(r"\d+:\d{2}", r[3]):
            raise ValueError("jugador sin tiempo o nombre")
        item = {"number": int(r[1].replace("*","").strip()), "name": r[2],
                "starter": "*" in r[1], "played": r[3] != "00:00", "minutes": r[3]}
        for field, index in INT_COLS.items(): item[field] = int(r[index])
        for field, index in SHOT_COLS.items():
            value = re.sub(r"\s+", "", r[index])
            if re.fullmatch(r"\d+/\d+", value):
                made, attempted = map(int, value.split("/"))
                if made <= attempted: item[field] = f"{made}/{attempted}"
        made = {k: int(item[k].split("/")[0]) for k in SHOT_COLS if k in item}
        if len(made)!=3 or 2*made["two_pointers"]+3*made["three_pointers"]+made["free_throws"] != item["points"]:
            # AdC sometimes exposes a scoring/shot mismatch. Preserve the
            # validated individual points; never distribute or guess shots.
            for field in SHOT_COLS: item.pop(field, None)
            item["shot_data_pending"] = True
        players.append(item)
    if len(players) < 5 or len({p["number"] for p in players}) != len(players):
        raise ValueError("nómina incompleta o repetida")
    if sum(p["points"] for p in players) != expected or sum(p["starter"] for p in players) != 5:
        raise ValueError("puntos o quinteto inicial no concilian")
    return players, totals

def parse(html, game):
    p = Tables()
    p.feed(html)
    if len(p.tables) != 2: raise ValueError("dos planillas oficiales no disponibles en HTML")
    h, ht = parse_table(p.tables[0], game["score"][0])
    a, at = parse_table(p.tables[1], game["score"][1])
    def line(side, players):
        def identity(v): return {k:v[k] for k in ("name","number","played")}
        return {"side":side,"starters":[identity(v) for v in players if v["starter"]],
                "substitutes":[identity(v) for v in players if not v["starter"]],"complete_start":True}
    def stat_tot(t, i):
        return f"{t[i]} ({t[i+1]}%)" if i in (3,5,7) else t[i]
    def total_shots_ok(t):
        try: return 2*int(t[3].split("/")[0])+3*int(t[5].split("/")[0])+int(t[7].split("/")[0])==int(t[2])
        except ValueError: return False
    shot_pending = sum(bool(v.get("shot_data_pending")) for v in h+a)
    total_pending = not (total_shots_ok(ht) and total_shots_ok(at))
    verification = "Planilla oficial AdC; puntos individuales, resultado y quintetos conciliados"
    if shot_pending or total_pending:
        verification += ". Tiros no conciliados: se dejan sin informar."
    return {"a":{"boxscore":{"home":h,"away":a},"lineups":[line("home",h),line("away",a)],
                 "teamStats":[{"label":label,"home":stat_tot(ht,i),"away":stat_tot(at,i)} for label,i in TOTAL_COLS if not (total_pending and i in (3,5,7))],
                 "evidenceSources":[game["url"]],
                 "verification":verification},
            "m":{"u":game["url"]}}

def download(game):
    u = urlsplit(game["url"])
    if u.scheme != "https" or u.hostname != "webadc.gesdeportiva.es" or not re.match(r"^/(laliga|laligaargentina)/partido/",u.path):
        raise ValueError("fuente fuera del catálogo oficial")
    req = Request(game["url"], headers={"User-Agent":"ElTablonAlbiceleste/1.0 (archivo deportivo; consultas espaciadas)"})
    with urlopen(req,timeout=20) as r:
        if urlsplit(r.geturl()).hostname != u.hostname: raise ValueError("redirección externa")
        return r.read(3_000_000).decode(r.headers.get_content_charset() or "utf-8",errors="replace")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit",type=int,default=45)
    args = parser.parse_args()
    manifest = json.loads(MANIFEST.read_text())
    evidence = json.loads(EVIDENCE.read_text())
    prior = json.loads(REPORT.read_text()) if REPORT.exists() else {}
    if prior.get("campaign") not in (4, 5): prior = {}
    accepted, errors = list(prior.get("accepted", [])), list(prior.get("errors", []))
    repaired = list(prior.get("repaired", []))
    new_repaired = []
    new_accepted = []
    started = time.monotonic()
    consecutive = 0
    stop_reason = None
    candidates = [g for g in manifest if not (evidence.get(g["key"],{}).get("a",{}).get("boxscore",{}).get("home") and evidence.get(g["key"],{}).get("a",{}).get("boxscore",{}).get("away"))]
    # Continue to subsequent matches even when a previous planilla is incompatible.
    attempted = {v["key"] for v in errors}
    eligible = [g for g in candidates if g["key"] not in attempted]
    repairs = [g for g in manifest if g["key"] in accepted and g["key"] not in repaired and g["key"] not in attempted and any(p.get("shot_data_pending") for side in ("home","away") for p in evidence[g["key"]]["a"]["boxscore"][side])]
    # Balance newly recovered Liga Argentina matches and repairs of earlier League Nacional sheets.
    arg = [g for g in eligible if g["competition"] == "Liga Argentina"]
    nat = [g for g in eligible if g["competition"] == "Liga Nacional"]
    batch = []
    while len(batch) < args.limit and (arg or repairs or nat):
        for group in (arg, repairs, nat):
            if group and len(batch) < args.limit: batch.append(group.pop(0))
    for g in batch:
        if time.monotonic() - started > 100: break
        try:
            record = parse(download(g),g)
            old = evidence.get(g["key"],{})
            q = old.get("a",{})
            evidence[g["key"]] = {"a":{**q,**record["a"]},"m":{**old.get("m",{}),**record["m"]}}
            if g["key"] in accepted:
                repaired.append(g["key"])
                new_repaired.append(g["key"])
            else:
                accepted.append(g["key"])
                new_accepted.append(g["key"])
            consecutive = 0
        except HTTPError as exc:
            errors.append({"key":g["key"],"reason":f"HTTP {exc.code}"})
            consecutive += 1
            if exc.code in (403,429):
                stop_reason = f"HTTP {exc.code}"
                break
        except (OSError,ValueError,UnicodeError,IndexError) as exc:
            errors.append({"key":g["key"],"reason":str(exc)[:180]})
            # Only stop on a series of unavailable pages; one malformed
            # match must not prevent recovering other verified box scores.
            consecutive = consecutive + 1 if isinstance(exc, OSError) or "no disponibles" in str(exc) else 0
        if consecutive >= 3:
            stop_reason = "tres páginas no disponibles"
            break
        time.sleep(1.2)
    if new_accepted or new_repaired:
        EVIDENCE.write_text(json.dumps(evidence,ensure_ascii=False,separators=(",",":"))+"\n")
    report = {"campaign":5,"catalogued":len(manifest),"already_both":prior.get("already_both",len(manifest)-len(candidates)),
              "new_verified":len(accepted),"accepted":accepted,"errors":errors,
              "shot_fields_pending":sum(any(p.get("shot_data_pending") for side in ("home","away") for p in evidence[k]["a"]["boxscore"][side]) for k in accepted),
              "pending":len(candidates)-len(new_accepted),"batch_new_verified":len(new_accepted),"repaired":repaired,"batch_repaired":len(new_repaired),"no_work":not bool(batch),"stop_reason":stop_reason}
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
    print(json.dumps(report,ensure_ascii=False))
if __name__ == "__main__":
    main()
