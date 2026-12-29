'use client'
import Link from 'next/link'
import {useEffect,useState,useRef} from 'react'
import {usePathname} from 'next/navigation'
import catalog from '@/lib/archive-catalog.json'
import styles from './Archive.module.css'
import Crest from './Crest'
import OlympicRings from './OlympicRings'
import {olympicDisciplines} from '@/lib/olympic-disciplines'
import {parentCompetition,compareCompetitions} from '@/lib/competition-order'

const url=(sport?:string,comp?:string,kind?:string)=>'/archivo?'+new URLSearchParams({...(sport?{deporte:sport}:{}),...(comp?{competencia:comp}:{}),...(kind?{grupo:kind}:{})}).toString()
export default function SportNav(){
 const [open,setOpen]=useState(false),[active,setActive]=useState('')
 const pathname=usePathname()
 const olympics=pathname==='/olimpicos'||pathname.startsWith('/olimpicos/')
 const navRef=useRef<HTMLElement>(null),rail=useRef<HTMLDivElement>(null),olympicRail=useRef<HTMLDivElement>(null)
 const moveOlympic=(direction:number)=>olympicRail.current?.scrollBy({left:direction*220,behavior:'smooth'})
 const move=(direction:number)=>rail.current?.scrollBy({left:direction*180,behavior:'smooth'})
 useEffect(()=>{const nav=navRef.current;if(!nav)return;const sync=()=>document.documentElement.style.setProperty('--tablon-nav-height',Math.ceil(nav.getBoundingClientRect().height)+'px');sync();const observer=new ResizeObserver(sync);observer.observe(nav);return()=>observer.disconnect()},[])
 useEffect(()=>{const sync=()=>{const p=new URLSearchParams(window.location.search);setActive(olympics?'olimpicos':p.get('deporte')||p.get('grupo')||'')};sync();window.addEventListener('popstate',sync);return()=>window.removeEventListener('popstate',sync)},[pathname])
 useEffect(()=>{const r=rail.current,link=r?.querySelector('[data-current="true"]') as HTMLElement|null;if(r&&link){const left=link.getBoundingClientRect().left-r.getBoundingClientRect().left+r.scrollLeft;if(left<r.scrollLeft||left+link.offsetWidth>r.scrollLeft+r.clientWidth)r.scrollTo({left:left-10,behavior:'auto'})}},[active])
 useEffect(()=>{if(!open)return;const previous=document.activeElement as HTMLElement|null;const overflow=document.body.style.overflow;document.body.style.overflow='hidden';const drawer=document.getElementById('tablon-menu');drawer?.querySelector<HTMLButtonElement>('button')?.focus({preventScroll:true});const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false);if(e.key==='Tab'&&drawer){const els=Array.from(drawer.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),summary')).filter(el=>el.getClientRects().length);if(!els.length)return;const first=els[0],last=els[els.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}};document.addEventListener('keydown',close);return()=>{document.body.style.overflow=overflow;document.removeEventListener('keydown',close);previous?.focus({preventScroll:true})}},[open])
 const navTo=(slug:string)=>{setActive(slug);setOpen(false)}
 return <nav ref={navRef} className={styles.nav} aria-label="Navegación deportiva">
  <div className={styles.navInner}>
   <div className={styles.primaryRow} role="group" aria-label="Accesos generales">
    <button type="button" className={styles.menu} aria-label="Deportes y competencias" aria-expanded={open} aria-controls="tablon-menu" onClick={()=>setOpen(v=>!v)}><Icon name="menu"/><span>Deportes</span></button>
    <div className={styles.desktopLinks}>
     <Link aria-current={pathname==='/hoy'?'page':undefined} className={pathname==='/hoy'?styles.navActive:''} href="/hoy" onClick={()=>navTo('')}>HOY</Link>
     <Link aria-current={pathname==='/calendario'?'page':undefined} className={pathname==='/calendario'?styles.navActive:''} href="/calendario" onClick={()=>navTo('')}>CALENDARIO</Link>
     <Link aria-current={pathname==='/calendario-arg'?'page':undefined} className={pathname==='/calendario-arg'?styles.navActive:''} href="/calendario-arg" onClick={()=>navTo('')}><ArgentinaFlag/>CALENDARIO ARG</Link>
     <Link aria-current={pathname==='/mi-tablero'?'page':undefined} className={pathname==='/mi-tablero'?styles.navActive:''} href="/mi-tablero" onClick={()=>navTo('')}>MI TABLÓN</Link>
    </div>
   </div>
   <div className={styles.sportRow} role="group" aria-label="Disciplinas deportivas">
    <div className={styles.shortcutRail}>
     <button type="button" className={styles.railArrow} aria-label="Deportes anteriores" onClick={()=>move(-1)}>‹</button>
     <div ref={rail} className={styles.shortcuts}>
      <Link data-current={active==='selecciones'} aria-current={pathname==='/archivo'&&active==='selecciones'?'page':undefined} className={active==='selecciones'?styles.sportActive:styles.selections} href={url(undefined,undefined,'selecciones')} onClick={()=>navTo('selecciones')}><ArgentinaFlag/>Selecciones</Link>
      {catalog.map(s=><Link data-current={active===s.slug} aria-current={pathname==='/archivo'&&active===s.slug?'page':undefined} className={active===s.slug?styles.sportActive:''} key={s.slug} href={url(s.slug)} onClick={()=>navTo(s.slug)}><SportIcon slug={s.slug}/>{s.name}</Link>)}
      <Link data-current={active==='mundo'} aria-current={pathname==='/archivo'&&active==='mundo'?'page':undefined} className={active==='mundo'?styles.sportActive:styles.selections} href={url(undefined,undefined,'mundo')} onClick={()=>navTo('mundo')}><ArgentinaFlag/>Argentinos en el mundo</Link><Link data-current={olympics} aria-current={olympics?'page':undefined} className={olympics?styles.sportActive:''} href="/olimpicos" onClick={()=>navTo('olimpicos')}><span className={styles.olympicMark}><OlympicRings size={25}/></span>Olímpicos</Link>
     </div>
     <button type="button" className={styles.railArrow} aria-label="Más deportes" onClick={()=>move(1)}>›</button>
    </div>
   </div>
   {olympics&&<div className={styles.olympicRow} role="group" aria-label="Disciplinas olímpicas · en desarrollo">
    <div className={styles.shortcutRail}>
     <button type="button" className={styles.railArrow} aria-label="Disciplinas olímpicas anteriores" onClick={()=>moveOlympic(-1)}>‹</button>
     <div ref={olympicRail} className={styles.shortcuts} aria-label="Filtros olímpicos no habilitados">
      {olympicDisciplines.map(d=><button key={d.name} type="button" className={styles.olympicFilter} disabled title="Página en desarrollo"><span className={styles.sportIcon} aria-hidden="true">{d.icon}</span>{d.name}</button>)}
     </div>
     <button type="button" className={styles.railArrow} aria-label="Más disciplinas olímpicas" onClick={()=>moveOlympic(1)}>›</button>
    </div>
   </div>}
  </div>
  <div className={styles.bottomNav} aria-label="Accesos principales">
    <Link href="/hoy" aria-current={pathname==='/hoy'?'page':undefined} className={pathname==='/hoy'?styles.bottomActive:''} onClick={()=>navTo('')}><Icon name="home"/>Hoy</Link>
    <Link href="/calendario" aria-current={pathname==='/calendario'||pathname==='/calendario-arg'?'page':undefined} className={pathname.startsWith('/calendario')?styles.bottomActive:''} onClick={()=>navTo('')}><Icon name="calendar"/>Calendario</Link>
    <button type="button" className={open||pathname==='/archivo'||olympics?styles.bottomActive:''} aria-expanded={open} aria-controls="tablon-menu" onClick={()=>setOpen(v=>!v)}><Icon name="menu"/>Deportes</button>
    <Link href="/buscar" aria-current={pathname==='/buscar'?'page':undefined} className={pathname==='/buscar'||pathname==='/deportista'||pathname==='/equipo'?styles.bottomActive:''} onClick={()=>navTo('')}><Icon name="search"/>Buscar</Link>
    <Link href="/mi-tablero" aria-current={pathname==='/mi-tablero'?'page':undefined} className={pathname==='/mi-tablero'?styles.bottomActive:''} onClick={()=>navTo('')}><Icon name="star"/>Mi Tablón</Link>
  </div>
  {open&&<><button className={styles.backdrop} aria-label="Cerrar menú" onClick={()=>setOpen(false)}/><div className={styles.drawer} id="tablon-menu" role="dialog" aria-modal="true" aria-label="Deportes y competencias"><div className={styles.drawerHead}><strong>Deportes y competencias</strong><button aria-label="Cerrar menú" onClick={()=>setOpen(false)}>×</button></div>
   <div className={styles.drawerBody}><div className={styles.drawerQuick}><Link href="/archivo?grupo=mundo" onClick={()=>navTo('mundo')}><ArgentinaFlag/>Argentinos en el mundo</Link><Link href="/calendario-arg" onClick={()=>navTo('')}><ArgentinaFlag/>Calendario ARG</Link><Link href="/buscar" onClick={()=>navTo('')}><Icon name="search"/> Buscar</Link></div><details><summary><ArgentinaFlag/> SELECCIONES</summary><Link href={url(undefined,undefined,'selecciones')} onClick={()=>navTo('selecciones')}>Todas las selecciones</Link>{catalog.filter(s=>s.competitions.some(c=>c.kind==='selecciones')).map(s=><Link key={s.slug} href={url(s.slug,undefined,'selecciones')} onClick={()=>setOpen(false)}>{s.name}</Link>)}</details>
   {catalog.map(s=><details key={s.slug}><summary><SportIcon slug={s.slug}/>{s.name}</summary><Link href={url(s.slug)} onClick={()=>navTo(s.slug)}>Todas las competencias</Link>
     {(['Tenis','Boxeo','Motor'].includes(s.name)?['mundo','selecciones','clubes']:['selecciones','clubes','mundo']).map(k=><details key={k} className={styles.nested}><summary>{k==='selecciones'?<><ArgentinaFlag/> Selecciones</>:k==='mundo'?'Argentinos por el mundo':'Competencias de clubes'}</summary>
      {s.competitions.filter(c=>c.kind===k).length===0?<p>Sin registros disponibles.</p>:<><Link href={url(s.slug,undefined,k)} onClick={()=>navTo(s.slug)}>Ver todas</Link>{k==='clubes'?<ClubGroups sport={s.name} slug={s.slug} names={s.competitions.filter(c=>c.kind===k).map(c=>c.name)} onNavigate={()=>navTo(s.slug)}/>:Array.from(new Set(s.competitions.filter(c=>c.kind===k).sort((a,b)=>compareCompetitions(s.name,a.name,b.name)).map(c=>parentCompetition(s.name,c.name)))).map(c=><Link key={c} href={url(s.slug,c,k)} onClick={()=>navTo(s.slug)}><Crest sport={s.name} name={c} competition/>{c}</Link>)}</>}
     </details>)}
   </details>)}
   <Link href="/olimpicos" className={styles.olympicDrawerLink} onClick={()=>navTo('olimpicos')}><span className={styles.olympicMark}><OlympicRings size={25}/></span><strong>Olímpicos</strong><small>En desarrollo</small></Link>
  </div></div></>}
 </nav>
}


function Icon({name}:{name:string}){const paths:Record<string,string>={menu:'M4 6h16M4 12h16M4 18h16',search:'M21 21l-4.4-4.4M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',home:'M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z',calendar:'M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 2v4M17 2v4M3 9h18',flag:'M5 22V3m0 1c5-4 8 4 15 0v11c-7 4-10-4-15 0',star:'m12 3 2.8 5.8 6.4.9-4.6 4.5 1 6.4-5.6-3-5.6 3 1-6.4L2.8 9.7l6.4-.9z'};return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>}


const sportIcons: Record<string,string> = {
 futbol:'⚽',basquet:'🏀',hockey:'🏑',rugby:'🏉',voley:'🏐',handball:'🤾',tenis:'🎾',futsal:'⚽','futbol-playa':'⚽',padel:'🏓',polo:'🏇',golf:'⛳',boxeo:'🥊',esports:'🎮',motor:'🏎️'
}
function SportIcon({slug}:{slug:string}){
 return <span className={styles.sportIcon} aria-hidden="true">{slug==='padel'?<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M7 16C2 11 5 4 11 3c7-1 10 6 6 11l-5 4-4 4-2-2 4-4Z"/><path d="M10 7h.1M13 7h.1M9 10h.1M12 10h.1M15 10h.1M11 13h.1M14 13h.1"/></svg>:sportIcons[slug]??'🏅'}</span>
}
function ArgentinaFlag(){
 return <img className={styles.normalFlag} src="/visuals/flags/ar.svg" alt="Argentina"/>
}
function ClubGroups({sport,slug,names,onNavigate}:{sport:string;slug:string;names:string[];onNavigate:()=>void}){
 const groups=new Map<string,Map<string,Set<string>>>()
 for(const name of names.sort((a,b)=>compareCompetitions(sport,a,b))){
  const n=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  const gender=/femenin|damas|mujeres/.test(n)?'Femenino':/masculin|caballeros|varones/.test(n)||sport==='Fútbol'||sport==='Rugby'&&/^urba/.test(n)?'Masculino':'Sin rama especificada'
  const category=/senior|veteran/.test(n)?'Veteranos':/reserva|juvenil|sub.?\d+|\bu\d+|desarrollo/.test(n)?'Juveniles y Reserva':sport==='Fútbol'&&/primera nacional|primera b|primera c|federal|promocional/.test(n)?'Ascenso':'Primera y Mayores'
  if(!groups.has(gender))groups.set(gender,new Map())
  const g=groups.get(gender)!;if(!g.has(category))g.set(category,new Set());g.get(category)!.add(/^Reserva femenina/.test(name)?name:parentCompetition(sport,name))
 }
 return <>{Array.from(groups.entries()).map(([gender,cats])=><details key={gender} className={styles.nested}><summary>{gender}</summary>{Array.from(cats.entries()).map(([category,items])=><details key={category} className={styles.nested}><summary>{category}</summary>{Array.from(items).map(c=><Link key={c} href={url(slug,c,'clubes')} onClick={onNavigate}><Crest sport={sport} name={c} competition/>{c.replace(/ · Anual$/,'')}</Link>)}</details>)}</details>)}</>
}
