#!/usr/bin/env python3
"""Recover historical 2026 basketball boxscores from public PNR pages.
Strict date, ordered team aliases and result match against existing ETA events.
The provider's verification badge is preserved; not represented as official AdC.
Only new evidence files, with no credentials and no writes to Supabase.
"""
import json, re, time, unicodedata, argparse
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, parse_qs
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT=Path(__file__).resolve().parents[1]
TARGETS=ROOT/"data/pnr-2026-historical-targets.json"
OUT=ROOT/"data/pnr-2026-recovered"
FIXTURES={
 "Liga Nacional":"https://pickandroll.com.ar/pnr-fixture/?comp=LNB&season=2025-26",
 "Liga Argentina":"https://pickandroll.com.ar/pnr-fixture/?comp=LA&season=2025-26",
}
def norm(s):
 return re.sub(r"[^a-z0-9]+"," ",unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower()).strip()
GROUPS=[
 ["Argentino (Junín)","Argentino (J)"],["Atenas (C)","Atenas (Córdoba)","Atenas"],["Boca","Boca Juniors"],["Ferro","Ferro Carril Oeste"],["Gimnasia (CR)","Gimnasia (Comodoro Rivadavia)","Gimnasia y Esgrima (C. Rivadavia)","Gimnasia (Comodoro)"],["Instituto","Instituto (Córdoba)"],["La Unión (Formosa)","La Unión FSA","La Unión (Fsa)"],["Oberá","Oberá TC","Oberá Tenis Club"],["Obras Sanitarias","Obras"],["Olímpico (LB)","Olímpico (La Banda)","Olímpico"],["Peñarol (MdP)","Peñarol (Mar del Plata)","Peñarol"],["Quimsa","Quimsa (Santiago del Estero)"],["Regatas (Corrientes)","Regatas"],["San Lorenzo","San Lorenzo (Almagro)"],["San Martín (Corrientes)","San Martín (C)"],["Unión (Santa Fe)","Unión (SF)"],
 ["Amancay (LR)","Amancay"],["Bochas (CC)","Bochas SC"],["Centenario (VT)","Centenario"],["Ciclista (Junín)","Ciclista Juninense"],["Colón (Sta Fe)","Colón"],["Estudiantes (Tucumán)","Estudiantes (T)"],["Gimnasia (LP)","Gimnasia La Plata"],["Hindú (C)","Hindú Club"],["Huracán (Las Heras)","Huracán (LH)"],["Independiente (SDE)","Independiente (Sgo)"],["La Unión (Colón)","La Unión (C)"],["Provincial (R)","Provincial"],["Quilmes (MdP)","Quilmes"],["Racing Club","Racing (A)"],["Rivadavia (Mendoza)","Rivadavia (Mdz)"],["SP. SUARDI","Sportivo Suardi"],["Santa Paula (G)","Santa Paula"],["Villa Mitre (BB)","Villa Mitre"],["Salta Básquet","Salta Basket"]
]
ALIAS={norm(s):norm(g[0]) for g in GROUPS for s in g}
def team(s): return ALIAS.get(norm(s),norm(s))
def score(s):
 m=re.fullmatch(r"\s*(\d+)\s*[-–—:]\s*(\d+)\s*",s)
 return [int(x) for x in m.groups()] if m else None
def key(c,d,h,a): return (c,d,team(h),team(a))
class Tables(HTMLParser):
 def __init__(self):
  super().__init__(convert_charrefs=True);self.tables=[];self.stack=[];self.status=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=="table":
   self.stack.append({"class":a.get("class",""),"rows":[],"row":None,"cell":None})
  if not self.stack:return
  t=self.stack[-1]
  if tag=="tr":t["row"]=[]
  elif tag in ("td","th") and t["row"] is not None:t["cell"]={"text":[],"links":[],"link":None}
  elif tag=="a" and t["cell"] is not None:
   t["cell"]["link"]={"href":a.get("href",""),"text":[]}
 def handle_data(self,d):
  if not self.stack:return
  c=self.stack[-1]["cell"]
  if c is not None:
   c["text"].append(d)
   if c["link"] is not None:c["link"]["text"].append(d)
 def handle_endtag(self,tag):
  if not self.stack:return
  t=self.stack[-1];c=t["cell"]
  if tag=="a" and c is not None and c["link"] is not None:
   l=c.pop("link");l["text"]=" ".join("".join(l["text"]).split());c["links"].append(l);c["link"]=None
  elif tag in ("td","th") and c is not None and t["row"] is not None:
   t["row"].append({"t":" ".join("".join(c["text"]).split()),"links":c["links"]});t["cell"]=None
  elif tag=="tr" and t["row"] is not None:
   t["rows"].append(t["row"]);t["row"]=None
  elif tag=="table":
   self.tables.append(self.stack.pop())
def fetch(url):
 u=urlsplit(url)
 if u.scheme!="https" or u.hostname!="pickandroll.com.ar" or u.path not in ("/pnr-partido/","/pnr-fixture/"):
  raise ValueError("URL fuera de la fuente pública autorizada")
 req=Request(url,headers={"User-Agent":"ElTablonAlbiceleste/1.0 (archivo deportivo; consultas espaciadas)"})
 with urlopen(req,timeout=22) as r:
  if urlsplit(r.geturl()).hostname!=u.hostname:raise ValueError("redirección externa")
  return r.read(5_000_000).decode(r.headers.get_content_charset() or "utf-8",errors="replace")
def tables(html):
 p=Tables();p.feed(html);return p.tables
def fixture(c,url):
 out=[]
 for t in tables(fetch(url)):
  for row in t["rows"]:
   v=[x["t"] for x in row]
   if len(v)!=10 or not re.fullmatch(r"2026-\d{2}-\d{2}",v[0]) or v[8].upper()!="FINAL" or not v[5].isdigit() or not v[6].isdigit():continue
   links=[urljoin(url,l["href"]) for l in row[-1]["links"] if "/pnr-partido/" in l["href"]]
   if len(links)==1:out.append({"c":c,"d":v[0],"h":v[4],"a":v[7],"score":[int(v[5]),int(v[6])],"url":links[0]})
 return out
COLS={"points":3,"defensive_rebounds":10,"offensive_rebounds":11,"rebounds":12,"assists":13,"steals":14,"turnovers":15,"blocks":16,"blocks_received":17,"fouls_committed":18,"fouls_received":19,"valuation":20,"plus_minus":21}
SHOTS={"two_pointers":4,"three_pointers":6,"free_throws":8}
STATS=[("Puntos",3),("Rebotes",12),("Rebotes defensivos",10),("Rebotes ofensivos",11),("Asistencias",13),("Robos",14),("Pérdidas",15),("Tapones",16),("Faltas",18),("Valoración",20),("Tiros de 2",4),("Tiros de 3",6),("Tiros libres",8)]
def validshots(values,pts):
 try:
  shots=[tuple(map(int,x.split("/"))) for x in values]
  return all(0<=m<=a for m,a in shots) and sum(n*m for n,(m,a) in zip((2,3,1),shots))==pts
 except (ValueError,TypeError):return False
def parse_team(t,expected):
 rows=t["rows"]
 if not rows or [c["t"] for c in rows[0]][:5]!=["N°","Jugador","MIN","PTS","2P"]:raise ValueError("columnas inesperadas")
 players=[];tot=None
 for row in rows:
  v=[c["t"] for c in row]
  if len(v)!=26:continue
  if v[1].lower()=="totales":tot=v;continue
  if not re.fullmatch(r"\d+\s*\*?",v[0]):continue
  links=row[1]["links"]; name=links[0]["text"] if links else v[1].replace("↗","").strip()
  if not name or not re.fullmatch(r"\d+:\d{2}",v[2]):raise ValueError("nombre/minutos inválidos")
  item={"name":name,"number":int(v[0].replace("*","").strip()),"starter":"*" in v[0],"minutes":v[2],"played":v[2]!="00:00"}
  for f,i in COLS.items():
   if re.fullmatch(r"-?\d+",v[i]):item[f]=int(v[i])
  if "points" not in item:raise ValueError("puntos no disponibles")
  if validshots([v[i] for i in SHOTS.values()],item["points"]):
   item.update({f:v[i] for f,i in SHOTS.items()})
  else:item["shot_data_pending"]=True
  players.append(item)
 if tot is None or int(tot[3])!=expected or sum(p["points"] for p in players)!=expected:raise ValueError("puntos no concilian")
 if len(players)<5 or len({p["number"] for p in players})!=len(players) or sum(p["starter"] for p in players)!=5:raise ValueError("quinteto o nómina no concilia")
 return players,tot
def parse(g):
 html=fetch(g["url"]);ts=tables(html)
 bt=[t for t in ts if "pnr-boxscore-table" in t["class"].split()]
 if len(bt)!=2:raise ValueError("dos tablas no disponibles")
 h,ht=parse_team(bt[0],g["score"][0]);a,at=parse_team(bt[1],g["score"][1])
 # Quarter table also provides an independent home/away identity check.
 qt=[t for t in ts if t["rows"] and [c["t"] for c in t["rows"][0]][:2]==["Equipo","C1"]]
 if len(qt)!=1 or len(qt[0]["rows"])!=3:raise ValueError("parciales no disponibles")
 qh,qa=([c["t"] for c in r] for r in qt[0]["rows"][1:])
 if team(qh[0])!=team(g["h"]) or team(qa[0])!=team(g["a"]):raise ValueError("orden de equipos no concilia")
 qh=[int(x) for x in qh[1:]];qa=[int(x) for x in qa[1:]]
 if len(qh)!=len(qa) or qh[-1]!=g["score"][0] or qa[-1]!=g["score"][1] or sum(qh[:-1])!=qh[-1] or sum(qa[:-1])!=qa[-1]:raise ValueError("parciales no concilian")
 def lineup(side,players):
  def ident(p):return {k:p[k] for k in ("name","number","played")}
  return {"side":side,"starters":[ident(p) for p in players if p["starter"]],"substitutes":[ident(p) for p in players if not p["starter"]],"complete_start":True}
 totshots=validshots([ht[i] for i in SHOTS.values()],g["score"][0]) and validshots([at[i] for i in SHOTS.values()],g["score"][1])
 def stat(row,i):return f"{row[i]} ({row[i+1]})" if i in SHOTS.values() else row[i]
 stats=[{"label":l,"home":stat(ht,i),"away":stat(at,i)} for l,i in STATS if (i not in SHOTS.values() or totshots) and ht[i] and at[i]]
 verification="Planilla Pick and Roll (fuente especializada no oficial); marcador, parciales, puntos y quintetos conciliados con evento existente. Estado de verificación editorial de la fuente no establecido."
 if any(p.get("shot_data_pending") for p in h+a) or not totshots:verification+=" Tiros no conciliados se omiten."
 return {"boxscore":{"home":h,"away":a},"quarters":[[i+1,x,y] for i,(x,y) in enumerate(zip(qh[:-1],qa[:-1]))],"teamStats":stats,"lineups":[lineup("home",h),lineup("away",a)],"evidenceSources":[g["url"]],"verification":verification,"source_type":"specialist_boxscore"}
def main():
 ap=argparse.ArgumentParser();ap.add_argument("--limit",type=int,default=24);args=ap.parse_args()
 OUT.mkdir(parents=True,exist_ok=True)
 targets=json.loads(TARGETS.read_text())
 index_path=OUT/"index.json"
 if index_path.exists():index=json.loads(index_path.read_text())
 else:
  fx=[]
  for c,u in FIXTURES.items():
   fx+=fixture(c,u);time.sleep(1.5)
  by={}
  for f in fx:by.setdefault(key(f["c"],f["d"],f["h"],f["a"]),[]).append(f)
  matched=[];unmatched=[]
  for t in targets:
   rows=[f for f in by.get(key(t["c"],t["d"],t["h"],t["a"]),[]) if f["score"]==score(t["s"])]
   if len(rows)==1:matched.append({"id":t["i"],**rows[0],"db":t})
   else:unmatched.append({"id":t["i"],"reason":"sin coincidencia única de equipos, fecha y marcador","db":t})
  index={"fixture_count":len(fx),"matched":matched,"unmatched":unmatched}
  index_path.write_text(json.dumps(index,ensure_ascii=False,separators=(",",":"))+"\n")
 done=set()
 for p in OUT.glob("batch-*.json"):
  prior=json.loads(p.read_text());done.update(i["id"] for i in prior["accepted"]+prior["errors"])
 remaining=[g for g in index["matched"] if g["id"] not in done]
 # Interleave both leagues to obtain early coverage across both.
 groups=[[g for g in remaining if g["c"]==c] for c in FIXTURES]
 batch=[]
 while len(batch)<args.limit and any(groups):
  for group in groups:
   if group and len(batch)<args.limit:batch.append(group.pop(0))
 accepted=[];errors=[];stop=None
 for g in batch:
  try:accepted.append({"id":g["id"],"match":g["db"],"source":g["url"],"card":parse(g)})
  except HTTPError as e:
   errors.append({"id":g["id"],"reason":f"HTTP {e.code}","source":g["url"]})
   if e.code in (403,429):stop=f"HTTP {e.code}";break
  except (ValueError,OSError,IndexError,TypeError) as e:errors.append({"id":g["id"],"reason":str(e)[:180],"source":g["url"]})
  time.sleep(1.25)
 if batch:
  n=len(list(OUT.glob("batch-*.json")))+1
  (OUT/f"batch-{n:03}.json").write_text(json.dumps({"accepted":accepted,"errors":errors,"stop":stop},ensure_ascii=False,separators=(",",":"))+"\n")
 report={"target_count":len(targets),"catalogued":index["fixture_count"],"matched":len(index["matched"]),"unmatched":len(index["unmatched"]),"processed_before":len(done),"accepted_batch":len(accepted),"errors_batch":len(errors),"remaining":len(remaining)-len(accepted)-len(errors),"stop":stop}
 (OUT/"status.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
 print(json.dumps(report,ensure_ascii=False))
if __name__=="__main__":main()
