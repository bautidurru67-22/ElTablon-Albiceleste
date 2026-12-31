#!/usr/bin/env python3
"""Recover official CAB/AdC match evidence from a reviewed JSON list of targets.
Usage: python scripts/import-basket-additional-leagues.py targets.json output.jsonl.
Each row requires legacy_id, comp, event_date, home, away, score, url; optional detail.
Writes an auditable JSONL staging file, never changes production or invents rows."""
import argparse
import concurrent.futures
import importlib.util
import json
import re
import threading
import time
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
spec=importlib.util.spec_from_file_location('adc',Path(__file__).with_name('import-adc-2026-recovery.py'))
adc=importlib.util.module_from_spec(spec);spec.loader.exec_module(adc)

def extract_quarters(html,final):
    """Accept period breakdown only if every scoring transition reconciles."""
    d=adc.DOM();d.feed(html)
    events=[n for n in d.root.walk() if any(n.has('CANASTA-'+str(i)+'P') for i in (1,2,3))]
    if not events:return None
    sums={};prev=[0,0];last_q=0
    for n in reversed(events):
        z=re.search(r'Cuarto\s+(\d+)\s+-[^|]+\|\s*(\d+)\s*[-–]\s*(\d+)',n.text())
        if not z:return None
        q,h,a=map(int,z.groups());cur=[h,a];delta=[cur[i]-prev[i] for i in range(2)]
        pt=next(i for i in (1,2,3) if n.has('CANASTA-'+str(i)+'P'))
        side=0 if n.has('local') else 1 if n.has('visitante') else -1
        if side<0 or q<last_q or delta[side]!=pt or delta[1-side]!=0:return None
        sums.setdefault(q,[0,0])[side]+=pt;prev=cur;last_q=q
    if prev!=final or sorted(sums)!=list(range(1,last_q+1)) or last_q<4:return None
    return [[q,*sums[q]] for q in sorted(sums)]

def process(g):
    html=adc.fetch_adc(g['url']);card=adc.official(g,html)
    qs=extract_quarters(html,adc.score(g['score']))
    if qs:card['a']['quarters']=qs
    cab=g['comp']=='Liga Federal';a=card['a']
    if cab:a['source_type']='official_cab_boxscore';a['recoveryNote']=a['recoveryNote'].replace('AdC','CAB')
    a['verification']=f"Planilla oficial {'CAB' if cab else 'AdC'}: quintetos, nóminas y puntos individuales conciliados. "+('Parciales reconstruidos de las anotaciones oficiales, reconciliados con el resultado.' if qs else 'Parciales pendientes si la fuente no los documenta.')+' Los tiros no conciliados se omiten.'
    return {'g':g,'key':adc.key(g),'card':card}

def main():
    p=argparse.ArgumentParser();p.add_argument('targets',type=Path);p.add_argument('output',type=Path);args=p.parse_args()
    targets=json.loads(args.targets.read_text())
    if args.output.exists():raise SystemExit('Se requiere una salida nueva; conservar archivos previos para auditoría.')
    allowed={'Liga Federal','Liga Femenina','Liga de Desarrollo','Liga Nacional','Liga Argentina'}
    groups={}
    for g in targets:
        if g['comp'] not in allowed or not g['event_date'].startswith('2026-'):raise ValueError('competencia/temporada fuera de alcance')
        groups.setdefault(urlsplit(g['url']).hostname,[]).append(g)
    lock=threading.Lock();stopped=set()
    def worker(host,rows):
        for g in rows:
            if host in stopped:break
            try: rec=process(g)
            except (ValueError,OSError,TypeError,IndexError,AttributeError,RecursionError) as e:
                rec={'g':g,'error':str(e)[:200]}
                if isinstance(e,HTTPError) and e.code in (403,429):stopped.add(host)
            with lock:
                with args.output.open('a',encoding='utf-8') as f:f.write(json.dumps(rec,ensure_ascii=False,separators=(',',':'))+'\n')
            time.sleep(1.0)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as e:
        jobs=[e.submit(worker,host,rows[i::2]) for host,rows in groups.items() for i in (0,1)]
        for j in jobs:j.result()
if __name__=='__main__':main()
