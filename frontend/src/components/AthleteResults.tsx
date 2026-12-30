'use client'
import {useState,type CSSProperties} from 'react'
import {athleteVisualTokens,type AthleteVisualConfig} from '@/lib/athlete-visual-config'
import Link from 'next/link'
import Crest from './Crest'
import catalog from '@/lib/archive-catalog.json'
import {displayTeam,sameRosterTeam,normalizeName} from '@/lib/geba'
import {eventHref} from '@/lib/search-engine'
import {type PublicMatch} from '@/lib/public-athletes'
import {parseScore,matchOutcome,metric,seasonsOf} from '@/lib/athlete-result-view'
import styles from './AthleteResults.module.css'

const outcomes={win:'Victoria',draw:'Empate',loss:'Derrota'}
const roles:Record<string,string>={starter:'Titular',replacement:'Ingresó como suplente'}
const teamSports=new Set(['rugby','futbol','basquet','hockey','handball','futsal','voley','polo','futbol playa'])
function formatDate(date:string){return /^\d{4}-\d{2}-\d{2}$/.test(date)?date.split('-').reverse().join('/'):date}
function MatchCard({match:m,sport,team,slug,config}:{match:PublicMatch;sport:string;team:string|null;slug:string;config:AthleteVisualConfig}){
 const confirmed=m.appearance==='confirmed'
 const score=parseScore(m.score)
 const home=!!team&&sameRosterTeam(sport,m.home,team),away=!!team&&sameRosterTeam(sport,m.away,team)
 const outcome=teamSports.has(normalizeName(sport))?matchOutcome(score,home,away):null
 const metrics=[metric(m.points,'punto','puntos'),m.tries!=null?metric(m.tries,'try','tries'):metric(m.tries_min,'try','tries',true),metric(m.conversions,'conversión','conversiones'),metric(m.penalties,'penal','penales'),metric(m.drops,'drop','drops')].filter((v):v is string=>v!==null)
 const source=/^https:\/\//i.test(m.source)?m.source:null
 return <article className={styles.match}>
  <div className={styles.matchTop}><div><span className={styles.round}>{m.round?`F${m.round}`:'Partido'}</span><time dateTime={m.date}>{formatDate(m.date)}</time></div>{config.show_outcome&&outcome&&<span className={`${styles.outcome} ${styles[outcome]}`}>{outcomes[outcome]}</span>}</div>
  {config.show_competition&&<div className={styles.competition}>{m.competition}</div>}
  <div className={styles.scoreboard}>
   {[[m.home,score?.[0],home],[m.away,score?.[1],away]].map(([name,value,own],i)=><div className={styles.teamRow} key={i}><div className={styles.team}>{config.show_crests&&<Crest sport={sport} name={String(name)} size={config.crest_size}/>}<span className={own?styles.ownTeam:undefined}>{displayTeam(sport,String(name))}</span></div>{value!=null&&<strong className={styles.score}>{String(value)}</strong>}</div>)}
   {!score&&m.score&&<div className={styles.rawScore}>{m.score}</div>}
  </div>
  <div className={styles.participation}><span className={confirmed?styles.confirmed:styles.unconfirmed}>{confirmed?'✓ Participación confirmada':'Participación sin confirmar'}</span>{m.role&&<span className={styles.role}>{roles[m.role]||m.role}</span>}</div>
  {confirmed&&<div className={styles.metrics}>{metrics.length?metrics.map(v=><span key={v}>{v}</span>):<small>Anotación en proceso</small>}</div>}
  {m.notes&&<p className={styles.note}>{m.notes}</p>}
  <div className={styles.actions}>{slug&&<Link href={eventHref([slug,m.competition,m.date,m.home,m.away,'Finalizado',m.score,'','clubes'],sport)}>Ver partido <span aria-hidden="true">›</span></Link>}{source&&<a href={source} target="_blank" rel="noreferrer">Crónica / fuente <span aria-hidden="true">↗</span></a>}</div>
 </article>
}
export default function AthleteResults({matches,sport,team,config}:{matches:PublicMatch[];sport:string;team:string|null;config:AthleteVisualConfig}){
 const years=seasonsOf(matches)
 const [selected,setSelected]=useState(years[0]),[filter,setFilter]=useState<boolean|null>(null)
 const all=filter??config.default_filter==='all'
 const season=years.includes(selected)?selected:years[0]
 const games=matches.filter(m=>m.season===season).sort((a,b)=>(config.sort_order==='newest'?-1:1)*(a.date.localeCompare(b.date)||a.round-b.round))
 const confirmed=games.filter(m=>m.appearance==='confirmed')
 const visible=all?games:confirmed
 const slug=catalog.find(s=>normalizeName(s.name)===normalizeName(sport))?.slug||(normalizeName(sport)==='rugby'?'rugby':'')
 return <section className={styles.results} aria-label="Resultados del deportista" data-density={config.density} data-layout={config.desktop_layout} style={athleteVisualTokens(config) as CSSProperties}>
  <header className={styles.header}><h2>Resultados por temporada</h2><div className={styles.years} role="group" aria-label="Temporada">{years.map(y=><button type="button" key={y} aria-pressed={season===y} onClick={()=>{setSelected(y);setFilter(null)}}>{y}</button>)}</div></header>
  <div className={styles.summary}><div><strong>{games.length}</strong><span>Fechas recuperadas</span></div><div><strong>{confirmed.length}</strong><span>Participaciones confirmadas <small>(mínimo)</small></span></div></div>
  <div className={styles.filters} role="group" aria-label="Filtrar por participación"><button type="button" aria-pressed={!all} onClick={()=>setFilter(false)}>Confirmados <span>{confirmed.length}</span></button><button type="button" aria-pressed={all} onClick={()=>setFilter(true)}>Todas las fechas <span>{games.length}</span></button></div>
  <div className={styles.list}>{visible.map(m=><MatchCard key={m.id} match={m} sport={sport} team={team} slug={slug} config={config}/>)}</div>
  {!visible.length&&<div className={styles.empty}>No hay participaciones confirmadas en esta temporada. {games.length>0&&<button type="button" onClick={()=>setFilter(true)}>Ver fechas del club</button>}</div>}
 </section>
}
