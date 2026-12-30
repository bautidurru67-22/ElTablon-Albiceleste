'use client'
import {useState} from 'react'
import Link from 'next/link'
import {normalizeName,sameRosterTeam,rosterTeam} from '@/lib/geba'
import styles from './Archive.module.css'
import argentinaAthletes from '@/lib/arg-athletes.json'
import catalog from '@/lib/archive-catalog.json'
import AthleteShare,{athleteHref} from './AthleteShare'
import Crest from './Crest'
import {loadV4Rosters} from '@/lib/rosters-v4'
type RecordEntry={team?:string;branch:string;season?:string;source?:string;shirt?:string;position?:string;evidence?:string;height?:number;weight?:number}
type Profile={name:string;sport:string;team:string;rosters:RecordEntry[];stats:{branch:string;season?:string;source:string;values:Record<string,string|number>}[]}
type Roster={sport:string;team:string;branch:string;season?:string;players:{name:string;source?:string;shirt?:string;position?:string;evidence?:string;height?:number;weight?:number}[]}
const cache=new Map<string,Promise<unknown[]>>()
function get<T>(file:string){if(!cache.has(file))cache.set(file,fetch('/archivo/'+file).then(r=>{if(r.status===404)return [];if(!r.ok)throw Error('No disponible');return r.json()}).catch(e=>{cache.delete(file);throw e}));return cache.get(file) as Promise<T[]>}
export default function AthleteLink({name,sport,team,source,number,originSearch='',onNavigate}:{name:string;sport:string;team:string;source?:string;number?:string|number;originSearch?:string;onNavigate?:()=>void}){
 const [open,setOpen]=useState(false),[profile,setProfile]=useState<Profile|null>(null),[loaded,setLoaded]=useState(false),[loading,setLoading]=useState(false),[partial,setPartial]=useState(false),[ambiguous,setAmbiguous]=useState(false)
 const fetchProfile=()=>{setOpen(v=>!v);if(open||loaded||loading)return;setLoading(true);const letter=normalizeName(name)[0]||'other',slug=catalog.find(s=>s.name===sport)?.slug;
 const same=(n:string,s:string,t:string)=>normalizeName(n)===normalizeName(name)&&s===sport&&(!team||sameRosterTeam(s,t,team))
 const fileNames=['planteles-archivo.json',...(slug?['nominas-partidos-'+slug+'.json']:[]),...(['rugby','voley'].includes(slug||'')?['planteles-rugby-voley-v3.json']:[])]
 Promise.allSettled([get<Profile>('profile-'+letter+'.json'),...fileNames.map(file=>get<Roster>(file)),loadV4Rosters(slug?[slug]:[])]).then(results=>{
 const p=results[0],exact=p.status==='fulfilled'?(p.value as Profile[]).filter(x=>same(x.name,x.sport,x.team)):[],entry=exact.length===1?exact[0]:null;
 const rosters=new Map<string,RecordEntry>();for(const p of exact)for(const r of p.rosters||[])rosters.set([rosterTeam(p.sport,p.team),r.branch,r.season||''].map(normalizeName).join('|'),{...r,team:p.team})
 for(const result of results.slice(1))if(result.status==='fulfilled')for(const r of result.value as Roster[]){for(const v of r.players||[])if(same(v.name,r.sport,r.team)){const key=[rosterTeam(r.sport,r.team),r.branch,r.season||''].map(normalizeName).join('|');rosters.set(key,{...rosters.get(key),team:r.team,branch:r.branch,season:r.season,source:v.source,shirt:v.shirt,position:v.position,evidence:v.evidence,height:v.height,weight:v.weight})}}
 const contexts=new Set([...exact.map(p=>normalizeName(rosterTeam(sport,p.team))),...Array.from(rosters.values()).map(r=>normalizeName(rosterTeam(sport,r.team||'')))].filter(Boolean));const multiple=exact.length>1||!team&&contexts.size>1;setAmbiguous(multiple);if(entry||rosters.size)setProfile({name,sport,team,rosters:[...rosters.values()],stats:multiple?[]:exact.flatMap(p=>p.stats||[]).filter((s,i,all)=>all.findIndex(v=>JSON.stringify(v)===JSON.stringify(s))===i)});setPartial(results.some(x=>x.status==='rejected'));setLoaded(true);setLoading(false)})
 }
 if(!normalizeName(name))return <span>Identidad en proceso</span>
 return <div className={styles.athlete}><button type="button" aria-expanded={open} onClick={fetchProfile}>{number!==undefined?number+' · ':''}{name} <span aria-hidden="true">{open?'⌄':'›'}</span></button>{open&&<div className={styles.athleteProfile}><strong>{name}</strong><p>{team&&<Crest sport={sport} name={team} size={20}/>} {sport}{team?' · '+team:''}</p><p>Nacionalidad: {profile&&argentinaAthletes.some(x=>x.sport===sport&&normalizeName(x.name)===normalizeName(name))?'Argentina':'En proceso'}</p><p>Foto y nacimiento: En proceso si no hay datos verificados.</p>{!loaded?<p>Cargando ficha…</p>:<>{partial&&<p>Parte del archivo no se pudo consultar.</p>}{ambiguous&&<p>Hay registros en distintos contextos deportivos. Consultá la ficha completa para verlos por separado.</p>}{profile?<>{profile.rosters.slice(0,4).map((r,i)=><p key={i}>{!team&&r.team?r.team+' · ':''}{r.branch} · {r.season||'Temporada sin verificar'}{r.position?' · '+r.position:''}{r.shirt?' · Dorsal '+r.shirt:''}{r.height?' · '+r.height+' m':''}{r.weight?' · '+r.weight+' kg':''}{r.evidence?' · '+r.evidence:''} {r.source&&<a href={r.source} target="_blank" rel="noreferrer">Fuente</a>}</p>)}{profile.stats.length>0&&<p>{profile.stats.length} registros de estadísticas en la ficha completa.</p>}</>:<p>Trayectoria y estadísticas: En proceso.</p>}</>}<Link href={athleteHref(name,sport,team)+(originSearch?'&'+new URLSearchParams({origen:originSearch}):'')} onClick={onNavigate}>Ver ficha completa ›</Link><AthleteShare name={name} sport={sport} team={team}/>{source&&<a href={source} target="_blank" rel="noreferrer">Fuente de participación</a>}</div>}</div>
}
