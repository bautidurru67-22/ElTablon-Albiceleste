#!/usr/bin/env python3
"""Recover public 2026 basketball evidence. Read-only sources, strict event identity;
never guess players, points, lineups or missing periods. Results staged for review."""
import concurrent.futures as cf
import importlib.util
import json
import re
import time
import unicodedata
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'data'/'adc-2026-recovery'
TARGETS=OUT/'targets.json'
SPEC=importlib.util.spec_from_file_location('pnr',ROOT/'scripts'/'import-pnr-2026-historical.py')
pnr=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(pnr)

def compact(s): return ' '.join(s.split())
def norm(s): return re.sub('[^a-z0-9]+',' ',unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower()).strip()
def score(s):
    z=re.fullmatch(r'\s*(\d+)\s*[-–—:]\s*(\d+)\s*',s)
    return list(map(int,z.groups())) if z else None
def key(g):return '|'.join(('Básquet',g['comp'],g['event_date'],norm(g['home']),norm(g['away'])))
def fetch_adc(url):
    u=urlsplit(url)
    if u.scheme!='https' or not ((u.hostname=='webadc.gesdeportiva.es' and re.match(r'^/(laliga|laligaargentina|lfb|ligaproximo)/partido/',u.path)) or (u.hostname=='www.argentina.basketball' and u.path.startswith('/liga-federal/partido/'))):raise ValueError('URL fuera de fuente permitida')
    req=Request(url,headers={'User-Agent':'ElTablonAlbiceleste/1.0 (archivo deportivo; consultas espaciadas)'})
    with urlopen(req,timeout=24) as r:
        if urlsplit(r.geturl()).hostname!=u.hostname:raise ValueError('redirección externa')
        body=r.read(12_000_001)
        if len(body)>12_000_000:raise ValueError('página demasiado grande')
        return body.decode(r.headers.get_content_charset() or 'utf-8',errors='replace')

VOID=set('area base br col embed hr img input link meta param source track wbr'.split())
class Node:
    def __init__(self,tag='',attrs=(),parent=None):
        self.tag=tag; self.attrs=dict(attrs);self.parent=parent;self.children=[]
    def text(self):
        return compact(' '.join(x if isinstance(x,str) else x.text() for x in self.children))
    def has(self,cls):return cls in self.attrs.get('class','').split()
    def walk(self):
        yield self
        for child in self.children:
            if isinstance(child,Node):yield from child.walk()
    def find(self,fn):return next((n for n in self.walk() if fn(n)),None)
class DOM(HTMLParser):
    def __init__(self):super().__init__(convert_charrefs=True);self.root=Node();self.stack=[self.root]
    def handle_starttag(self,tag,attrs):
        # Browser HTML auto-closes table cells, rows and some list tags.
        if tag in ('td','th') and self.stack[-1].tag in ('td','th'):self.stack.pop()
        if tag=='tr' and self.stack[-1].tag=='tr':self.stack.pop()
        n=Node(tag,attrs,self.stack[-1]);self.stack[-1].children.append(n)
        if tag not in VOID:self.stack.append(n)
    def handle_endtag(self,tag):
        for i in range(len(self.stack)-1,0,-1):
            if self.stack[i].tag==tag:self.stack=self.stack[:i];break
    def handle_startendtag(self,tag,attrs):
        self.handle_starttag(tag,attrs)
        if tag not in VOID:self.handle_endtag(tag)
    def handle_data(self,data):self.stack[-1].children.append(data)
MONTHS={m:i+1 for i,m in enumerate('enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split())}
def source_date(s):
    z=re.search(r'(\d{1,2})\s+([a-z]+)\s+(20\d\d)',norm(s))
    if not z or z[2] not in MONTHS:return ''
    return f'{z[3]}-{MONTHS[z[2]]:02d}-{int(z[1]):02d}'
def rowcells(tr):return [n.text() for n in tr.children if isinstance(n,Node) and n.tag in ('td','th')]
def number(s):return int(s) if re.fullmatch(r'-?\d+',s) else None
def full_name(raw,abbrev,num,pts):
    if not raw.startswith('EstadisticasComponente('):return abbrev,None
    try:o=json.JSONDecoder().raw_decode(raw[len('EstadisticasComponente('):])[0]
    except (ValueError,TypeError):return abbrev,None
    if str(o.get('Dorsal',''))!=str(num) or norm(str(o.get('Nombre',''))) != norm(abbrev):return abbrev,None
    full=compact(str(o.get('NombreCompleto') or ''))
    if not full or ',' not in full:return abbrev,None
    last,first=map(str.strip,full.split(',',1))
    if not first or not last:return abbrev,None
    return (first+' '+last).title(),o.get('IdJugador')
FIELDS={'points':4,'defensive_rebounds':11,'offensive_rebounds':12,'rebounds':13,'assists':14,'steals':15,'turnovers':16,'blocks':17,'blocks_received':18,'fouls_committed':19,'fouls_received':20,'valuation':21,'plus_minus':22}
SHOTS={'two_pointers':5,'three_pointers':7,'free_throws':9}
STATS=[('Puntos',2),('Tiros de 2',3),('Tiros de 3',5),('Tiros libres',7),('Rebotes defensivos',9),('Rebotes ofensivos',10),('Rebotes',11),('Asistencias',12),('Robos',13),('Pérdidas',14),('Tapones',15),('Faltas',17),('Valoración',19)]
def parse_adc_team(t,expected):
    rows=[(tr,rowcells(tr)) for tr in t.walk() if tr.tag=='tr']
    players=[];total=None
    for tr,v in rows:
        if v and v[0].lower()=='totales':total=v;continue
        if len(v)!=23 or not re.fullmatch(r'\d+\s*\*?',v[1]):continue
        n=int(v[1].replace('*','').strip());p=number(v[4]);mins=v[3]
        if p is None or not re.fullmatch(r'\d+:\d{2}',mins) or not v[2]:raise ValueError('nombre/minutos/puntos no válidos')
        name,source_id=full_name(tr.attrs.get('onclick',''),v[2],n,p)
        item={'name':name,'number':n,'starter':'*' in v[1],'minutes':mins,'played':mins!='00:00','source_name':v[2]}
        if source_id is not None:item['source_player_id']=source_id
        for f,i in FIELDS.items():
            val=number(v[i])
            if val is not None:item[f]=val
        shots=[v[i] for i in SHOTS.values()]
        if not pnr.validshots(shots,p):
            # The individual detail panel exposes the same player's official shot
            # counters. Parse the JSON as data (never execute onclick).
            try:
                raw=tr.attrs.get('onclick','')
                obj=json.JSONDecoder().raw_decode(raw[len('EstadisticasComponente('):])[0] if raw.startswith('EstadisticasComponente(') else {}
                if str(obj.get('Dorsal',''))==str(n) and norm(str(obj.get('Nombre','')))==norm(v[2]) and obj.get('Puntos')==p:
                    candidate=[f"{obj[k]['Aciertos']}/{obj[k]['Totales']}" for k in ('TirosDos','TirosTres','TirosLibres')]
                    if pnr.validshots(candidate,p):shots=candidate
            except (ValueError,KeyError,TypeError):pass
        if pnr.validshots(shots,p):item.update(dict(zip(SHOTS,shots)))
        else:item['shot_data_pending']=True
        players.append(item)
    if not total or len(total)<3 or number(total[2])!=expected:raise ValueError('total de equipo no concilia')
    if len(players)<5 or len({p['number'] for p in players})!=len(players) or sum(p['starter'] for p in players)!=5:raise ValueError('quinteto o nómina no concilia')
    if sum(p['points'] for p in players)!=expected:raise ValueError('puntos individuales no concilian')
    return players,total
def lineup(side,players):
    def ident(p):return {k:p[k] for k in ('name','number','played') if k in p}
    return {'side':side,'starters':[ident(p) for p in players if p['starter']],'substitutes':[ident(p) for p in players if not p['starter']],'complete_start':True}
def official(g,html=None):
    p=DOM();p.feed(html if html is not None else fetch_adc(g['url']));root=p.root
    def byid(id):return root.find(lambda x:x.attrs.get('id')==id)
    local,away,status=(byid(x) for x in ('score-local','score-visitante','status-partido'))
    date=root.find(lambda x:x.has('info-fecha-campo'))
    if not all([local,away,status,date]):raise ValueError('marcador/fecha no disponibles')
    if norm(status.text())!='finalizado' or [number(local.text()),number(away.text())]!=score(g['score']) or source_date(date.text())!=g['event_date']:raise ValueError('marcador, estado o fecha no coinciden')
    widget=byid('tarjeta-estadisticas')
    if not widget:raise ValueError('sin planilla oficial')
    tabs=[n for n in widget.walk() if n.tag=='table' and n.has('tabla-estadisticas')]
    names=[n.text() for n in widget.walk() if n.has('nombre-equipo')]
    if len(tabs)!=2 or len(names)!=2 or [norm(x) for x in names]!=[norm(g['home']),norm(g['away'])]:raise ValueError('identidades de equipos no coinciden')
    h,ht=parse_adc_team(tabs[0],score(g['score'])[0]);a,at=parse_adc_team(tabs[1],score(g['score'])[1])
    stats=[]
    for label,i in STATS:
        if len(ht)>i and len(at)>i and ht[i] and at[i]:
            if label.startswith('Tiros'):
                if not pnr.validshots([ht[3],ht[5],ht[7]],score(g['score'])[0]) or not pnr.validshots([at[3],at[5],at[7]],score(g['score'])[1]):continue
            stats.append({'label':label,'home':ht[i],'away':at[i]})
    v='Planilla oficial AdC: ambos quintetos, nóminas, puntos individuales y marcador conciliados. Los tiros no conciliados se omiten; parciales pendientes si la fuente no los documenta.'
    note='Nombres completos de la ficha individual de AdC cuando constan y coinciden con el dorsal; los demás conservan la abreviatura oficial.'
    card={'boxscore':{'home':h,'away':a},'lineups':[lineup('home',h),lineup('away',a)],'teamStats':stats,'evidenceSources':[g['url']],'verification':v,'source_type':'official_adc_boxscore','recoveryNote':note}
    if g.get('detail'):card['court']=g['detail']
    return {'score':g['score'],'a':card}
def historical(g):
    html=pnr.fetch(g['url']);ts=pnr.tables(html);final=score(g['score'])
    bt=[t for t in ts if 'pnr-boxscore-table' in t['class'].split()]
    qt=[t for t in ts if t['rows'] and [c['t'] for c in t['rows'][0]][:2]==['Equipo','C1']]
    if len(qt)!=1 or len(qt[0]['rows'])!=3:raise ValueError('parciales de ambos equipos no disponibles')
    qh,qa=([c['t'] for c in r] for r in qt[0]['rows'][1:])
    if pnr.team(qh[0])!=pnr.team(g['home']) or pnr.team(qa[0])!=pnr.team(g['away']):raise ValueError('orden de equipos no concilia')
    qh=[int(x) for x in qh[1:]];qa=[int(x) for x in qa[1:]]
    if len(qh)!=len(qa) or len(qh)<5 or qh[-1]!=final[0] or qa[-1]!=final[1] or sum(qh[:-1])!=qh[-1] or sum(qa[:-1])!=qa[-1]:raise ValueError('parciales no concilian')
    card={'quarters':[[i+1,x,y] for i,(x,y) in enumerate(zip(qh[:-1],qa[:-1]))],'evidenceSources':[g['url']],'source_type':'specialist_partial','recoveryNote':'Parciales de fuente especializada Pick and Roll conciliados con equipos y resultado. Solo se muestran quintetos y planillas que superaron sus controles; datos discrepantes quedan en proceso.'}
    lines=[];boxes={};rejections=[]
    if len(bt)==2:
        for i,side in enumerate(('home','away')):
            try:
                players,tot=pnr.parse_team(bt[i],final[i]);boxes[side]=players;lines.append(lineup(side,players))
            except (ValueError,IndexError,TypeError) as exc:
                # A lineup is separate from scoring. Require team total, unique listed
                # jerseys and exactly five explicitly designated starters. Never retain
                # any contradictory individual scoring statistics.
                vs=bt[i]['rows'];tot=[c['t'] for r in vs if len(r)==26 and r[1]['t'].lower()=='totales' for c in r]
                roster=[]
                for r in vs:
                    v=[c['t'] for c in r]
                    if len(v)!=26 or not re.fullmatch(r'\d+\s*\*?',v[0]):continue
                    name=r[1]['links'][0]['text'] if r[1]['links'] else v[1].replace('↗','').strip()
                    if not name or not re.fullmatch(r'\d+:\d{2}',v[2]):continue
                    roster.append({'name':name,'number':int(v[0].replace('*','').strip()),'starter':'*' in v[0],'played':v[2]!='00:00'})
                if tot and number(tot[3])==final[i] and len(roster)>=5 and len({r['number'] for r in roster})==len(roster) and sum(r['starter'] for r in roster)==5:lines.append(lineup(side,roster))
                rejections.append({'side':side,'reason':str(exc)[:120]})
    if lines:card['lineups']=lines
    if boxes:card['boxscore']=boxes
    card['reconciliation_pending']=rejections
    if len(boxes)==2:card['source_type']='specialist_boxscore';card['verification']='Pick and Roll (fuente especializada no oficial): parciales, quintetos, nóminas y puntos conciliados.'
    return {'score':g['score'],'a':card}
def batch(kind,targets):
    accepted=[];errors=[]
    for i,g in enumerate(targets):
        try:
            c=(official if kind=='official' else historical)(g)
            accepted.append({'id':g['legacy_id'],'key':key(g),'card':c})
        except HTTPError as e:
            errors.append({'id':g['legacy_id'],'reason':f'HTTP {e.code}','url':g['url']})
            if e.code in (403,429):
                print(kind,'stopped on',e.code,flush=True);break
        except (ValueError,OSError,IndexError,TypeError,AttributeError,RecursionError) as e:errors.append({'id':g['legacy_id'],'reason':str(e)[:180],'url':g['url']})
        if (i+1)%10==0:print(kind,i+1,'accepted',len(accepted),'rejected',len(errors),flush=True)
        time.sleep(1.15)
    # Shards small enough for review and downstream sync.
    for i in range(0,len(accepted),15):
        (OUT/f'{kind}-{i//15:02d}.json').write_text(json.dumps(accepted[i:i+15],ensure_ascii=False,separators=(',',':'))+'\n')
    return {'targets':len(targets),'accepted':len(accepted),'errors':errors,'unprocessed':len(targets)-len(accepted)-len(errors)}
def main():
    data=json.loads(TARGETS.read_text())
    with cf.ThreadPoolExecutor(max_workers=2) as ex:
        f={k:ex.submit(batch,k,data[k]) for k in ('official','historical')}
        summary={k:x.result() for k,x in f.items()}
    (OUT/'status.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({k:{'accepted':v['accepted'],'rejected':len(v['errors']),'unprocessed':v['unprocessed']} for k,v in summary.items()}),flush=True)
if __name__=='__main__':main()
