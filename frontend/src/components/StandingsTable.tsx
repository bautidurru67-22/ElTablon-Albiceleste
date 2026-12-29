'use client'
import Link from 'next/link'
import {useEffect,useRef,useState} from 'react'
import {displayTeam,normalizeName} from '@/lib/geba'
import {tableLayout,tableHref,tableSeason,isTeam,isAthlete,type Standings} from '@/lib/standings'
import {priority} from '@/lib/competition-order'
import {sportSlug} from '@/lib/following'
import Crest from './Crest'
import AthleteLink from './AthleteLink'
import styles from './StandingsTable.module.css'
export default function StandingsTable({sport,table:t,highlight='',year='',hideLinks=false}:{sport:string;table:Standings;highlight?:string;year?:string;hideLinks?:boolean}){
 const {rank,entity,points,numeric}=tableLayout(t),ref=useRef<HTMLDivElement>(null),[overflow,setOverflow]=useState(false)
 useEffect(()=>{const node=ref.current;if(!node)return;const update=()=>setOverflow(node.scrollWidth>node.clientWidth+3);update();const ob=new ResizeObserver(update);ob.observe(node);if(node.firstElementChild)ob.observe(node.firstElementChild);return()=>ob.disconnect()},[t])
 const cls=(i:number)=>[i===rank?styles.rank:'',i===entity?styles.entity:'',i===entity&&rank===0&&entity===1?styles.afterRank:'',i===points?styles.points:'',numeric[i]?styles.numeric:''].filter(Boolean).join(' ')
 const rows=[...t.rows].sort((a,b)=>rank===0&&/^\d+$/.test(String(a[0]))&&/^\d+$/.test(String(b[0]))?Number(a[0])-Number(b[0]):0)
 return <div className={styles.root}>{t.coverage&&<p className={styles.note}>{t.coverage}</p>}<div className={styles.scroll} ref={ref} tabIndex={0} role="region" aria-label={'Tabla '+t.c+(t.f?' · '+t.f:'')+'; desplazamiento horizontal disponible'}><table className={styles.table}><thead><tr>{t.cols.map((c,i)=><th scope="col" className={cls(i)} key={i}>{c}</th>)}</tr></thead><tbody>{rows.map((r,j)=>{
 const featured=(highlight&&entity>=0&&normalizeName(String(r[entity]))===normalizeName(highlight))||sport==='Motor'&&t.c==='Fórmula 1'&&r.includes('Franco Colapinto')
 return <tr key={j} data-highlight={featured?'true':undefined}>{r.map((value,i)=>{const text=String(value),team=isTeam(t.cols[i]||''),athlete=isAthlete(t.cols[i]||''),selection=priority(sport,t.c)===0;return <td key={i} className={cls(i)}>{team?<>{selection||hideLinks?<span className={styles.name}><Crest sport={sport} name={text} selection={selection} size={22}/><span>{displayTeam(sport,text)}</span></span>:<Link className={styles.name} href={'/equipo?'+new URLSearchParams({nombre:text,deporte:sport,...(year?{temporada:year}:{}),regreso:tableHref(sport,sportSlug(sport),t,text,year)})}><Crest sport={sport} name={text} size={22}/><span>{displayTeam(sport,text)}</span></Link>}</>:athlete?<><AthleteLink name={text} sport={sport} team="" source={t.rowSources?.[text]||t.u}/>{t.rowSources?.[text]&&<a className={styles.ref} href={t.rowSources[text]} target="_blank" rel="noreferrer">Fuente ↗</a>}</>:value}</td>})}</tr>})}</tbody></table></div>{overflow&&<p className={styles.hint}>Deslizá horizontalmente para ver todas las columnas ↔</p>}<div className={styles.foot}>{(t.asOf||tableSeason(t).length>0)&&<span>{t.asOf?'Corte: '+t.asOf:'Temporada: '+tableSeason(t).join('/')}</span>}{t.u&&<a href={t.u} target="_blank" rel="noreferrer">Fuente del registro ↗</a>}{t.official&&<a href={t.official} target="_blank" rel="noreferrer">Organismo oficial ↗</a>}</div></div>
}
