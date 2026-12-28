'use client'
import {useState} from 'react'
import Link from 'next/link'
import {normalizeName} from '@/lib/geba'
import styles from './Archive.module.css'
import argentinaAthletes from '@/lib/arg-athletes.json'
type Profile={name:string;sport:string;team:string;rosters:{branch:string;season?:string;source?:string;shirt?:string}[];stats:{branch:string;season?:string;source:string;values:Record<string,string|number>}[]}
const cache=new Map<string,Promise<Profile[]>>()
export default function AthleteLink({name,sport,team,source,number}:{name:string;sport:string;team:string;source?:string;number?:string|number}){
 const [open,setOpen]=useState(false),[profile,setProfile]=useState<Profile|null>(null),[loaded,setLoaded]=useState(false)
 const fetchProfile=()=>{setOpen(v=>!v);if(loaded)return;const letter=normalizeName(name)[0]||'other';if(!cache.has(letter))cache.set(letter,fetch('/archivo/profile-'+letter+'.json').then(r=>r.ok?r.json():[]).catch(()=>[]));cache.get(letter)!.then(rows=>{const exact=rows.filter(x=>normalizeName(x.name)===normalizeName(name)&&x.sport===sport&&normalizeName(x.team)===normalizeName(team));if(exact.length===1)setProfile(exact[0]);setLoaded(true)})}
 return <div className={styles.athlete}><button type="button" aria-expanded={open} onClick={fetchProfile}>{number!==undefined?number+' · ':''}{name} <span aria-hidden="true">›</span></button>{open&&<div className={styles.athleteProfile}><strong>{name}</strong><p>{sport} · {team}</p><p>Nacionalidad: {profile&&argentinaAthletes.some(x=>x.sport===sport&&normalizeName(x.name)===normalizeName(name))?'Argentina':'En proceso'}</p><p>Nacimiento y foto: En proceso.</p>{!loaded?<p>Cargando ficha…</p>:profile?<>{profile.rosters.map((r,i)=><p key={i}>{r.branch} · {r.season||'Temporada sin verificar'} {r.source&&<a href={r.source} target="_blank" rel="noreferrer">Fuente</a>}</p>)}{profile.stats.map((s,i)=><div key={i}><strong>{s.branch} · {s.season||'Temporada sin verificar'}</strong><dl>{Object.entries(s.values).filter(([,v])=>typeof v==='number'||typeof v==='string').map(([k,v])=><div key={k}><dt>{k.replaceAll('_',' ')}</dt><dd>{v}</dd></div>)}</dl><a href={s.source} target="_blank" rel="noreferrer">Fuente de estadísticas</a></div>)}</>:<p>Trayectoria y estadísticas: En proceso.</p>}<Link href={'/deportista?'+new URLSearchParams({nombre:name,deporte:sport,...(team?{equipo:team}:{})})}>Ver ficha completa ›</Link>{source&&<a href={source} target="_blank" rel="noreferrer">Fuente de participación</a>}</div>}</div>
}

