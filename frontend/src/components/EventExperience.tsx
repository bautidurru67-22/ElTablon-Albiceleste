'use client'
import {useEffect,useState,useSyncExternalStore} from 'react'
import Link from 'next/link'
import {argentinaToday,eventId,getEventIndex,sportNames} from '@/lib/following'
import {eventHref,type SearchEvent} from '@/lib/search-engine'
import {eventStatus} from '@/lib/competition-facets'
import {headToHead,numericPair,eventCalendarText} from '@/lib/event-experience'
import styles from './Experience.module.css'
export const EventLine=({e,detail}:{e:SearchEvent,detail?:string})=><Link className={styles.row} href={eventHref(e,sportNames[e[0]]||e[0])}><span><small>{e[2].split('-').reverse().join('/')} · {e[1]}</small>{[e[3],e[4]].filter(Boolean).join(' vs ')}</span><strong>{detail||e[6]||e[7]||e[5]||'—'} ›</strong></Link>
export function StatBar({left,right}:{left:string;right:string}){const n=numericPair(left,right);return n===null?null:<div className={styles.bar} aria-hidden="true"><span style={{width:n+'%'}}/><span style={{width:(100-n)+'%'}}/></div>}
export function HeadToHead({event}:{event:SearchEvent}){
 const [rows,setRows]=useState<SearchEvent[]|null>(null),[failed,setFailed]=useState(false)
 useEffect(()=>{let active=true;setRows(null);setFailed(false);getEventIndex().then(index=>{if(active)setRows(headToHead(index,event))}).catch(()=>{if(active)setFailed(true)});return()=>{active=false}},[event.join('|')])
 return <section className={styles.section}><h4>Enfrentamientos previos</h4><p>Solo la misma competencia y los mismos participantes, con marcador final identificado. No incluye definiciones especiales sin registro.</p>{failed?<p>No se pudo consultar el historial.</p>:rows===null?<p>Cargando historial…</p>:rows.length?rows.slice(0,8).map(e=><EventLine key={eventId(e)} e={e}/>):<p>No hay enfrentamientos previos verificables en este archivo.</p>}</section>
}
type Saved={id:string;event:SearchEvent;saved:boolean;attended:boolean}
const key='tablon:eventos:v1',empty:Saved[]=[];let cache:Saved[]=empty,raw='';const listeners=new Set<()=>void>()
function read(){try{const value=localStorage.getItem(key)||'[]';if(value!==raw){raw=value;const data=JSON.parse(value);cache=Array.isArray(data)?data.filter((r:Saved)=>typeof r?.id==='string'&&Array.isArray(r.event)&&r.event.length===9&&r.event.every(s=>typeof s==='string')):empty}return cache}catch{return cache}}
function subscribe(fn:()=>void){listeners.add(fn);window.addEventListener('storage',fn);return()=>{listeners.delete(fn);window.removeEventListener('storage',fn)}}
function useSaved(){return useSyncExternalStore(subscribe,read,()=>empty)}
function toggle(event:SearchEvent,flag:'saved'|'attended'){const id=eventId(event),values=read(),prev=values.find(x=>x.id===id)||{id,event,saved:false,attended:false};const next={...prev,event,[flag]:!prev[flag]};cache=[...values.filter(x=>x.id!==id),...(next.saved||next.attended?[next]:[])];try{raw=JSON.stringify(cache);localStorage.setItem(key,raw)}catch{}listeners.forEach(fn=>fn())}
export function EventActions({event,archived=true}:{event:SearchEvent;archived?:boolean}){
 const saved=useSaved().find(x=>x.id===eventId(event)),today=argentinaToday(),status=eventStatus(event[2],event[5],event[6],today)
 const future=event[2]>=today&&status==='upcoming'&&/^\d{4}-\d{2}-\d{2}$/.test(event[2]),past=event[2]<=today&&status==='played'&&/^(finalizad[oa]|finished|concluid[oa]|jugad[oa]|completed|final)$/i.test(event[5].trim())&&/^\d{4}-\d{2}-\d{2}$/.test(event[2])
 function download(){const href=archived?window.location.origin+eventHref(event,sportNames[event[0]]||event[0]):'';const content=eventCalendarText(event,href);if(!content)return;const url=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='el-tablon-'+event[2]+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 return <div className={styles.controls}>{archived&&<button type="button" aria-pressed={!!saved?.saved} onClick={()=>toggle(event,'saved')}>{saved?.saved?'✓ Guardado':'Guardar evento'}</button>}{future&&<button type="button" onClick={download}>Agregar al calendario</button>}{archived&&past&&<button type="button" aria-pressed={!!saved?.attended} onClick={()=>toggle(event,'attended')}>{saved?.attended?'✓ Estuve':'Yo estuve'}</button>}</div>
}
export function MyEvents(){const stored=useSaved(),[mode,setMode]=useState<'saved'|'attended'>('saved'),items=stored.filter(x=>x[mode]).sort((a,b)=>b.event[2].localeCompare(a.event[2]));return <section className={styles.section}><h2>Mis eventos</h2><div className={styles.controls}><button type="button" aria-pressed={mode==='saved'} onClick={()=>setMode('saved')}>Guardados ({stored.filter(x=>x.saved).length})</button><button type="button" aria-pressed={mode==='attended'} onClick={()=>setMode('attended')}>Yo estuve ({stored.filter(x=>x.attended).length})</button></div>{items.length?items.map(x=><div key={x.id}><EventLine e={x.event}/><div className={styles.controls}><button type="button" onClick={()=>toggle(x.event,mode)}>Quitar de {mode==='saved'?'guardados':'Yo estuve'}</button></div></div>):<p>{mode==='saved'?'Guardá un evento desde su ficha para encontrarlo acá.':'Marcá los eventos a los que asististe desde su ficha.'}</p>}<p>Se guarda en este navegador, sin sincronización entre dispositivos. El marcador mostrado corresponde al momento en que registraste el evento; abrí la ficha para consultar el archivo.</p></section>}
