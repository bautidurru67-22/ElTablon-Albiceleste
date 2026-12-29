'use client'
import {useEffect,useMemo,useRef,useState} from 'react'
import Link from 'next/link'
import Crest from './Crest'
import MatchDetails from './MatchDetails'
import {type SearchEvent,eventHref,normalize} from '@/lib/search-engine'
import {argentinaToday,eventId,followsEvent,getEventIndex,isArgentinaWorld,shiftDate,sportNames,sportSlug,fromProfile} from '@/lib/following'
import {eventStatus} from '@/lib/competition-facets'
import {extractHoyData,fetchHoyPayload,type HoyData,type Match} from '@/lib/hoy-live'
import {displayTeam} from '@/lib/geba'
import LocalFollow,{useFollows} from './LocalFollow'
import styles from './DailyBoard.module.css'

type Row={e:SearchEvent;live?:Match;archived:boolean}
type Filter='all'|'live'|'mine'|'world'|'national'
const filters:[Filter,string][]=[['all','Todos'],['live','En vivo'],['mine','Mis seguidos'],['world','Argentinos en el mundo'],['national','Selecciones']]
const timeLabel=(d:string)=>new Intl.DateTimeFormat('es-AR',{weekday:'long',day:'numeric',month:'long',timeZone:'America/Argentina/Buenos_Aires'}).format(new Date(d+'T12:00:00-03:00'))
function liveState(m?:Match){return m&&['live','en_vivo','in_progress','playing','en vivo'].includes(normalize(m.status).replace(/ /g,'_'))}
const liveScore=(m:Match)=>m.home_score!=null&&m.away_score!=null&&(!!liveState(m)||/finished|finalizad|ended|completed|\bft\b/i.test(m.status))?m.home_score+' - '+m.away_score:''
function liveIndex(m:Match,date:string):SearchEvent{
 const kind=m.category==='selecciones'||m.argentina_relevance==='seleccion'?'selecciones':m.category==='exterior'||m.argentina_relevance==='jugador_arg'?'mundo':'clubes'
 return [sportSlug(m.sport),m.competition,date,m.home_team,m.away_team,m.status,liveScore(m),m.start_time||'',kind]
}
function useIndex(){
 const [data,setData]=useState<SearchEvent[]|null>(null),[error,setError]=useState(false),[retry,setRetry]=useState(0)
 useEffect(()=>{let active=true;setError(false);getEventIndex().then(x=>{if(active)setData(x)}).catch(()=>{if(active)setError(true)});return()=>{active=false}},[retry])
 return {data,error,retry:()=>setRetry(n=>n+1)}
}
function useLive(today:string,enabled:boolean){
 const [data,setData]=useState<HoyData|null>(null),[error,setError]=useState(false)
 useEffect(()=>{if(!enabled)return;let active=true,busy=false;const poll=async()=>{if(busy||document.visibilityState==='hidden')return;busy=true;try{const d=extractHoyData(await fetchHoyPayload());if(active){if(d.date===today){const updated=Date.parse(d.updated_at||'');const fresh=Number.isFinite(updated)&&Math.abs(Date.now()-updated)<15*60000;if(!fresh){const scrub=(m:Match)=>liveState(m)?{...m,status:'Estado sin actualización',minute:null}:m;setData({...d,matches:d.matches.map(scrub),sections:d.sections?.map(x=>({...x,items:x.items.map(scrub)}))});setError(true)}else{setData(d);setError(false)}}else{setData(null);setError(true)}}}catch{if(active){setData(null);setError(true)}}finally{busy=false}};poll();const interval=window.setInterval(poll,30000);document.addEventListener('visibilitychange',poll);return()=>{active=false;window.clearInterval(interval);document.removeEventListener('visibilitychange',poll)}},[today,enabled])
 return {data,error}
}
const openedMemory=new Map<string,boolean>()
function useRememberedOpen(key:string,initial:boolean){
 const [open,setOpen]=useState(initial)
 useEffect(()=>{const value=openedMemory.get(key);if(value!==undefined)setOpen(value);else setOpen(initial)},[key,initial])
 const update=(value:boolean)=>{if(openedMemory.size>1200)openedMemory.clear();openedMemory.set(key,value);setOpen(value)}
 return [open,update] as const
}
function EventCard({row}:{row:Row}){
 const {e,live:m,archived}=row,[slug,c,d,a,b,st,score,time,kind]=e,sp=sportNames[slug]||m?.sport||slug
 const [open,setOpen]=useRememberedOpen("event:"+eventId(e),false),[opened,setOpened]=useState(false),[copied,setCopied]=useState(false)
 useEffect(()=>{if(open)setOpened(true)},[open])
 const live=liveState(m),status=live?'En vivo':/suspendid|cancelad|postergad|aplazad/i.test(st)?st:eventStatus(d,st,score,argentinaToday())==='played'?'Finalizado':eventStatus(d,st,score,argentinaToday())==='upcoming'?'Programado':score?st||'Resultado archivado':d<argentinaToday()?'Sin resultado archivado':st||'Estado pendiente'
 const href=eventHref(e,sp)
 const participants=[a,b].filter(Boolean)
 return <details className={styles.event} open={open} onToggle={ev=>{setOpen(ev.currentTarget.open);if(ev.currentTarget.open)setOpened(true)}}>
  <summary><div className={styles.eventMeta}><span className={live?styles.live:''}>{live?'● ':''}{status}{live&&m?.minute?' · '+m.minute:''}</span><span>{d.split('-').reverse().join('/')}{m?.tv?' · '+m.tv:''}</span></div>
   <div className={styles.scoreRow}>{participants.map((n,i)=><div className={styles.participant} key={i}><Crest sport={sp} name={n} selection={kind==='selecciones'} competitionName={c} size={26}/><strong>{displayTeam(sp,n)}</strong></div>)}<div className={styles.score}>{score||time||'—'}<small aria-hidden="true">⌄</small></div></div>
  </summary>
  {opened&&<><MatchDetails archived={archived} sport={sp} competition={c} date={d} home={a} away={b} status={status} result={score||undefined} time={time||undefined} tv={m?.tv||undefined} selection={kind==='selecciones'}/><div className={styles.eventActions}>{archived&&<><Link href={href}>Abrir ficha completa ›</Link><button type="button" onClick={async()=>{try{const url=window.location.origin+href;if(navigator.share)await navigator.share({title:c+' · '+a,url});else{await navigator.clipboard.writeText(url);setCopied(true)}}catch{}}}>{copied?'Enlace copiado':'Compartir'}</button></>}<LocalFollow item={fromProfile('competencia',c,sp)} compact/></div></>}
 </details>
}
function RememberedGroup({groupKey,children,initial}:{groupKey:string;children:React.ReactNode;initial:boolean}){const [open,setOpen]=useRememberedOpen("group:"+groupKey,initial);return <details className={styles.group} open={open} onToggle={e=>setOpen(e.currentTarget.open)}>{children}</details>}
function CompetitionGroups({rows}:{rows:Row[]}){
 const groups=useMemo(()=>{const g=new Map<string,Row[]>();for(const row of rows){const k=row.e[0]+'|'+row.e[1];if(!g.has(k))g.set(k,[]);g.get(k)!.push(row)}return Array.from(g.values())},[rows])
 return <div className={styles.groups}>{groups.map(g=>{const [slug,c]=g[0].e,sp=sportNames[slug]||g[0].live?.sport||slug;return <RememberedGroup key={slug+'|'+c+'|'+g[0].e[2]} groupKey={slug+'|'+c+'|'+g[0].e[2]} initial={g.some(row=>row.e[8]==='selecciones'||!!liveState(row.live))}><summary><span><Crest sport={sp} name={c} competition size={26}/><span><strong>{c}</strong><small>{sp} · {g.length} {g.length===1?'evento':'eventos'}</small></span></span><span aria-hidden="true">⌄</span></summary><div className={styles.groupActions}><Link href={'/archivo?'+new URLSearchParams({deporte:slug,competencia:c,vista:'partidos',temporada:'historico'})}>Fixture ›</Link><Link href={'/archivo?'+new URLSearchParams({deporte:slug,competencia:c,vista:['tenis','padel','boxeo','golf'].includes(slug)?'rankings':'posiciones',temporada:'historico'})}>{['tenis','padel','boxeo','golf'].includes(slug)?'Rankings ›':'Tabla ›'}</Link><LocalFollow item={fromProfile('competencia',c,sp)} compact/></div>{g.map(row=><EventCard key={eventId(row.e)} row={row}/>)}</RememberedGroup>})}</div>
}
const sessionKey='tablon:hoy:v1'
export default function DailyBoard({personal=false}:{personal?:boolean}){
 const favorites=useFollows(),{data:archive,error,retry}=useIndex()
 const [today,setToday]=useState(""),[date,setDate]=useState(""),[filter,setFilter]=useState<Filter>(personal?'mine':'all'),[sport,setSport]=useState(''),[ready,setReady]=useState(false)
 const scroll=useRef(0),swipe=useRef<{x:number;y:number}|null>(null)
 const {data:live,error:liveError}=useLive(today,!!today&&date===today&&(!personal||favorites.length>0))
 useEffect(()=>{let now=argentinaToday();setToday(now);setDate(now);const t=setInterval(()=>{const next=argentinaToday();if(next!==now){const previous=now;now=next;setToday(next);setDate(d=>d===previous?next:d)}},60000);return()=>clearInterval(t)},[])
 useEffect(()=>{if(!personal)try{const saved=JSON.parse(sessionStorage.getItem(sessionKey)||'null');if(saved?.day===argentinaToday()){if(/^\d{4}-\d{2}-\d{2}$/.test(saved.date))setDate(saved.date);if(filters.some(([f])=>f===saved.filter))setFilter(saved.filter);if(!saved.sport||sportNames[saved.sport])setSport(saved.sport);scroll.current=Number(saved.scroll)||0}}catch{}setReady(true)},[personal])
 useEffect(()=>{if(!ready||personal)return;const persist=()=>{try{sessionStorage.setItem(sessionKey,JSON.stringify({day:today,date,filter,sport,scroll:window.scrollY}))}catch{}};window.addEventListener('pagehide',persist);document.addEventListener('click',persist,true);return()=>{window.removeEventListener('pagehide',persist);document.removeEventListener('click',persist,true)}},[ready,personal,today,date,filter,sport])
 useEffect(()=>{if(ready&&archive&&scroll.current>0){const y=scroll.current;scroll.current=0;requestAnimationFrame(()=>window.scrollTo(0,y))}},[archive,ready])
 const rows=useMemo(()=>{const map=new Map<string,Row>();for(const e of archive||[])if(e[2]===date)map.set(eventId(e),{e,archived:true});if(date===today&&live?.date===date){for(const m of [...live.matches,...(live.sections||[]).flatMap(s=>s.items)]){const e=liveIndex(m,date);if(!e[0]||!e[1]||m.status==='Estado sin actualización')continue;const id=eventId(e),existing=map.get(id);if(existing){if(!e[6])e[6]=existing.e[6];if(!e[7])e[7]=existing.e[7];if(!liveState(m)&&eventStatus(date,existing.e[5],existing.e[6],today)==='played'&&!liveScore(m)){e[5]=existing.e[5];e[6]=existing.e[6]}e[8]=existing.e[8]}map.set(id,{e,live:m,archived:!!existing})}}return Array.from(map.values()).sort((a,b)=>Number(!!liveState(b.live))-Number(!!liveState(a.live))||a.e[7].localeCompare(b.e[7])||a.e[1].localeCompare(b.e[1],'es'))},[archive,date,today,live])
 const matches=(r:Row,f:Filter)=>f==='all'||f==='live'&&!!liveState(r.live)||f==='mine'&&favorites.some(v=>followsEvent(v,r.e))||f==='world'&&(isArgentinaWorld(r.e)||r.live?.argentina_relevance==='jugador_arg')||f==='national'&&r.e[8]==='selecciones'
 const scoped=rows.filter(r=>!sport||r.e[0]===sport),visible=scoped.filter(r=>matches(r,filter))
 const liveCount=scoped.filter(r=>matches(r,'live')).length
 const nearest=useMemo(()=>{if(!personal||!archive||!favorites.length)return [];return archive.filter(e=>e[2]>today&&eventStatus(e[2],e[5],e[6],today)==='upcoming'&&favorites.some(v=>followsEvent(v,e))).sort((a,b)=>a[2].localeCompare(b[2])||a[7].localeCompare(b[7])).slice(0,12).map(e=>({e,archived:true}))},[archive,favorites,personal,today])
 const recent=useMemo(()=>personal&&archive&&favorites.length?archive.filter(e=>e[2]<today&&eventStatus(e[2],e[5],e[6],today)==='played'&&favorites.some(v=>followsEvent(v,e))).sort((a,b)=>b[2].localeCompare(a[2])).slice(0,8).map(e=>({e,archived:true})):[],[archive,favorites,personal,today])
 const changeDate=(d:string)=>{if(/^\d{4}-\d{2}-\d{2}$/.test(d)){setDate(d);if(filter==='live')setFilter(personal?'mine':'all')}}
 if(!ready||!date||!today)return <section className={styles.board}><div className={styles.header}><h1>{personal?'Mi agenda':'Hoy'}</h1><p className={styles.footnote}>Cargando agenda…</p></div></section>
 return <section className={styles.board}>
  <div className={styles.header}>
   <div className={styles.titleRow}><div><h1>{personal?'Mi agenda':'Hoy'}</h1><p>{timeLabel(date)}</p></div><Link className={styles.search} href="/buscar" aria-label="Buscar en El Tablón"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" fill="none" strokeWidth="2"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/></svg> Buscar</Link></div>
   <div className={styles.dateBar} onTouchStart={e=>{swipe.current={x:e.touches[0].clientX,y:e.touches[0].clientY}}} onTouchEnd={e=>{const s=swipe.current;swipe.current=null;if(!s)return;const dx=e.changedTouches[0].clientX-s.x,dy=e.changedTouches[0].clientY-s.y;if(Math.abs(dx)>55&&Math.abs(dy)<28)changeDate(shiftDate(date,dx>0?-1:1))}}>
    <button aria-label="Día anterior" onClick={()=>changeDate(shiftDate(date,-1))}>‹</button>{[-1,0,1].map((n,i)=><button key={n} aria-pressed={date===shiftDate(today,n)} onClick={()=>changeDate(shiftDate(today,n))}>{['Ayer','Hoy','Mañana'][i]}<small>{shiftDate(today,n).slice(5).split('-').reverse().join('/')}</small></button>)}<button aria-label="Día siguiente" onClick={()=>changeDate(shiftDate(date,1))}>›</button><input aria-label="Elegir fecha" type="date" value={date} onChange={e=>changeDate(e.target.value)}/>
   </div>
   {!personal&&<div className={styles.filters} aria-label="Filtrar agenda">{filters.map(([f,label])=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f==='live'&&<span className={styles.live}>● </span>}{label}<small>{scoped.filter(r=>matches(r,f)).length}</small></button>)}</div>}
   <div className={styles.controlRow}><label>Deporte <select value={sport} onChange={e=>setSport(e.target.value)}><option value="">Todos</option>{Object.entries(sportNames).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><Link href="/calendario-arg">🇦🇷 Calendario ARG ›</Link></div>
  </div>
  {personal&&<section className={styles.followPanel}><div className={styles.titleRow}><h2>Mis seguidos</h2><Link href="/buscar">Agregar ›</Link></div>{favorites.length?favorites.map(f=><div className={styles.savedRow} key={f.id}><Link href={f.href}><strong>{f.name}</strong><small>{f.kind==='club'?'Club · Multideportivo':f.sport||f.kind}</small></Link><LocalFollow item={f} compact/></div>):<div className={styles.empty}>Seguí clubes, competencias y deportistas desde el buscador. <Link href="/buscar">Encontrar favoritos ›</Link></div>}<p className={styles.footnote}>Los seguimientos nuevos se guardan en este navegador.</p></section>}
  {!personal&&filter==='mine'&&!favorites.length&&<div className={styles.empty}>Todavía no seguís a nadie. <Link href="/buscar">Elegir clubes, deportistas y competencias ›</Link></div>}
  {error&&<div role="alert" className={styles.notice}>No pudimos abrir el archivo. <button onClick={retry}>Reintentar</button></div>}
  {!archive&&!error&&<p className={styles.notice}>Cargando agenda…</p>}
  {date===today&&liveError&&(!personal||favorites.length>0)&&<p className={styles.notice}>Fuente en vivo no actualizada · consultar el archivo publicado.</p>}
  <div className={styles.titleRow}><h2>{personal?'Eventos de mis seguidos':filter==='all'?'Agenda por competencia':filters.find(x=>x[0]===filter)?.[1]}</h2><span className={styles.count}>{visible.length} eventos</span></div>
  {liveCount>0&&filter==='all'&&<button className={styles.liveShortcut} onClick={()=>setFilter('live')}>● {liveCount} en vivo · Ver ahora ›</button>}
  {visible.length?<CompetitionGroups rows={visible}/>:archive&&<div className={styles.empty}>{filter==='live'?'No hay eventos en vivo confirmados.':'No hay eventos registrados para esta fecha y selección.'}<div className={styles.emptyLinks}><button onClick={()=>{setSport('');setFilter(personal?'mine':'all');setDate(today)}}>Volver a hoy</button><Link href="/calendario">Ver calendario ›</Link>{!personal&&<Link href="/archivo?grupo=mundo">Explorar argentinos en el mundo ›</Link>}</div></div>}
  {personal&&nearest.length>0&&<><h2 className={styles.subhead}>Próximos eventos registrados</h2><CompetitionGroups rows={nearest}/></>}
  {personal&&recent.length>0&&<><h2 className={styles.subhead}>Últimos resultados registrados</h2><CompetitionGroups rows={recent}/></>}
  {!personal&&<div className={styles.explore}><Link href="/archivo?grupo=mundo">Argentinos en el mundo ›</Link><Link href="/archivo?grupo=selecciones">Selecciones argentinas ›</Link><Link href="/buscar">Explorar el archivo ›</Link></div>}
  <p className={styles.footnote}>Horario argentino. Los resultados, transmisiones y minutos se muestran únicamente cuando están disponibles en las fuentes.</p>
 </section>
}
