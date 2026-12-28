'use client'
import {useEffect,useMemo,useState} from 'react'
import catalog from '@/lib/archive-catalog.json'
import {isGeba,normalizeName,displayTeam} from '@/lib/geba'
import styles from './Archive.module.css'
import Crest from './Crest'
import phases from '@/lib/visual-phases.json'
type Entry=[string,string,string,string,string,string,string,string,string]
type Event={sport:string;row:Entry}
type Table={c:string;f?:string;cols:string[];rows:string[][];u?:string}
type Evidence={event_date:string;round:number;home:string;away:string;score:string;detail:{tries:string;kicks:string;source:string;note?:string;rival?:string;rivalSource?:string;corroboration?:string}}
type Lineup={starters:string[];subs:string[];note?:string}
type Playoff={date:string;home:string;away:string;source:string;local:Lineup;visitor:Lineup}
const dayFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'})
const today=()=>dayFormatter.format(new Date())
const shiftDay=(n:number)=>{const d=new Date(today()+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
const dateLabel=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)?d.split('-').reverse().join('/'):d||'Fecha pendiente'
const get=async<T,>(file:string):Promise<T>=>{const r=await fetch('/archivo/'+file);if(!r.ok)throw new Error(file);return r.json()}
const phaseIndex=phases as Record<string,string>
const phase=(e:Event)=>phaseIndex[e.sport+'::'+e.row[0]+'::'+e.row[1]]||(/^fase |^zona |^playoff/i.test(e.row[8]||'')?e.row[8]:'')
const upcoming=(e:Event)=>/programado|anunciado|participantes a confirmar|upcoming/i.test(e.row[4]||'')&&e.row[1]>=today()
const order=(a:Event,b:Event)=>{const x=a.row[1]+' '+(a.row[6]||'99:99'),y=b.row[1]+' '+(b.row[6]||'99:99');return upcoming(a)?x.localeCompare(y):y.localeCompare(x)}
const tableSeason=(t:Table)=>{const m=(t.c+' '+(t.f||'')+' '+(t.u||'')).match(/\b(20\d{2})(?:[-/](20\d{2}|\d{2}))?\b/);return m?Array.from(new Set([m[1],...(m[2]?[m[2].length===2&&Number(m[2])===Number(m[1].slice(2))+1?'20'+m[2]:m[2].length===4?m[2]:m[1]]:[])])):[]}
function Team({sport,name,selection=false,competition}:{sport:string;name:string;selection?:boolean;competition?:string}){return <span className={styles.team}><Crest sport={sport} name={name} selection={selection} competitionName={competition}/><span>{displayTeam(sport,name)||'—'}</span></span>}
function Card({sport,row,geba,playoffs}:{sport:string;row:Entry;geba:Evidence[];playoffs:Playoff[]}){
 const [c,d,a,b,st,r,t,u]=row
 const stale=d<today()&&/programado|anunciado|participantes a confirmar/i.test(st||'')&&!r
 const selection=catalog.some(s=>s.name===sport&&s.competitions.some(v=>v.name===c&&v.kind==='selecciones'))
 const g=sport==='Rugby'&&c==='URBA Primera A'&&(isGeba(sport,a)||isGeba(sport,b))?geba.find(v=>v.event_date===d):undefined
 const l=sport==='Rugby'&&c==='URBA Primera A'?playoffs.find(v=>v.date===d&&normalizeName(v.home)===normalizeName(a)&&normalizeName(v.away)===normalizeName(b)):undefined
 return <details className={styles.event}><summary><div className={styles.meta}><span>{dateLabel(d)} · {stale?'Sin resultado archivado':st||'Estado pendiente'}</span><span>Ficha ▾</span></div><div className={styles.teams}><Team sport={sport} name={a} selection={selection} competition={c}/><span className={styles.score}>{r||(stale?'Sin dato':t||(/finalizado|finished/i.test(st)?'Sin dato':'A confirmar'))}</span><Team sport={sport} name={b} selection={selection} competition={c}/></div></summary>
  <div className={styles.detail}><p><strong>{c}</strong>{g?' · Fecha '+g.round:''}</p>{g?.detail&&<><p><strong>GEBA · Tries:</strong> {g.detail.tries}</p><p><strong>Patadas:</strong> {g.detail.kicks}</p>{g.detail.rival&&<p><strong>Rival · Anotadores documentados:</strong> {g.detail.rival}</p>}{g.detail.note&&<p>{g.detail.note}</p>}<a href={g.detail.source} target="_blank" rel="noreferrer">Crónica</a>{g.detail.rivalSource&&<a href={g.detail.rivalSource} target="_blank" rel="noreferrer">Fuente rival</a>}{g.detail.corroboration&&<a href={g.detail.corroboration} target="_blank" rel="noreferrer">Contraste</a>}</>}
   {l?<><p><strong>Formaciones anunciadas antes del partido</strong></p>{[[a,l.local],[b,l.visitor]].map(([name,v],i)=>{const line=v as Lineup;return <div key={i}><p><strong>{name as string}</strong></p>{line.starters.length>0?<ol style={{paddingLeft:24}}>{line.starters.map((n,j)=><li key={j}>{n}</li>)}</ol>:<p>Titulares: en proceso.</p>}<p><strong>Suplentes informados:</strong> {line.subs.join(' · ')}</p>{line.note&&<p>{line.note}</p>}</div>})}<a href={l.source} target="_blank" rel="noreferrer">Fuente de formaciones</a></>:<p>Formaciones titulares y suplentes: en proceso.</p>}{u&&<a href={u} target="_blank" rel="noreferrer">Fuente del evento</a>}</div>
 </details>
}
export default function ArchivePortal({calendar=false,home=false,initialSport='',initialComp='',initialGroup=''}:{calendar?:boolean;home?:boolean;initialSport?:string;initialComp?:string;initialGroup?:string}){
 const [sport,setSport]=useState(initialSport),[comp,setComp]=useState(initialComp),[kind,setKind]=useState(initialGroup),[date,setDate]=useState(calendar?today():''),[team,setTeam]=useState(''),[data,setData]=useState<Event[]>([]),[tables,setTables]=useState<{sport:string;table:Table}[]>([]),[geba,setGeba]=useState<Evidence[]>([]),[playoffs,setPlayoffs]=useState<Playoff[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[year,setYear]=useState(today().slice(0,4))
 useEffect(()=>{setSport(initialSport);setComp(initialComp);setKind(initialGroup)},[initialSport,initialComp,initialGroup])
 const selected=useMemo(()=>catalog.filter(s=>!sport||s.slug===sport),[sport])
 useEffect(()=>{let cancelled=false;setLoading(true);setError('');setData([]);setTables([]);Promise.all(selected.map(async s=>({sport:s.name,rows:(await Promise.all(s.files.map(f=>get<Entry[]>(f)))).flat(),tables:await get<Table[]>(s.tables)}))).then(results=>{if(cancelled)return;setData(results.flatMap(a=>a.rows.map(row=>({sport:a.sport,row}))));setTables(results.flatMap(a=>a.tables.map(table=>({sport:a.sport,table}))))}).catch(()=>{if(!cancelled)setError('No se pudo cargar el archivo deportivo. Volvé a intentar recargando la página.')}).finally(()=>{if(!cancelled)setLoading(false)});return()=>{cancelled=true}},[selected])
 useEffect(()=>{get<Evidence[]>('geba.json').then(setGeba).catch(()=>{});get<Playoff[]>('urba-playoffs.json').then(setPlayoffs).catch(()=>{})},[])
 const comps=selected.flatMap(s=>s.competitions.filter(c=>!kind||c.kind===kind))
 const valid=(sp:string,c:string)=>selected.some(s=>s.name===sp&&s.competitions.some(v=>v.name===c&&(!kind||v.kind===kind)))&&(!comp||c===comp)
 const filtered=useMemo(()=>data.filter(e=>valid(e.sport,e.row[0])&&(!year||e.row[1].startsWith(year+'-'))&&(!date||e.row[1]===date)&&(!team||normalizeName(e.row[2]+' '+e.row[3]).includes(normalizeName(team))||(normalizeName(team)==='geba'&&(isGeba(e.sport,e.row[2])||isGeba(e.sport,e.row[3]))))).sort((a,b)=>Number(upcoming(b))-Number(upcoming(a))||order(a,b)),[data,selected,kind,comp,date,team,year])
 const groups=Array.from(filtered.reduce((m,e)=>{let k=e.sport+' · '+e.row[0];const v=m.get(k)||[];v.push(e);m.set(k,v);return m},new Map<string,Event[]>()))
 const availableTables=tables.filter(t=>valid(t.sport,t.table.c)&&(!year||tableSeason(t.table).includes(year)))
 const unknownTables=tables.filter(t=>valid(t.sport,t.table.c)&&!tableSeason(t.table).length)
 return <section className={styles.archive}>
  <h1>{home?'Hoy':calendar?'Calendario':kind==='selecciones'?'🇦🇷 Selecciones':kind==='mundo'?'Argentinos por el mundo':sport?selected[0]?.name||'Deportes':'Deportes y competencias'}</h1>
  <p className={styles.muted}>Archivo beta · Registros existentes hasta el 27/12/2026; no representa una transmisión en vivo. Consultá las fuentes en cada ficha.</p>
  <div className={styles.filters}><label>Año del evento<select value={year} onChange={e=>{setYear(e.target.value);setDate('')}}><option value="2026">2026</option><option value="2027">2027</option>{Array.from(new Set(data.map(e=>e.row[1].slice(0,4)).filter(y=>/^20\d{2}$/.test(y)&&y!=='2026'&&y!=='2027'))).sort().reverse().map(y=><option key={y}>{y}</option>)}<option value="">Todas / histórico</option></select></label><label>Deporte<select value={sport} onChange={e=>{setSport(e.target.value);setComp('')}}><option value="">Todos</option>{catalog.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label><label>Grupo<select value={kind} onChange={e=>{setKind(e.target.value);setComp('')}}><option value="">Todos</option><option value="selecciones">Selecciones</option><option value="clubes">Clubes</option><option value="mundo">Argentinos por el mundo</option></select></label><label className={styles.wide}>Competencia<select value={comp} onChange={e=>setComp(e.target.value)}><option value="">Todas</option>{Array.from(new Set(comps.map(c=>c.name))).map(c=><option key={c}>{c}</option>)}</select></label><label>Fecha<input type="date" value={date} onChange={e=>{setDate(e.target.value);if(e.target.value)setYear(e.target.value.slice(0,4))}}/></label><label>Equipo<input placeholder="Ej. GEBA" value={team} onChange={e=>setTeam(e.target.value)}/></label></div>
  <div className={styles.actions}>{calendar&&<button onClick={()=>{const d=shiftDay(-1);setDate(d);setYear(d.slice(0,4))}}>Ayer</button>}<button onClick={()=>{setDate(today());setYear(today().slice(0,4))}}>Hoy</button>{calendar&&<button onClick={()=>{const d=shiftDay(1);setDate(d);setYear(d.slice(0,4))}}>Mañana</button>}<button onClick={()=>{setDate('');setTeam('')}}>Todas las fechas</button>{sport==='rugby'&&<button onClick={()=>{setComp('URBA Primera A');setKind('clubes');setDate('');setYear('2026');setTeam('GEBA')}}>GEBA · Primera A</button>}</div>
  {loading?<p>Cargando eventos...</p>:error?<p role="alert">{error}</p>:<><h2>Fixture y resultados · {filtered.length}</h2>{!filtered.length&&<p>No hay eventos registrados para los filtros actuales.</p>}
   <div className={styles.groups}>{groups.map(([key,events])=><Competition key={key+'|'+year+'|'+date+'|'+team+'|'+kind} title={key} events={events} open={Boolean(comp)||groups.length===1} geba={geba} playoffs={playoffs}/>)}</div>
   {!calendar&&availableTables.length>0&&<><h2>Tablas de posiciones</h2><div className={styles.groups}>{availableTables.map(({sport:s,table:t},i)=><details className={styles.group} key={s+t.c+i}><summary>{t.c}{t.f?' · '+t.f:''} · {tableSeason(t).join('/')||'Temporada no identificada'}</summary><div className={styles.tableWrap}><table><thead><tr>{t.cols.map((v,j)=><th key={j}>{v}</th>)}</tr></thead><tbody>{t.rows.map((row,j)=><tr key={j}>{row.map((v,k)=><td key={k}>{/^(equipo|club|seleccion|selección)$/i.test(t.cols[k]||'')?<><Crest sport={s} name={String(v)}/>{displayTeam(s,String(v))}</>:v}</td>)}</tr>)}</tbody></table>{t.u&&<a href={t.u} target="_blank" rel="noreferrer">Fuente</a>}</div></details>)}</div></>}
  {!calendar&&year&&unknownTables.length>0&&<p className={styles.muted}>{unknownTables.length} tablas sin temporada verificable: disponibles en Todas / histórico.</p>}
  </>}
 </section>
}


function Competition({title,events,open,geba,playoffs}:{title:string;events:Event[];open:boolean;geba:Evidence[];playoffs:Playoff[]}){
 const [limit,setLimit]=useState(25)
 const [future,past]=[events.filter(upcoming),events.filter(e=>!upcoming(e))]
 const sections=[{title:'Próximos',rows:future},{title:'Resultados y eventos anteriores',rows:past}]
 return <details className={styles.group} open={open}><summary><span><Crest sport={events[0].sport} name={events[0].row[0]} competition/>{title} ({events.length})</span></summary>{sections.filter(s=>s.rows.length).map(section=><div key={section.title}><h3 className={styles.sectionTitle}>{section.title}</h3>{section.rows.slice(0,limit).map((e,i)=>{const prev=section.rows[i-1];const label=phase(e);return <div key={e.row.slice(0,4).join('|')+'-'+i}>{(!prev||prev.row[1]!==e.row[1]||phase(prev)!==label)&&<div className={styles.dateGroup}>{label?label+' · ':''}{dateLabel(e.row[1])}</div>}<Card sport={e.sport} row={e.row} geba={geba} playoffs={playoffs}/></div>})}{section.rows.length>limit&&<button className={styles.more} onClick={()=>setLimit(n=>n+25)}>Ver más eventos</button>}</div>)}</details>
}
