'use client'
import {useEffect,useState} from 'react'
import AthleteResults from './AthleteResults'
import {type AthleteVisualConfig} from '@/lib/athlete-visual-config'
import {fetchPublicAthlete,type PublicProfile} from '@/lib/public-athletes'
import styles from './SearchPortal.module.css'
const labels:Record<string,string>={points:'Puntos',tries:'Tries',conversions:'Conversiones',penalties:'Penales',drops:'Drops',scoring_appearances:'Fechas con anotación',points_from_tries:'Puntos de tries',points_partial:'Puntos recuperados (parcial)',rounds_with_points:'Fechas con puntos documentados',points_through_round15:'Puntos hasta F15',tries_min:'Tries documentados (mínimo)',rounds_with_try_evidence:'Fechas con evidencia de try'}
const date=(v:string)=>v.split('-').reverse().join('/')
const safe=(s:unknown):s is string=>typeof s==='string'&&/^https:\/\//i.test(s)
const src=(s:string,label='Fuente')=>safe(s)?<a href={s} target="_blank" rel="noreferrer">{label} ↗</a>:null
export default function VerifiedAthlete({id,sport,tab,onLoaded,visualConfig}:{id:string;sport:string;tab:string;visualConfig:AthleteVisualConfig;onLoaded?:(row:PublicProfile)=>void}){
 const [row,setRow]=useState<PublicProfile|null>(null),[error,setError]=useState(false)
 useEffect(()=>{let live=true;setRow(null);setError(false);fetchPublicAthlete(id,sport).then(x=>{if(live){setRow(x);onLoaded?.(x)}}).catch(()=>{if(live)setError(true)});return()=>{live=false}},[id,sport])
 if(error)return <section className={styles.profileSection}><p>No se pudo consultar la ficha verificada. Recargá la página para reintentar.</p></section>
 if(!row)return <section className={styles.profileSection}><p>Cargando registros verificados…</p></section>
 const p=row.profile,matchList=p.matches||[],isPilot=matchList.length>0
 const show=(t:string)=>tab==='resumen'||tab===t
 return <>
 {show('resumen')&&<section className={styles.profileSection}><h2>Datos verificados</h2><dl className={styles.profileStats}>{[['Nombre deportivo',row.name],['Deporte',row.sport],['Club',row.team||'En proceso'],['Nacionalidad',p.nationality||'En proceso'],['Nacimiento',p.birth_date?date(p.birth_date):'En proceso'],['Posición',p.position||'En proceso'],['Dorsal (guía 2022)',p.jersey_2022??'En proceso'],['Fotografía','En proceso']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{p.aliases?.length?<p>Variantes documentadas: {p.aliases.join(', ')}</p>:null}{p.portrait_reference&&<p>{src(p.portrait_reference,'Retrato en guía oficial GEBA')} {p.photographer?'· Foto: '+p.photographer:''}. La imagen todavía no está incorporada.</p>}{p.identity_note&&<p>{p.identity_note}</p>}</section>}
 {show('planteles')&&isPilot&&<section className={styles.profileSection}><h2>GEBA · Plantel superior</h2><p>2025 · URBA Primera B (campeón del club). 2026 · URBA Primera A.</p>{row.name==='Felipe Ortiz'&&<p>La participación individual en Primera A 2026 no está confirmada.</p>}{(p.historical||[]).map((h,i)=><div className={styles.profileLine} key={i}><strong>{h.season}{h.round?' · F'+h.round:''}{h.stage?' · '+h.stage:''}</strong><p>{[h.detail,h.opponent,h.tries!=null?h.tries+' tries':null].filter(Boolean).join(' · ')}</p>{src(h.source)}</div>)}</section>}
 {show('estadisticas')&&isPilot&&<section className={styles.profileSection}><h2>Estadísticas individuales · URBA</h2>{([2026,2025] as const).map(y=>{const stats=y===2026?p.stats_2026:p.stats_2025;return <div className={styles.profileLine} key={y}><h3>{y} · Primera {y===2026?'A':'B'}</h3>{stats?<dl className={styles.profileStats}>{Object.entries(stats).map(([k,v])=><div key={k}><dt>{labels[k]||k}</dt><dd>{v}</dd></div>)}</dl>:<p>En proceso: sin anotaciones individuales verificadas.</p>}</div>})}<p>2025: cobertura parcial. Las fechas con anotación no equivalen al total de partidos jugados. Minutos, tarjetas y titularidades: en proceso.</p></section>}
 {show('estadisticas')&&p.national_2021&&<section className={styles.profileSection}><h2>Los Pumitas · {p.national_2021.competition} 2021</h2><p>{p.national_2021.finish} · {p.national_2021.total_points} puntos en {p.national_2021.matches.length} partidos documentados.</p>{p.national_2021.matches.map(m=><div className={styles.profileLine} key={m.date}><strong>{date(m.date)} · Argentina vs {m.opponent} · {m.result}</strong><p>{m.points} puntos · {src(m.source)}</p></div>)}</section>}
 {show('resultados')&&isPilot&&<AthleteResults matches={matchList} sport={row.sport} team={row.team} config={visualConfig}/>}
 {p.evidence?.length&&<section className={styles.profileSection}><h2>Fuentes oficiales</h2>{p.evidence.map((e,i)=><div className={styles.profileLine} key={i}><p>{e.kind==='national_roster'?'Nómina o preselección publicada; no acredita partidos jugados.':'Registro deportivo documentado'}</p>{src(e.source,'Consultar fuente')}</div>)}</section>}
 </>
}
