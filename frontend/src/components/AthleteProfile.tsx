'use client'
import {useEffect,useState,type CSSProperties} from 'react'
import {useAthleteVisualConfig} from '@/lib/use-athlete-visual-config'
import {athleteVisualTokens} from '@/lib/athlete-visual-config'
import Link from 'next/link'
import VerifiedAthlete from './VerifiedAthlete'
import {canonicalAthlete} from '@/lib/public-athletes'
import LocalFollow from './LocalFollow'
import AthleteShare,{athleteHref,type AthleteTab} from './AthleteShare'
import {fromProfile,getEventIndex,followsEvent,eventId,argentinaToday} from '@/lib/following'
import Crest from './Crest'
import catalog from '@/lib/archive-catalog.json'
import argentinaAthletes from '@/lib/arg-athletes.json'
import boxRecords from '../../public/archivo/boxeo-records.json'
import watchlist from '@/lib/individual-watchlist.json'
import athleteAliases from '@/lib/athlete-aliases.json'
import {loadV4Rosters,mergeRosterRows} from '@/lib/rosters-v4'
import {normalizeName,sameRosterTeam,rosterTeam} from '@/lib/geba'
import styles from './SearchPortal.module.css'
import exp from './Experience.module.css'
import {EventLine} from './EventExperience'
import {partitionEvents,indexRow} from '@/lib/event-experience'
import {type SearchEvent} from '@/lib/search-engine'
import f1 from '../../public/archivo/f1-carreras-2026.json'
type Affiliation={branch:string;season?:string;source?:string;shirt?:string;position?:string;evidence?:string;date?:string;height?:number;weight?:number}
type StatGroup={branch:string;season?:string;source?:string;values:Record<string,string|number>}
type Profile={name:string;sport:string;team:string;rosters:Affiliation[];stats:StatGroup[]}
type Ranking={name:string;sport:string;competition:string;section:string;source:string;values:Record<string,string|number>}
type Roster={sport:string;team:string;branch:string;season?:string;players:{name:string;source?:string;shirt?:string;position?:string;evidence?:string;date?:string;height?:number;weight?:number}[]}
const validUrl=(s:unknown):s is string=>typeof s==='string'&&/^https?:\/\//i.test(s)
const labels:Record<string,string>={pj:'Partidos jugados',games:'Partidos',played:'Partidos jugados',goals:'Goles',goles:'Goles',points:'Puntos',ppg:'Puntos por partido',apg:'Asistencias por partido',rpg:'Rebotes por partido',assists:'Asistencias',rebounds:'Rebotes',steals:'Robos',starts:'Titularidades',minutes:'Minutos',valuation:'Valoración',turnovers:'Pérdidas',fouls_committed:'Faltas cometidas',convocatorias:'Convocatorias',titularidades:'Titularidades'}
async function get<T>(file:string):Promise<T|undefined>{const r=await fetch('/archivo/'+file);if(r.status===404)return undefined;if(!r.ok)throw Error('No pudimos cargar la información');return r.json()}
export default function AthleteProfile({name,sport,team,originSearch='',initialTab='',canonicalId}:{name:string;sport:string;team:string;originSearch?:string;initialTab?:string;canonicalId?:string}){
 const visualConfig=useAthleteVisualConfig()
 const canonical=canonicalAthlete(name,sport,team,canonicalId)
 const pilot=canonical?.team==='GEBA'
 const tabs:readonly [AthleteTab,string][]=[['resumen','Resumen'],['planteles','Planteles'],['estadisticas','Estadísticas'],['resultados','Resultados']];const tab:AthleteTab=tabs.some(([key])=>key===initialTab)?initialTab as AthleteTab:'resumen';const show=(section:AthleteTab)=>tab==='resumen'||tab===section;
 const [matchedEvents,setMatchedEvents]=useState<SearchEvent[]>([]),[eventState,setEventState]=useState('loading'),[resultLimit,setResultLimit]=useState(12)
 const [profiles,setProfiles]=useState<Profile[]>([]),[rosters,setRosters]=useState<{team:string;record:Affiliation}[]>([]),[rankings,setRankings]=useState<Ranking[]>([]),[status,setStatus]=useState('loading'),[retry,setRetry]=useState(0)
 const alias=athleteAliases.find(a=>a.sport===sport&&[a.name,...a.aliases].some(n=>normalizeName(n)===normalizeName(name)))
 const sameName=(n:string)=>[name,...(alias?[alias.name,...alias.aliases]:[])].some(v=>normalizeName(v)===normalizeName(n))
 const slug=catalog.find(s=>s.name===sport)?.slug||''
 useEffect(()=>{let live=true;setStatus('loading');setProfiles([]);setRosters([]);setRankings([]);setMatchedEvents([]);setResultLimit(12);if(!name||!slug){setStatus('empty');return}
 const individual=['Tenis','Pádel','Boxeo','Motor','Golf'].includes(sport)
 setEventState(individual?'loading':'ready')
 if(individual)getEventIndex().then(index=>{if(live){const seen=new Set<string>();const follow={...fromProfile('deportista',name,sport,team),aliases:alias?[alias.name,...alias.aliases]:[]};setMatchedEvents(index.filter(e=>{if(!followsEvent(follow,e)||seen.has(eventId(e)))return false;seen.add(eventId(e));return true}));setEventState('ready')}}).catch(()=>{if(live)setEventState('partial')})
 const letter=normalizeName(name)[0]
 const profileGet=/^[a-z]$/.test(letter||'')?get<Profile[]>('profile-'+letter+'.json'):Promise.resolve(undefined)
 Promise.allSettled([profileGet,Promise.all([get<Roster[]>('planteles-archivo.json'),get<Roster[]>('nominas-partidos-'+slug+'.json'),...(['rugby','voley'].includes(slug)?[get<Roster[]>('planteles-rugby-voley-v3.json')]:[]),loadV4Rosters([slug])]).then(x=>mergeRosterRows(x.flatMap(v=>v||[]))),fetch('/busqueda/rankings.json').then(r=>{if(!r.ok)throw Error('Rankings');return r.json() as Promise<Ranking[]>})]).then(([p,r,k])=>{
  if(!live)return
  const filter=(n:string,s:string,t:string)=>normalizeName(n)===normalizeName(name)&&s===sport&&(!team||sameRosterTeam(s,t,team))
  if(p.status==='fulfilled')setProfiles((p.value||[]).filter(x=>filter(x.name,x.sport,x.team)))
  if(r.status==='fulfilled')setRosters((r.value||[]).flatMap(x=>(x.players||[]).filter(v=>filter(v.name,x.sport,x.team)).map(v=>({team:x.team,record:{branch:x.branch,season:x.season,source:v.source,shirt:v.shirt,position:v.position,evidence:v.evidence,date:v.date,height:v.height,weight:v.weight}}))))
  if(k.status==='fulfilled')setRankings(k.value.filter(v=>v.sport===sport&&sameName(v.name)))
  setStatus(p.status==='rejected'||r.status==='rejected'||k.status==='rejected'?'partial':'ready')
 });return()=>{live=false}},[name,sport,team,slug,retry])
 const searchHref='/buscar?'+(originSearch?new URLSearchParams(originSearch).toString():new URLSearchParams({q:[name,sport].filter(Boolean).join(' ')}).toString())
 const eventHref='/archivo?'+new URLSearchParams({deporte:slug,equipo:name,temporada:'historico',vista:'agenda'})
 const groups=partitionEvents(matchedEvents,indexRow,argentinaToday())
 const races=sport==='Motor'?f1.flatMap(r=>{const p=r.classification.find(v=>sameName(v.driver));return p?[{r,p}]:[]}):[]
 const best=races.map(({p})=>Number(p.position)).filter(p=>Number.isInteger(p)&&p>0)
 const raceDetail=(e:SearchEvent)=>{if(sport!=='Motor'||!(e[1]==='Fórmula 1'||e[1].startsWith('F1 · GP ')))return undefined;const race=races.find(({r})=>r.date===e[2]&&(e[1].startsWith('F1 · GP ')||normalizeName(r.name)===normalizeName(e[3])));return race?(/^\d+$/.test(race.p.position)?'P'+race.p.position:race.p.position)+' · '+race.p.points+' pts':undefined}
 const boxer=sport==='Boxeo'?boxRecords.find(x=>[x.name,...x.aliases].some(sameName)):undefined
 const tracked=watchlist.find(x=>x.sport===sport&&sameName(x.name))
 const national=argentinaAthletes.some(x=>x.sport===sport&&sameName(x.name))
 const knownRosterKeys=new Set(profiles.flatMap(p=>p.rosters.map(r=>[rosterTeam(p.sport,p.team),r.branch,r.season||''].map(normalizeName).join('|'))));const extraRosters=rosters.filter((r,i)=>{const key=[rosterTeam(sport,r.team),r.record.branch,r.record.season||''].map(normalizeName).join('|');if(knownRosterKeys.has(key))return false;knownRosterKeys.add(key);return true});
 const affiliation=(p:Affiliation,i:number)=><div className={styles.profileLine} key={i}><strong>{p.branch}</strong><p>{p.season||'Temporada no identificada'}{p.shirt?' · Dorsal '+p.shirt:''}{p.position?' · '+p.position:''}{p.height?' · Altura '+p.height+' m':''}{p.weight?' · Peso '+p.weight+' kg':''}</p>{p.evidence&&<p>{p.evidence}{p.date?' · '+p.date:''}</p>}{validUrl(p.source)&&<a href={p.source} target="_blank" rel="noreferrer">Consultar fuente</a>}</div>
 return <section className={styles.page}><div className={styles.header}><Link href={searchHref} style={{color:'#277cae'}}>‹ Volver a la búsqueda</Link><div className={styles.profileHead}><span className={styles.avatar} aria-hidden="true">♙</span><div><h1>{name||'Perfil deportivo'}</h1><p>{[sport,team].filter(Boolean).join(' · ')}</p>{national&&profiles.length<=1&&<p>🇦🇷 Argentina · Identificación en el catálogo</p>}</div>{team&&<Crest sport={sport} name={team} size={42}/>}</div>{name&&sport&&<><LocalFollow item={fromProfile('deportista',name,sport,team)}/><AthleteShare name={name} sport={sport} team={team} tab={tab}/></>}{tracked&&<p><strong>{tracked.position?'#'+tracked.position+' · ':''}{tracked.detail}</strong> · {tracked.date}</p>}{boxer?<p>Nacimiento: {boxer.birth.split('-').reverse().join('/')} · Altura: {boxer.height} · Foto: en proceso.</p>:<p>Foto, nacimiento y demás datos biográficos: en proceso cuando no están verificados.</p>}</div>
 {name&&sport&&<nav className={styles.profileTabs+' '+styles.athleteSectionTabs} aria-label="Secciones del perfil" style={athleteVisualTokens(visualConfig) as CSSProperties}>{tabs.map(([key,label])=><Link key={key} aria-current={tab===key?'page':undefined} href={athleteHref(name,sport,team,key)+(originSearch?'&'+new URLSearchParams({origen:originSearch}):'')} scroll={false}>{label}</Link>)}</nav>}
 {canonical&&<VerifiedAthlete key={canonical.athlete_id} id={canonical.athlete_id} sport={canonical.sport} tab={tab} visualConfig={visualConfig}/>}
 {!pilot&&(status==='loading'?<div className={styles.empty}>Cargando perfil…</div>:status==='empty'?<div className={styles.empty}>Seleccioná un deportista desde el buscador.</div>:<>
 {status==='partial'&&<div className={styles.warning}>No se pudo consultar una parte de la información. <button onClick={()=>setRetry(v=>v+1)}>Reintentar</button></div>}
 {(profiles.length>1||!team&&new Set(rosters.map(r=>normalizeName(r.team))).size>1)&&<div className={styles.warning}>Hay registros de este nombre en distintos contextos. Se muestran por separado para evitar fusionar identidades no conciliadas.</div>}
 {profiles.filter(p=>show('planteles')&&p.rosters.length||show('estadisticas')&&p.stats.length).map((p,i)=><section className={styles.profileSection} key={i}><h2>{p.team||'Registro deportivo'}</h2>{show('planteles')&&p.rosters.length>0?<><h3>Trayectoria y planteles archivados</h3>{p.rosters.map((r,j)=>{const enriched=rosters.find(v=>sameRosterTeam(p.sport,v.team,p.team)&&normalizeName(v.record.branch)===normalizeName(r.branch)&&normalizeName(v.record.season||'')===normalizeName(r.season||''));return affiliation({...r,...enriched?.record},j)})}</>:null}{show('estadisticas')&&p.stats.length>0?<><h3>Estadísticas registradas</h3>{p.stats.map((s,j)=><div className={styles.profileLine} key={j}><strong>{s.branch} · {s.season||'Temporada no identificada'}</strong><dl className={styles.profileStats}>{Object.entries(s.values||{}).filter(([,v])=>typeof v==='number'||typeof v==='string').map(([k,v])=><div key={k}><dt>{labels[k]||k.replaceAll('_',' ')}</dt><dd>{String(v)}</dd></div>)}</dl>{validUrl(s.source)&&<a href={s.source} target="_blank" rel="noreferrer">Fuente de estadísticas</a>}</div>)}</>:show('estadisticas')?<p>Estadísticas: en proceso.</p>:null}</section>)}
 {show('planteles')&&extraRosters.length>0&&<section className={styles.profileSection}><h2>Nóminas archivadas y registros de partidos</h2>{extraRosters.map((r,i)=><div key={i}><strong>{r.team}</strong>{affiliation(r.record,i)}</div>)}</section>}
 {show('estadisticas')&&boxer&&<section className={styles.profileSection}><h2>Récord profesional · WBA</h2><dl className={styles.profileStats}>{[['Victorias-derrotas-empates',boxer.record],['KO',boxer.ko],['Categoría',boxer.division],['Cinturones históricos',boxer.title]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><p>{boxer.note} No es una certificación del récord actual.</p><a href={boxer.source} target="_blank" rel="noreferrer">Perfil oficial WBA ↗</a></section>}
 {show('estadisticas')&&rankings.length>0&&<section className={styles.profileSection}><h2>Rankings y posiciones archivadas</h2>{rankings.map((r,i)=><div className={styles.profileLine} key={i}><strong>{r.competition} · {r.section}</strong><dl className={styles.profileStats}>{Object.entries(r.values).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>{validUrl(r.source)&&<a href={r.source} target="_blank" rel="noreferrer">Fuente del ranking</a>}</div>)}<p>Registro histórico del archivo, no ranking actualizado en vivo.</p></section>}
 {show('estadisticas')&&races.length>0&&<section className={exp.section}><h2>Fórmula 1 · Resultados de carrera 2026</h2><div className={exp.metrics}><div><strong>{races.length}</strong><small>Clasificaciones archivadas</small></div><div><strong>{best.length?Math.min(...best):'—'}</strong><small>Mejor posición</small></div><div><strong>{races.reduce((n,x)=>n+x.p.points,0)}</strong><small>Puntos en carreras</small></div></div><p>No incluye puntos de sprint. <a href={races[0].r.resultSource} target="_blank" rel="noreferrer">Fuente oficial ↗</a></p></section>}
 {eventState==='partial'&&<p className={styles.warning}>No se pudo consultar el índice de eventos.</p>}
 {show('resultados')&&groups.next.length>0&&<section className={exp.section}><h2>Próximos eventos ({groups.next.length})</h2><div className={styles.athleteEventList} data-layout={visualConfig.desktop_layout} data-density={visualConfig.density}>{groups.next.slice(0,8).map(e=><EventLine key={eventId(e)} e={e}/>)}</div></section>}
 {show('resultados')&&groups.recent.length>0&&<section className={exp.section}><h2>Últimos resultados ({groups.recent.length})</h2><div className={styles.athleteEventList} data-layout={visualConfig.desktop_layout} data-density={visualConfig.density}>{groups.recent.slice(0,resultLimit).map(e=><EventLine key={eventId(e)} e={e} detail={raceDetail(e)}/>)}</div>{groups.recent.length>resultLimit&&<div className={exp.controls}><button onClick={()=>setResultLimit(n=>n+24)}>Ver más resultados ({groups.recent.length-resultLimit})</button></div>}</section>}
 {tab==='planteles'&&!profiles.some(p=>p.rosters.length)&&!extraRosters.length&&<section className={styles.profileSection}><h2>Planteles</h2><p>Sin nóminas nominales verificadas para este perfil.</p></section>}
 {tab==='estadisticas'&&!profiles.some(p=>p.stats.length)&&!rankings.length&&!boxer&&!races.length&&<section className={styles.profileSection}><h2>Estadísticas</h2><p>En proceso. No se infieren estadísticas individuales.</p></section>}
 {tab==='resultados'&&!pilot&&!groups.next.length&&!groups.recent.length&&eventState!=='loading'&&<section className={styles.profileSection}><h2>Resultados</h2><p>Sin resultados individuales vinculados al perfil. Los resultados de clubes se consultan en sus fichas.</p></section>}
 {tab==='resumen'&&!profiles.length&&!rosters.length&&!rankings.length&&!tracked&&!races.length&&!matchedEvents.length&&<section className={styles.profileSection}><h2>Información en proceso</h2><p>No hay una ficha nominal completa en el archivo publicado. Consultá los eventos y las fuentes existentes.</p></section>}
 <section className={styles.profileSection}><h2>Explorar información relacionada</h2><div className={styles.links}>{slug&&<Link href={eventHref}>Eventos y resultados</Link>}{team&&slug&&<Link href={'/equipo?'+new URLSearchParams({nombre:team,deporte:sport})}>Planteles de {team}</Link>}<Link href={searchHref}>Buscar coincidencias</Link></div><p>Las nóminas y estadísticas pueden corresponder a temporadas anteriores.</p></section>
 </>)}
 </section>
}
