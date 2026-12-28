'use client'
import Link from 'next/link'
import {useEffect,useState} from 'react'
import {usePathname} from 'next/navigation'
import catalog from '@/lib/archive-catalog.json'
import styles from './Archive.module.css'
import Crest from './Crest'
import {parentCompetition,compareCompetitions} from '@/lib/competition-order'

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
 const [open,setOpen]=useState(false),[active,setActive]=useState('')
 const pathname=usePathname()
 useEffect(()=>{const sync=()=>{const p=new URLSearchParams(window.location.search);setActive(p.get('deporte')||p.get('grupo')||'')};sync();window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync)},[pathname])
 useEffect(()=>{if(!open)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close)},[open])
 const navTo=(slug:string)=>{setActive(slug);setOpen(false)}
 return <nav className={styles.nav} aria-label="Navegación deportiva">
  <div className={styles.navInner}><button className={styles.menu} aria-label="Deportes y competencias" aria-expanded={open} aria-controls="tablon-menu" onClick={()=>setOpen(v=>!v)}><Icon name="menu"/><span>Deportes</span></button><div className={styles.desktopLinks}><Link className={pathname==='/hoy'?styles.navActive:''} href="/hoy" onClick={()=>navTo('')}>HOY</Link><Link className={pathname==='/calendario'?styles.navActive:''} href="/calendario" onClick={()=>navTo('')}>CALENDARIO</Link><Link className={pathname==='/calendario-arg'?styles.navActive:''} href="/calendario-arg" onClick={()=>navTo('')}>CALENDARIO ARG</Link><Link className={pathname==='/mi-tablero'?styles.navActive:''} href="/mi-tablero" onClick={()=>navTo('')}>MI TABLÓN</Link></div>
  <div className={styles.shortcuts}><Link className={active==='selecciones'?styles.sportActive:styles.selections} href={url(undefined,undefined,'selecciones')} onClick={()=>navTo('selecciones')}>🇦🇷 Selecciones</Link>{catalog.map(s=><Link className={active===s.slug?styles.sportActive:''} key={s.slug} href={url(s.slug)} onClick={()=>navTo(s.slug)}>{s.name}</Link>)}</div></div>
  <div className={styles.bottomNav}><Link href="/hoy" className={pathname==='/hoy'?styles.bottomActive:''} onClick={()=>navTo('')}><Icon name="home"/>Hoy</Link><Link href="/calendario" className={pathname==='/calendario'?styles.bottomActive:''} onClick={()=>navTo('')}><Icon name="calendar"/>Calendario</Link><Link href="/calendario-arg" className={pathname==='/calendario-arg'?styles.bottomActive:''} onClick={()=>navTo('')}>🇦🇷<span>Cal. ARG</span></Link><Link href={url(undefined,undefined,'selecciones')} className={active==='selecciones'?styles.bottomActive:''} onClick={()=>navTo('selecciones')}><Icon name="flag"/>Selecciones</Link><Link href="/mi-tablero" className={pathname==='/mi-tablero'?styles.bottomActive:''} onClick={()=>navTo('')}><Icon name="star"/>Mi Tablón</Link></div>
  {open&&<><button className={styles.backdrop} aria-label="Cerrar menú" onClick={()=>setOpen(false)}/><div className={styles.drawer} id="tablon-menu"><div className={styles.drawerHead}><strong>Deportes y competencias</strong><button aria-label="Cerrar menú" onClick={()=>setOpen(false)}>×</button></div>
   <details open><summary>🇦🇷 SELECCIONES</summary><Link href={url(undefined,undefined,'selecciones')} onClick={()=>navTo('selecciones')}>Todas las selecciones</Link>{catalog.filter(s=>s.competitions.some(c=>c.kind==='selecciones')).map(s=><Link key={s.slug} href={url(s.slug,undefined,'selecciones')} onClick={()=>setOpen(false)}>{s.name}</Link>)}</details>
   {catalog.map(s=><details key={s.slug}><summary>{s.name}</summary><Link href={url(s.slug)} onClick={()=>navTo(s.slug)}>Todas las competencias</Link>
     {['selecciones','clubes','mundo'].map(k=><details key={k} className={styles.nested}><summary>{k==='selecciones'?'🇦🇷 Selecciones':k==='mundo'?'Argentinos por el mundo':'Competencias de clubes'}</summary>
      {s.competitions.filter(c=>c.kind===k).length===0?<p>Sin registros disponibles.</p>:<><Link href={url(s.slug,undefined,k)} onClick={()=>navTo(s.slug)}>Ver todas</Link>{Array.from(new Set(s.competitions.filter(c=>c.kind===k).sort((a,b)=>compareCompetitions(s.name,a.name,b.name)).map(c=>parentCompetition(s.name,c.name)))).map(c=><Link key={c} href={url(s.slug,c,k)} onClick={()=>navTo(s.slug)}><Crest sport={s.name} name={c} competition/>{c}</Link>)}</>}
     </details>)}
   </details>)}
  </div></>}
 </nav>
}


function Icon({name}:{name:string}){const paths:Record<string,string>={menu:'M4 6h16M4 12h16M4 18h16',home:'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',calendar:'M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 2v4M17 2v4M3 9h18',flag:'M5 22V3m0 1c5-4 8 4 15 0v11c-7 4-10-4-15 0',star:'m12 3 2.8 5.8 6.4.9-4.6 4.5 1 6.4-5.6-3-5.6 3 1-6.4L2.8 9.7l6.4-.9z'};return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>}
