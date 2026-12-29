'use client'
import {useState} from 'react'
import styles from './SearchPortal.module.css'
export type AthleteTab='resumen'|'planteles'|'estadisticas'|'resultados'
export function athleteHref(name:string,sport:string,team='',tab:AthleteTab='resumen'){
 return '/deportista?'+new URLSearchParams({nombre:name,deporte:sport,...(team?{equipo:team}:{}),pestana:tab})
}
export default function AthleteShare({name,sport,team='',tab='resumen'}:{name:string;sport:string;team?:string;tab?:AthleteTab}){
 const [notice,setNotice]=useState(''),[fallback,setFallback]=useState('')
 const copy=async()=>{const url=new URL(athleteHref(name,sport,team,tab),window.location.origin).href;try{await navigator.clipboard.writeText(url);setFallback('');setNotice('Enlace copiado')}catch{setFallback(url);setNotice('Seleccioná y copiá el enlace')}}
 return <div className={styles.profileShare}><button type="button" onClick={copy}>Copiar enlace del perfil</button>{notice&&<small role="status">{notice}</small>}{fallback&&<input aria-label="Enlace del perfil" readOnly value={fallback} onFocus={e=>e.currentTarget.select()}/>}</div>
}
