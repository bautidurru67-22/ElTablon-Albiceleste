'use client'
import Link from 'next/link'
import {useState} from 'react'
import catalog from '@/lib/archive-catalog.json'
import styles from './Archive.module.css'

const url=(sport?:string,comp?:string,kind?:string)=>'/archivo?'+new URLSearchParams({...(sport?{deporte:sport}:{}),...(comp?{competencia:comp}:{}),...(kind?{grupo:kind}:{})}).toString()
const subgroup=(sport:string,name:string)=>{
 const n=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 if(sport==='Fútbol'){if(/^reserva femenina|^futbol femenino/.test(n))return 'Fútbol femenino';if(/^reserva|^futbol juvenil/.test(n))return 'Juvenil y Reserva';if(/^liga profesional/.test(n))return 'Liga Profesional';if(/^primera|^federal|^regional|^promocional/.test(n))return 'Ascenso';if(/^copa libertadores|^copa sudamericana|^recopa/.test(n))return 'Copas internacionales';if(/^copa argentina/.test(n))return 'Copa Argentina';if(/^futbol senior/.test(n))return 'Senior';if(/^archivo/.test(n))return 'Archivo histórico'}
 if(sport==='Rugby'&&/^urba/.test(n))return 'URBA'
 if(sport==='Futsal'){if(/^villa/.test(n))return 'Villa del Parque';if(/ [3-8](ra|ta|ma|va)/.test(n))return 'Juveniles';return /femenin/.test(n)?'Futsal femenino':'Futsal masculino'}
 if(sport==='Hockey')return /damas|femenin/.test(n)?'Damas':'Caballeros'
 if(sport==='Tenis'&&/interclubes/.test(n))return 'Interclubes AAT'
 if(sport==='Vóley')return /aclav/.test(n)?'ACLAV':/femenin/.test(n)?'Femenino':'Clubes'
 return 'Torneos'
}
export default function SportNav(){
 const [open,setOpen]=useState(false);
 return <nav className={styles.nav} aria-label="Navegación deportiva">
  <div className={styles.top}><button className={styles.menu} aria-expanded={open} aria-controls="tablon-menu" onClick={()=>setOpen(v=>!v)}>☰ Deportes y competencias</button><Link href="/hoy">HOY</Link><Link href="/calendario">CALENDARIO</Link><Link href="/mi-tablero">MI TABLÓN</Link></div>
  <div className={styles.shortcuts}><Link href={url(undefined,undefined,'selecciones')}>🇦🇷 SELECCIONES</Link>{catalog.map(s=><Link key={s.slug} href={url(s.slug)}>{s.name}</Link>)}</div>
  {open&&<div className={styles.drawer} id="tablon-menu">
   <details open><summary>🇦🇷 SELECCIONES</summary><Link href={url(undefined,undefined,'selecciones')} onClick={()=>setOpen(false)}>Todas las selecciones</Link>{catalog.filter(s=>s.competitions.some(c=>c.kind==='selecciones')).map(s=><Link key={s.slug} href={url(s.slug,undefined,'selecciones')} onClick={()=>setOpen(false)}>{s.name}</Link>)}</details>
   {catalog.map(s=><details key={s.slug}><summary>{s.name}</summary><Link href={url(s.slug)} onClick={()=>setOpen(false)}>Todas las competencias</Link>
     {['selecciones','clubes','mundo'].map(k=><details key={k} className={styles.nested}><summary>{k==='selecciones'?'🇦🇷 Selecciones':k==='mundo'?'Argentinos por el mundo':'Competencias de clubes'}</summary>
      {s.competitions.filter(c=>c.kind===k).length===0?<p>Sin registros disponibles.</p>:<><Link href={url(s.slug,undefined,k)} onClick={()=>setOpen(false)}>Ver todas</Link>{k==='clubes'?Array.from(new Set(s.competitions.filter(c=>c.kind===k).map(c=>subgroup(s.name,c.name)))).map(g=><details key={g} className={styles.nested}><summary>{g}</summary>{s.competitions.filter(c=>c.kind===k&&subgroup(s.name,c.name)===g).map(c=><Link key={c.name} href={url(s.slug,c.name,k)} onClick={()=>setOpen(false)}>{c.name}</Link>)}</details>):s.competitions.filter(c=>c.kind===k).map(c=><Link key={c.name} href={url(s.slug,c.name,k)} onClick={()=>setOpen(false)}>{c.name}</Link>)}</>}
     </details>)}
   </details>)}
  </div>}
 </nav>
}
