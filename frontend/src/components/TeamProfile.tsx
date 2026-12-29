'use client'
import {useEffect,useMemo,useState} from 'react'
import Link from 'next/link'
import LocalFollow from './LocalFollow'
import {fromProfile,fromEntity,argentinaToday} from '@/lib/following'
import Crest from './Crest'
import AthleteLink from './AthleteLink'
import catalog from '@/lib/archive-catalog.json'
import aliases from '@/lib/club-aliases.json'
import verified from '@/lib/club-verified-links.json'
import {displayTeam,normalizeName,isGeba} from '@/lib/geba'
import styles from './SearchPortal.module.css'
import exp from './Experience.module.css'
import {partitionEvents} from '@/lib/event-experience'
type Player={name:string;shirt?:string;source?:string;appearances?:number}
type Roster={sport:string;team:string;branch:string;season?:string;kind?:string;events?:number;players:Player[]}
type Event={sport:string;slug:string;row:string[]}
const safe=(u:unknown):u is string=>typeof u==='string'&&/^https?:\/\//i.test(u)
async function get<T>(file:string):Promise<T|undefined>{const res=await fetch('/archivo/'+file);if(res.status===404)return undefined;if(!res.ok)throw Error('archivo');return res.json()}
const norm=normalizeName
// Identidades adicionales corroboradas por el mismo escudo del índice visual existente.
const crestAliases:Record<string,string>={'Futsal::boca juniors':'boca-juniors','Hockey::river plate b':'river-plate','Fútbol::estudiantes lp':'estudiantes-la-plata','Básquet::gimnasia lp':'gimnasia-la-plata','Fútbol::gimnasia lp':'gimnasia-la-plata','Hockey::velez b':'velez-sarsfield','Futsal::racing club':'racing-club','Básquet::comunicaciones':'comunicaciones','Hockey::comunicaciones b':'comunicaciones'}
const lookup=(sport:string,name:string)=>{
 const n=norm(name)
 if(isGeba(sport,name)||/^(geba|gimnasia y esgrima (de )?buenos aires)( geba)?( [a-e])?$/.test(n))return 'geba'
 const a=aliases.find(a=>a.sport===sport&&[a.name,...a.aliases].some(v=>norm(v)===n))
 if(a)return a.id
 if(crestAliases[sport+'::'+n])return crestAliases[sport+'::'+n]
 const t=verified.teams.find(t=>t.sport===sport&&norm(t.team)===n)
 if(t)return aliases.find(a=>norm(a.name)===norm(t.club))?.id||t.club_id
 return ''
}
const matches=(originSport:string,originName:string,sport:string,name:string)=>{
 const id=lookup(originSport,originName)
 if(id&&lookup(sport,name)===id)return true
 if(id==='geba'&&/^(geba|gimnasia y esgrima (de )?buenos aires)( geba)?( [a-e])?$/.test(norm(name)))return true
 if(id==='racing-club'&&verified.disciplines.some(d=>d.club_name==='Racing Club de Avellaneda'&&(d.sport===sport||d.sport==='Hockey sobre césped'&&sport==='Hockey'))&&/^racing club(?: de avellaneda| a| b| c)?(?: masculino| femenino)?$/.test(norm(name)))return true
 return originSport===sport&&norm(displayTeam(sport,name))===norm(displayTeam(originSport,originName))
}
export default function TeamProfile({name,sport,initialYear,origin}:{name:string;sport:string;initialYear:string;origin:string}){
 const id=lookup(sport,name)
 const display=id==='geba'?'Gimnasia y Esgrima de Buenos Aires (GEBA)':id==='racing-club'?'Racing Club':displayTeam(sport,name)||'Equipo'
 const disciplines=verified.disciplines.filter(d=>id==='geba'&&d.club_name==='GEBA'||id==='racing-club'&&d.club_name==='Racing Club de Avellaneda')
 const [events,setEvents]=useState<Event[]>([]),[rosters,setRosters]=useState<Roster[]>([]),[loading,setLoading]=useState(true),[partial,setPartial]=useState(false),[year,setYear]=useState(initialYear==='historico'?'':initialYear),[tab,setTab]=useState<'Resumen'|'Eventos'|'Planteles'>('Resumen'),[limit,setLimit]=useState(24),[filter,setFilter]=useState(''),[eventFilter,setEventFilter]=useState<'all'|'next'|'recent'|'other'>('all')
 useEffect(()=>{let live=true;setLoading(true);setPartial(false);setEvents([]);setRosters([]);setFilter('');setLimit(24);if(!name){setLoading(false);return}
 const entries=catalog.filter(s=>s.name===sport||Boolean(id)&&s.competitions.some(c=>c.kind==='clubes'))
 const tasks=entries.map(async s=>{const clubComps=new Set(s.competitions.filter(c=>c.kind==='clubes').map(c=>c.name));const rows=await Promise.allSettled(s.files.map(f=>get<string[][]>(f)));return {events:rows.flatMap(r=>r.status==='fulfilled'?(r.value||[]):[]).filter(r=>(s.name===sport||clubComps.has(r[0]))&&(matches(sport,name,s.name,r[2])||matches(sport,name,s.name,r[3]))).map(row=>({sport:s.name,slug:s.slug,row})),partial:rows.some(r=>r.status==='rejected')}})
 Promise.all([Promise.all(tasks),Promise.allSettled([get<Roster[]>('planteles-archivo.json'),...entries.map(s=>get<Roster[]>('nominas-partidos-'+s.slug+'.json'))])]).then(([rows,squads])=>{if(!live)return;const seen=new Set<string>();setEvents(rows.flatMap(r=>r.events).filter(e=>{const k=[e.sport,...e.row.slice(0,6)].join('|');if(seen.has(k))return false;seen.add(k);return true}).sort((a,b)=>b.row[1].localeCompare(a.row[1])));setRosters(squads.flatMap(r=>r.status==='fulfilled'?(r.value||[]):[]).filter(r=>matches(sport,name,r.sport,r.team)));setPartial(rows.some(r=>r.partial)||squads.some(r=>r.status==='rejected'));setLoading(false)}).catch(()=>{if(live){setPartial(true);setLoading(false)}});return()=>{live=false}},[name,sport,id])
 const sports=Array.from(new Set([...events.map(e=>e.sport),...rosters.map(r=>r.sport)]))
 const filtered=useMemo(()=>events.filter(e=>(!year||e.row[1].startsWith(year))&&(!filter||e.sport===filter)),[events,year,filter])
 const groups=useMemo(()=>partitionEvents(filtered,e=>({date:e.row[1],status:e.row[4],result:e.row[5],time:e.row[6]}),argentinaToday()),[filtered])
 const visible=eventFilter==='all'?[...groups.next,...groups.recent,...groups.other]:groups[eventFilter]
 const squads=rosters.filter(r=>(!year||r.season?.startsWith(year))&&(!filter||r.sport===filter))
 const years=Array.from(new Set([...events.map(e=>e.row[1].slice(0,4)),...rosters.map(r=>r.season?.slice(0,4)||'')].filter(y=>/^20\d\d$/.test(y)))).sort().reverse()
 const href=(e:Event)=>'/archivo?'+new URLSearchParams({deporte:e.slug,competencia:e.row[0],fecha:e.row[1],temporada:e.row[1].slice(0,4)||'historico',vista:'agenda',evento:[e.sport,e.row[0],e.row[1],norm(e.row[2]),norm(e.row[3])].join('|')})
 const preview=(title:string,list:Event[],mode:'next'|'recent')=><section className={exp.section}><h3>{title}</h3>{list.length?list.slice(0,4).map(e=><Link key={href(e)} className={exp.row} href={href(e)}><span><small>{e.row[1].split('-').reverse().join('/')} · {e.sport} · {e.row[0]}</small>{displayTeam(e.sport,e.row[2])} vs {displayTeam(e.sport,e.row[3])}</span><strong>{e.row[5]||e.row[6]||'—'} ›</strong></Link>):<p>No hay registros en esta selección.</p>}{list.length>4&&<div className={exp.controls}><button onClick={()=>{setEventFilter(mode);setTab('Eventos');setLimit(24)}}>Ver todos ({list.length})</button></div>}</section>
 return <section className={styles.page}><div className={styles.header}><Link href={'/buscar?'+(origin?new URLSearchParams(origin):new URLSearchParams({q:name,deporte:sport}))}>‹ Buscador</Link><div className={styles.profileHead}><Crest sport={sport} name={name} size={56}/><div><h1>{display}</h1><p>{id?'Ficha multideportiva':sport}</p></div></div><div style={{display:"flex",gap:8,flexWrap:"wrap"}}><LocalFollow item={fromProfile('equipo',name,sport)}/>{id&&<LocalFollow item={fromEntity({kind:"club",name:id==='geba'?"GEBA":display,sport:"",slug:"",sports:sports.length?sports:[sport],aliases:[name],contexts:[],years:[],count:events.length})}/>}</div><div className={styles.teamControls}><label>Temporada <select value={year} onChange={e=>{setYear(e.target.value);setLimit(24)}}><option value="">Todas</option>{years.map(y=><option key={y}>{y}</option>)}</select></label><label>Deporte <select value={filter} onChange={e=>{setFilter(e.target.value);setLimit(24)}}><option value="">Todos</option>{sports.map(s=><option key={s}>{s}</option>)}</select></label><p>{filtered.length} eventos · {sports.length} deportes con registros</p></div></div>
 {loading?<p className={styles.empty}>Cargando ficha...</p>:<>{partial&&<p className={styles.warning}>Parte del archivo no está disponible.</p>}
 <div className={styles.teamTabs}>{(['Resumen','Eventos','Planteles'] as const).map(t=><button key={t} aria-pressed={t===tab} onClick={()=>setTab(t)}>{t}{t==='Planteles'?' ('+squads.length+')':''}</button>)}</div>
 {tab==='Resumen'?<section className={styles.profileSection}>{preview('Próximos eventos',groups.next,'next')}{preview('Últimos resultados',groups.recent,'recent')}<h2>Disciplinas con registros</h2>{sports.length?sports.map(s=><div className={styles.profileLine} key={s}><button type="button" onClick={()=>{setFilter(s);setEventFilter('all');setTab('Eventos');setLimit(24)}}>{s} · Ver eventos</button><small>{events.filter(e=>e.sport===s).length} eventos archivados</small></div>):<p>Sin eventos identificados.</p>}{disciplines.length>0&&<><h2>Disciplinas institucionales documentadas</h2>{Array.from(new Set(disciplines.map(d=>d.sport))).map(s=><div className={styles.profileLine} key={s}><span>{s}</span><a href={disciplines.find(d=>d.sport===s)!.source_url} target="_blank" rel="noreferrer">Fuente ↗</a></div>)}</>}</section>:tab==='Eventos'?<section className={styles.profileSection}><h2>Fixture y resultados</h2><div className={exp.controls}>{([['all','Todos'],['next','Próximos'],['recent','Jugados'],['other','Otros estados']] as const).map(([v,label])=><button key={v} aria-pressed={eventFilter===v} onClick={()=>{setEventFilter(v);setLimit(24)}}>{label}</button>)}</div>{!visible.length&&<p>Eventos en proceso.</p>}{visible.slice(0,limit).map((e,i)=>{const r=e.row;return <Link className={styles.teamEvent} href={href(e)} key={i}><small>{r[1].split('-').reverse().join('/')} · {e.sport} · {r[0]}</small><div><span><Crest sport={e.sport} name={r[2]}/>{displayTeam(e.sport,r[2])}</span><strong>{r[5]||r[6]||'—'}</strong><span><Crest sport={e.sport} name={r[3]}/>{displayTeam(e.sport,r[3])}</span></div><small>{r[4]} · Ver ficha ›</small></Link>})}{visible.length>limit&&<button className={styles.teamMore} onClick={()=>setLimit(n=>n+24)}>Ver más eventos</button>}</section>:<section className={styles.profileSection}><h2>Planteles y nóminas</h2>{!squads.length?<p>Plantel nominal en proceso.</p>:squads.map((r,i)=><details key={i} className={styles.teamRoster}><summary><strong>{r.sport} · {r.branch}</strong><small>{r.season||'Fecha sin identificar'} · {r.players.length} deportistas</small></summary><p>{r.kind==='event-derived'?'Nómina reconstruida de fichas documentadas; no confirma titularidad.':'Plantel archivado; no necesariamente vigente.'}</p>{r.players.map((p,j)=><div className={styles.profileLine} key={j}><AthleteLink name={p.name} number={p.shirt} sport={r.sport} team={r.team} source={p.source}/>{p.appearances!==undefined&&<small>{p.appearances} planilla(s) documentada(s)</small>}{safe(p.source)&&<a href={p.source} target="_blank" rel="noreferrer">Fuente ↗</a>}</div>)}</details>)}</section>}</>}
 </section>
}
