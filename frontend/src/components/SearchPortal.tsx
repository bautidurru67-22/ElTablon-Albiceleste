'use client'
import {useDeferredValue,useEffect,useMemo,useRef,useState} from 'react'
import Link from 'next/link'
import Crest from './Crest'
import {canonicalAthlete,isGeba} from '@/lib/public-athletes'
import {displayTeam} from '@/lib/geba'
import catalog from '@/lib/archive-catalog.json'
import {type SearchEntity,type SearchEvent,searchEntities,searchEvents,eventHref,entityHref,queryTokens} from '@/lib/search-engine'
import styles from './SearchPortal.module.css'
import LocalFollow from './LocalFollow'
import AthleteLink from './AthleteLink'
import {fromEntity} from '@/lib/following'
import {loadV4Rosters,mergeV4Search} from '@/lib/rosters-v4'

const sportNames:Record<string,string>=Object.fromEntries(catalog.map(s=>[s.slug,s.name]))
const tabs=[['todos','Todos'],['equipos','Clubes y selecciones'],['competencia','Competencias'],['deportista','Deportistas'],['eventos','Eventos']] as const
type Tab=typeof tabs[number][0]
const kindLabel={club:'Club',equipo:'Equipo',seleccion:'Selección',competencia:'Competencia',deportista:'Deportista'}
const isTeam=(e:SearchEntity)=>['club','equipo','seleccion'].includes(e.kind)
const dateLabel=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)?d.split('-').reverse().join('/'):d||'Fecha pendiente'
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
async function get<T>(name:string):Promise<T>{
 const r=await fetch('/busqueda/'+name)
 if(!r.ok) throw Error('No se pudo cargar el índice')
 return r.json()
}
export default function SearchPortal({initialQuery,initialSport='',initialYear='',initialTab='todos'}:{initialQuery:string;initialSport?:string;initialYear?:string;initialTab?:string}){
 const [query,setQuery]=useState(initialQuery),[sport,setSport]=useState(catalog.some(s=>s.name===initialSport)?initialSport:''),[year,setYear]=useState(/^20\d{2}$/.test(initialYear)?initialYear:''),[tab,setTab]=useState<Tab>(tabs.some(t=>t[0]===initialTab)?initialTab as Tab:'todos'),[limit,setLimit]=useState(12)
 const [entities,setEntities]=useState<SearchEntity[]|null>(null),[events,setEvents]=useState<SearchEvent[]|null>(null)
 const [entityError,setEntityError]=useState(false),[eventError,setEventError]=useState(false),[retry,setRetry]=useState(0)
 const [recent,setRecent]=useState<string[]>([])
 useEffect(()=>{try{const v=JSON.parse(localStorage.getItem('tablon:recent-search')||'[]');if(Array.isArray(v))setRecent(v.filter(x=>typeof x==='string').slice(0,5))}catch{}},[])
 const remember=()=>{const value=query.trim();if(!value)return;setRecent(prev=>{const next=[value,...prev.filter(v=>v!==value)].slice(0,5);try{localStorage.setItem('tablon:recent-search',JSON.stringify(next))}catch{}return next})}
 const deferred=useDeferredValue(query),active=queryTokens(deferred).length>0||Boolean(sport||year)
 useEffect(()=>{if(entities)return;let live=true;setEntityError(false);get<SearchEntity[]>('entidades.json').then(async x=>{try{return mergeV4Search(x,await loadV4Rosters())}catch{return x}}).then(x=>{if(live){const seen=new Set<string>();setEntities(x.filter(e=>{if(e.kind!=='deportista'||e.sport!=='Rugby'||!isGeba(e.team||''))return true;const c=canonicalAthlete(e.name,e.sport,e.team);if(!c)return true;if(seen.has(c.athlete_id))return false;seen.add(c.athlete_id);e.name=c.name;e.team='GEBA';e.aliases=c.aliases;return true}))}}).catch(()=>{if(live)setEntityError(true)});return()=>{live=false}},[retry,entities])
 useEffect(()=>{if(!active||events)return;let live=true;setEventError(false);get<SearchEvent[]>('eventos.json').then(x=>{if(live)setEvents(x)}).catch(()=>{if(live)setEventError(true)});return()=>{live=false}},[active,events,retry])
 useEffect(()=>setLimit(12),[query,sport,year,tab])
 const matches=useMemo(()=>searchEntities(entities||[],deferred,sport,year),[entities,deferred,sport,year])
 const eventMatches=useMemo(()=>searchEvents(events||[],deferred,sport,year,sportNames,displayTeam),[events,deferred,sport,year])
 const sections=useMemo(()=>[
  {id:'equipos' as Tab,title:'Clubes, equipos y selecciones',rows:matches.filter(isTeam)},
  {id:'competencia' as Tab,title:'Competencias',rows:matches.filter(e=>e.kind==='competencia')},
  {id:'deportista' as Tab,title:'Deportistas',rows:matches.filter(e=>e.kind==='deportista')},
 ],[matches])
 const counts:Record<Tab,number>={todos:matches.length+eventMatches.length,equipos:sections[0].rows.length,competencia:sections[1].rows.length,deportista:sections[2].rows.length,eventos:eventMatches.length}
 const searchParams=useMemo(()=>new URLSearchParams({...query?{q:query}:{},...sport?{deporte:sport}:{},...year?{temporada:year}:{},...tab!=='todos'?{tipo:tab}:{}}).toString(),[query,sport,year,tab])
 useEffect(()=>{const url='/buscar'+(searchParams?'?'+searchParams:'');if(window.location.pathname+window.location.search!==url)window.history.replaceState(window.history.state,'',url)},[searchParams])
 const restored=useRef(false)
 useEffect(()=>{if(restored.current||!entities||!events&&active)return;restored.current=true;try{const raw=JSON.parse(sessionStorage.getItem('tablon:search-return')||'null');if(raw?.query===searchParams){requestAnimationFrame(()=>window.scrollTo(0,Number(raw.scroll)||0))}}catch{}},[entities,events,active,searchParams])
 const rememberResult=()=>{remember();try{sessionStorage.setItem('tablon:search-return',JSON.stringify({query:searchParams,scroll:window.scrollY}))}catch{}}
 const withOrigin=(href:string)=>href+(searchParams?'&origen='+encodeURIComponent(searchParams):'')
 const selectedYear=year||deferred.match(/\b20\d{2}\b/)?.[0]||''
 const entityRows=(section:typeof sections[number])=><section key={section.id} className={styles.results}><h2>{section.title}<span>{section.rows.length}</span></h2>{section.rows.slice(0,tab==='todos'?5:limit).map(e=><div className={styles.resultWrap} key={[e.kind,e.sport,e.name,e.team,e.group].join('|')}>{e.kind==='deportista'?<div className={styles.result}><span className={styles.avatar} aria-hidden="true">♙</span><div className={styles.resultText}><AthleteLink name={e.name} sport={e.sport} team={e.team||''} originSearch={searchParams} onNavigate={rememberResult}/><small>{[kindLabel[e.kind],e.sport,e.team].filter(Boolean).join(' · ')}</small>{(e.profile||e.ranking)&&<small>{e.profile?'Perfil archivado':''}{e.stats?' · Estadísticas disponibles':''}{e.ranking?(e.profile?' · ':'')+'Ranking archivado':''}</small>}</div><Link className={styles.arrow} aria-label={'Abrir ficha de '+e.name} href={withOrigin(entityHref(e,selectedYear))} onClick={rememberResult}>›</Link></div>:<Link className={styles.result} href={withOrigin(entityHref(e,selectedYear))} onClick={rememberResult}>
  <span className={styles.avatar}><Crest sport={e.sport||e.sports?.[0]||'Fútbol'} name={e.name} selection={e.kind==='seleccion'} competition={e.kind==='competencia'} size={32}/></span>
  <span className={styles.resultText}><strong>{e.name}</strong><small>{[kindLabel[e.kind],e.sport||e.sports?.join(' · '),e.team].filter(Boolean).join(' · ')}</small></span><span aria-hidden="true" className={styles.arrow}>›</span>
 </Link>}<LocalFollow item={fromEntity(e)} compact/></div>)}{tab==='todos'&&section.rows.length>5?<button className={styles.more} onClick={()=>setTab(section.id)}>Ver los {section.rows.length} resultados</button>:tab!=='todos'&&section.rows.length>limit?<button className={styles.more} onClick={()=>setLimit(v=>v+24)}>Ver más ({section.rows.length-limit})</button>:null}</section>
 const eventRows=()=> <section className={styles.results}><h2>Eventos<span>{eventMatches.length}</span></h2>{eventMatches.slice(0,tab==='todos'?6:limit).map((e,i)=>{
  const [slug,c,d,a,b,status,score,time,kind]=e,s=sportNames[slug]||slug
  const stale=d<today()&&!score&&/programado|anunciado|upcoming|a confirmar/i.test(status)
  return <Link className={styles.event} key={[slug,c,d,a,b,score,i].join('|')} href={withOrigin(eventHref(e,s))} onClick={rememberResult}>
   <div className={styles.eventMeta}><span><Crest sport={s} name={c} competition size={18}/>{s} · {c}</span><time dateTime={d}>{dateLabel(d)}</time></div>
   <div className={styles.eventTeams}><span><Crest sport={s} name={a} selection={kind==='selecciones'} competitionName={c} size={26}/>{displayTeam(s,a)||'A confirmar'}</span><strong>{score||(stale?'Sin dato':time||'—')}</strong><span>{displayTeam(s,b)||''}<Crest sport={s} name={b} selection={kind==='selecciones'} competitionName={c} size={26}/></span></div>
   <div className={styles.eventFoot}><span>{stale?'Sin resultado archivado':status||'Estado pendiente'}</span><span>Ver ficha ›</span></div>
  </Link>
 })}{tab==='todos'&&eventMatches.length>6?<button className={styles.more} onClick={()=>setTab('eventos')}>Ver los {eventMatches.length} eventos</button>:tab==='eventos'&&eventMatches.length>limit?<button className={styles.more} onClick={()=>setLimit(v=>v+24)}>Ver más ({eventMatches.length-limit})</button>:null}</section>
 const searching=active&&(!entities&&!entityError||!events&&!eventError),pair=/\b(?:vs|contra)\b/i.test(deferred)
 return <section className={styles.page}>
  <div className={styles.header}><h1>Buscar en El Tablón</h1><p>Clubes, deportistas, competencias y eventos deportivos.</p>
   <form className={styles.search} role="search" onSubmit={e=>{e.preventDefault();remember();if(document.activeElement instanceof HTMLElement)document.activeElement.blur()}}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.9"><circle cx="10.7" cy="10.7" r="6.7"/><path d="m16 16 5 5"/></svg>
    <input type="search" maxLength={128} enterKeyHint="search" autoComplete="off" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ej. Racing futsal femenino, GEBA, Colapinto…" aria-label="Buscar información deportiva"/>
    {query&&<button type="button" className={styles.clear} onClick={()=>{setQuery('')}} aria-label="Limpiar búsqueda">×</button>}
   </form>
   <div className={styles.filters}><label>Deporte<select value={sport} onChange={e=>setSport(e.target.value)}><option value="">Todos los deportes</option>{catalog.map(s=><option key={s.slug}>{s.name}</option>)}</select></label><label>Temporada<select value={year} onChange={e=>setYear(e.target.value)}><option value="">Todas</option>{Array.from(new Set(['2026','2027',...(entities||[]).flatMap(e=>e.years)])).sort().reverse().map(y=><option key={y}>{y}</option>)}</select></label></div>
  </div>
  <nav className={styles.tabs} aria-label="Tipo de resultado">{tabs.map(([id,label])=><button key={id} className={id===tab?styles.active:''} aria-pressed={id===tab} onClick={()=>setTab(id)}>{label}{active&&<small>{counts[id]}</small>}</button>)}</nav>
  {!active?<section className={styles.empty}><h2>¿Qué querés encontrar?</h2>{recent.length>0&&<><div className={styles.recentHeader}><h3>Búsquedas recientes</h3><button type="button" onClick={()=>{setRecent([]);try{localStorage.removeItem('tablon:recent-search')}catch{}}}>Borrar</button></div><div className={styles.suggestions}>{recent.map(q=><button key={q} onClick={()=>setQuery(q)}>{q}</button>)}</div></>}<div className={styles.suggestions}>{['Racing futsal femenino','GEBA hockey','Liga Profesional','Colapinto','Racing vs Boca'].map(q=><button type="button" key={q} onClick={()=>setQuery(q)}>{q}</button>)}</div><h3>Explorar por deporte</h3><div className={styles.sportGrid}>{catalog.map(s=><Link key={s.slug} href={'/archivo?'+new URLSearchParams({deporte:s.slug})}>{s.name}<span aria-hidden="true">›</span></Link>)}</div><div className={styles.links}><Link href="/calendario">Agenda de hoy</Link><Link href="/archivo?grupo=selecciones">🇦🇷 Selecciones</Link></div></section>:<>
   <div className={styles.summary} aria-live="polite">{searching?'Buscando en el archivo…':counts[tab]+' resultados'}{selectedYear?' · '+selectedYear:''}</div>
   {(entityError||eventError)&&<div className={styles.warning}>Parte del archivo no pudo cargarse. <button onClick={()=>setRetry(v=>v+1)}>Reintentar</button></div>}
   {tab==='todos'&&pair&&eventMatches.length>0&&eventRows()}
   {[...sections].sort((a,b)=>(matches.indexOf(a.rows[0])<0?99999:matches.indexOf(a.rows[0]))-(matches.indexOf(b.rows[0])<0?99999:matches.indexOf(b.rows[0]))).filter(s=>(tab==='todos'||tab===s.id)&&s.rows.length>0).map(entityRows)}
   {(tab==='eventos'||tab==='todos'&&!pair)&&eventMatches.length>0&&eventRows()}
   {!searching&&counts[tab]===0&&!entityError&&!eventError&&<div className={styles.empty}><h2>No encontramos coincidencias</h2><p>Probá con otro nombre, menos palabras o sin filtros de deporte y temporada.</p><button className={styles.more} onClick={()=>{setSport('');setYear('');setTab('todos')}}>Quitar filtros</button></div>}
   <p className={styles.note}>Índice de los registros publicados del Tablón. Algunas fichas contienen datos parciales o históricos; consultá sus fuentes.</p>
  </>}
 </section>
}
