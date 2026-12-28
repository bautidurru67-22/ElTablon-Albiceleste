'use client'
import {useEffect,useMemo,useState} from 'react'
import Link from 'next/link'
import Crest from './Crest'
import AthleteLink from './AthleteLink'
import catalog from '@/lib/archive-catalog.json'
import {displayTeam,normalizeName} from '@/lib/geba'
import styles from './SearchPortal.module.css'
type Player={name:string;shirt?:string;source?:string;appearances?:number}
type Roster={sport:string;team:string;branch:string;season?:string;kind?:string;events?:number;players:Player[]}
const safe=(u:unknown):u is string=>typeof u==='string'&&/^https?:\/\//i.test(u)
async function get<T>(file:string):Promise<T|undefined>{const res=await fetch('/archivo/'+file);if(res.status===404)return undefined;if(!res.ok)throw Error('archivo');return res.json()}
export default function TeamProfile({name,sport,initialYear,origin}:{name:string;sport:string;initialYear:string;origin:string}){
 const entry=catalog.find(s=>s.name===sport)
 const [events,setEvents]=useState<string[][]>([]),[rosters,setRosters]=useState<Roster[]>([]),[loading,setLoading]=useState(true),[partial,setPartial]=useState(false),[year,setYear]=useState(initialYear==='historico'?'':initialYear),[tab,setTab]=useState<'Eventos'|'Planteles'>('Eventos'),[limit,setLimit]=useState(24)
 const canonical=(s:string)=>normalizeName(displayTeam(sport,s))
 const equal=(s:string)=>canonical(s)===canonical(name)
 useEffect(()=>{let live=true;setLoading(true);setPartial(false);setEvents([]);setRosters([]);if(!entry||!name){setLoading(false);return}
 Promise.allSettled([...entry.files.map(f=>get<string[][]>(f)),get<Roster[]>('planteles-archivo.json'),get<Roster[]>('nominas-partidos-'+entry.slug+'.json')]).then(result=>{
 if(!live)return;const rows=result.slice(0,entry.files.length).flatMap(r=>r.status==='fulfilled'?(r.value as string[][]||[]):[]).filter(r=>equal(r[2])||equal(r[3]));const seen=new Set<string>();setEvents(rows.filter(r=>{const k=r.slice(0,6).join('|');if(seen.has(k))return false;seen.add(k);return true}).sort((a,b)=>b[1].localeCompare(a[1])))
 setRosters(result.slice(entry.files.length).flatMap(r=>r.status==='fulfilled'?(r.value as Roster[]||[]):[]).filter(r=>r.sport===sport&&equal(r.team)))
 setPartial(result.some(r=>r.status==='rejected'));setLoading(false)
 });return()=>{live=false}},[name,sport,entry])
 const filtered=useMemo(()=>events.filter(r=>!year||r[1].startsWith(year)),[events,year])
 const squads=rosters.filter(r=>!year||r.season?.startsWith(year))
 const competitions=Array.from(new Set(filtered.map(r=>r[0])))
 const years=Array.from(new Set([...events.map(r=>r[1].slice(0,4)),...rosters.map(r=>r.season?.slice(0,4)||'')].filter(y=>/^20\d\d$/.test(y)))).sort().reverse()
 const href=(r:string[])=>'/archivo?'+new URLSearchParams({deporte:entry?.slug||'',competencia:r[0],fecha:r[1],temporada:r[1].slice(0,4)||'historico',vista:'agenda',evento:[sport,r[0],r[1],normalizeName(r[2]),normalizeName(r[3])].join('|')})
 return <section className={styles.page}><div className={styles.header}><Link href={'/buscar?'+(origin?new URLSearchParams(origin):new URLSearchParams({q:name,deporte:sport}))}>‹ Volver al buscador</Link><div className={styles.profileHead}><Crest sport={sport} name={name} size={56}/><div><h1>{displayTeam(sport,name)||'Equipo'}</h1><p>{sport}</p></div></div><div className={styles.teamControls}><label>Temporada <select value={year} onChange={e=>{setYear(e.target.value);setLimit(24)}}><option value="">Todas</option>{years.map(y=><option key={y}>{y}</option>)}</select></label><p>{filtered.length} eventos · {competitions.length} competencias</p></div></div>
 {loading?<p className={styles.empty}>Cargando ficha...</p>:<>{partial&&<p className={styles.warning}>Parte del archivo no está disponible.</p>}
 <div className={styles.teamTabs}>{(['Eventos','Planteles'] as const).map(t=><button key={t} aria-pressed={t===tab} onClick={()=>setTab(t)}>{t}{t==='Planteles'?' ('+squads.length+')':''}</button>)}</div>
 {tab==='Eventos'?<section className={styles.profileSection}><h2>Fixture y resultados</h2>{!filtered.length&&<p>Eventos en proceso.</p>}{filtered.slice(0,limit).map((r,i)=><Link className={styles.teamEvent} href={href(r)} key={i}><small>{r[1].split('-').reverse().join('/')} · {r[0]}</small><div><span><Crest sport={sport} name={r[2]}/>{displayTeam(sport,r[2])}</span><strong>{r[5]||r[6]||'—'}</strong><span><Crest sport={sport} name={r[3]}/>{displayTeam(sport,r[3])}</span></div><small>{r[4]} · Ver ficha ›</small></Link>)}{filtered.length>limit&&<button className={styles.teamMore} onClick={()=>setLimit(n=>n+24)}>Ver más eventos</button>}</section>:<section className={styles.profileSection}><h2>Planteles y nóminas</h2>{!squads.length?<p>Plantel nominal en proceso. Consultá las fichas de los partidos para ver formaciones disponibles.</p>:squads.map((r,i)=><details key={i} className={styles.teamRoster}><summary><strong>{r.branch}</strong><small>{r.season||'Fecha sin identificar'} · {r.players.length} deportistas</small></summary><p>{r.kind==='event-derived'?'Nómina reconstruida de '+r.events+' fichas de partidos. No equivale al plantel completo ni confirma titularidad.':'Plantel archivado; no necesariamente vigente.'}</p>{r.players.map((p,j)=><div className={styles.profileLine} key={j}><AthleteLink name={p.name} number={p.shirt} sport={sport} team={r.team} source={p.source}/>{p.appearances!==undefined&&<small>{p.appearances} planilla(s) documentada(s)</small>}{safe(p.source)&&<a href={p.source} target="_blank" rel="noreferrer">Fuente ↗</a>}</div>)}</details>)}</section>}
 <section className={styles.profileSection}><h2>Competencias</h2><div className={styles.links}>{competitions.map(c=><Link key={c} href={'/archivo?'+new URLSearchParams({deporte:entry?.slug||'',competencia:c,equipo:name,equipoExacto:'1',temporada:year||'historico',vista:'agenda'})}>{c}</Link>)}</div></section></>}
 </section>
}
