'use client'
import {useEffect,useMemo,useState} from 'react'
import catalog from '@/lib/archive-catalog.json'
import {isGeba,normalizeName} from '@/lib/geba'
import styles from './Archive.module.css'
type Entry=[string,string,string,string,string,string,string,string,string]
type Event={sport:string;row:Entry}
type Table={c:string;f?:string;cols:string[];rows:string[][];u?:string}
type Evidence={event_date:string;round:number;home:string;away:string;score:string;detail:{tries:string;kicks:string;source:string;note?:string;rival?:string;rivalSource?:string;corroboration?:string}}
type Lineup={starters:string[];subs:string[];note?:string}
type Playoff={date:string;home:string;away:string;source:string;local:Lineup;visitor:Lineup}
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const dateLabel=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)?d.split('-').reverse().join('/'):d||'Fecha pendiente'
const get=async<T,>(file:string):Promise<T>=>{const r=await fetch('/archivo/'+file);if(!r.ok)throw new Error(file);return r.json()}
function Team({sport,name}:{sport:string;name:string}){return <span className={styles.team}>{isGeba(sport,name)&&<img src="/branding/geba.png" alt="GEBA" className={styles.crest}/>}<span>{name||'—'}</span></span>}
function Card({sport,row,geba,playoffs}:{sport:string;row:Entry;geba:Evidence[];playoffs:Playoff[]}){
 const [c,d,a,b,st,r,t,u]=row
 const g=sport==='Rugby'&&c==='URBA Primera A'&&(isGeba(sport,a)||isGeba(sport,b))?geba.find(v=>v.event_date===d):undefined
 const l=sport==='Rugby'&&c==='URBA Primera A'?playoffs.find(v=>v.date===d&&normalizeName(v.home)===normalizeName(a)&&normalizeName(v.away)===normalizeName(b)):undefined
 return <details className={styles.event}><summary><div className={styles.meta}><span>{dateLabel(d)} · {st||'Estado pendiente'}</span><span>Ficha ▾</span></div><div className={styles.teams}><Team sport={sport} name={a}/><span className={styles.score}>{r||t||'Horario pendiente'}</span><Team sport={sport} name={b}/></div></summary>
  <div className={styles.detail}><p><strong>{c}</strong>{g?' · Fecha '+g.round:''}</p>{g?.detail&&<><p><strong>GEBA · Tries:</strong> {g.detail.tries}</p><p><strong>Patadas:</strong> {g.detail.kicks}</p>{g.detail.rival&&<p><strong>Rival · Anotadores documentados:</strong> {g.detail.rival}</p>}{g.detail.note&&<p>{g.detail.note}</p>}<a href={g.detail.source} target="_blank" rel="noreferrer">Crónica</a>{g.detail.rivalSource&&<a href={g.detail.rivalSource} target="_blank" rel="noreferrer">Fuente rival</a>}{g.detail.corroboration&&<a href={g.detail.corroboration} target="_blank" rel="noreferrer">Contraste</a>}</>}
   {l?<><p><strong>Formaciones anunciadas antes del partido</strong></p>{[[a,l.local],[b,l.visitor]].map(([name,v],i)=>{const line=v as Lineup;return <div key={i}><p><strong>{name as string}</strong></p>{line.starters.length>0?<ol style={{paddingLeft:24}}>{line.starters.map((n,j)=><li key={j}>{n}</li>)}</ol>:<p>Titulares: en proceso.</p>}<p><strong>Suplentes informados:</strong> {line.subs.join(' · ')}</p>{line.note&&<p>{line.note}</p>}</div>})}<a href={l.source} target="_blank" rel="noreferrer">Fuente de formaciones</a></>:<p>Formaciones titulares y suplentes: en proceso.</p>}{u&&<a href={u} target="_blank" rel="noreferrer">Fuente del evento</a>}</div>
 </details>
}
export default function ArchivePortal({calendar=false,initialSport='',initialComp='',initialGroup=''}:{calendar?:boolean;initialSport?:string;initialComp?:string;initialGroup?:string}){
 const [sport,setSport]=useState(initialSport),[comp,setComp]=useState(initialComp),[kind,setKind]=useState(initialGroup),[date,setDate]=useState(calendar?today():''),[team,setTeam]=useState(''),[data,setData]=useState<Event[]>([]),[tables,setTables]=useState<{sport:string;table:Table}[]>([]),[geba,setGeba]=useState<Evidence[]>([]),[playoffs,setPlayoffs]=useState<Playoff[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[limit,setLimit]=useState(25)
 const selected=useMemo(()=>catalog.filter(s=>!sport||s.slug===sport),[sport])
 useEffect(()=>{let cancelled=false;setLoading(true);setError('');setData([]);setTables([]);Promise.all(selected.map(async s=>({sport:s.name,rows:(await Promise.all(s.files.map(f=>get<Entry[]>(f)))).flat(),tables:await get<Table[]>(s.tables)}))).then(results=>{if(cancelled)return;setData(results.flatMap(a=>a.rows.map(row=>({sport:a.sport,row}))));setTables(results.flatMap(a=>a.tables.map(table=>({sport:a.sport,table}))))}).catch(()=>{if(!cancelled)setError('No se pudo cargar el archivo deportivo. Volvé a intentar recargando la página.')}).finally(()=>{if(!cancelled)setLoading(false)});return()=>{cancelled=true}},[selected])
 useEffect(()=>{get<Evidence[]>('geba.json').then(setGeba).catch(()=>{});get<Playoff[]>('urba-playoffs.json').then(setPlayoffs).catch(()=>{})},[])
 useEffect(()=>setLimit(25),[sport,comp,kind,date,team])
 const comps=selected.flatMap(s=>s.competitions.filter(c=>!kind||c.kind===kind))
 const valid=(sp:string,c:string)=>selected.some(s=>s.name===sp&&s.competitions.some(v=>v.name===c&&(!kind||v.kind===kind)))&&(!comp||c===comp)
 const filtered=useMemo(()=>data.filter(e=>valid(e.sport,e.row[0])&&(!date||e.row[1]===date)&&(!team||normalizeName(e.row[2]+' '+e.row[3]).includes(normalizeName(team))||(normalizeName(team)==='geba'&&(isGeba(e.sport,e.row[2])||isGeba(e.sport,e.row[3]))))).sort((a,b)=>b.row[1].localeCompare(a.row[1])),[data,selected,kind,comp,date,team])
 const groups=Array.from(filtered.reduce((m,e)=>{let k=e.sport+' · '+e.row[0];const v=m.get(k)||[];v.push(e);m.set(k,v);return m},new Map<string,Event[]>()))
 const availableTables=tables.filter(t=>valid(t.sport,t.table.c))
 return <section className={styles.archive}>
  <h1>{calendar?'Calendario':kind==='selecciones'?'🇦🇷 Selecciones':kind==='mundo'?'Argentinos por el mundo':sport?selected[0]?.name||'Deportes':'Deportes y competencias'}</h1>
  <p className={styles.muted}>Archivo beta · Registros existentes hasta el 27/12/2026; no representa una transmisión en vivo. Consultá las fuentes en cada ficha.</p>
  <div className={styles.filters}><label>Deporte<select value={sport} onChange={e=>{setSport(e.target.value);setComp('')}}><option value="">Todos</option>{catalog.map(s=><option key={s.slug} value={s.slug}>{s.name}</option>)}</select></label><label>Grupo<select value={kind} onChange={e=>{setKind(e.target.value);setComp('')}}><option value="">Todos</option><option value="selecciones">Selecciones</option><option value="clubes">Clubes</option><option value="mundo">Argentinos por el mundo</option></select></label><label>Competencia<select value={comp} onChange={e=>setComp(e.target.value)}><option value="">Todas</option>{Array.from(new Set(comps.map(c=>c.name))).map(c=><option key={c}>{c}</option>)}</select></label><label>Fecha<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Equipo<input placeholder="Ej. GEBA" value={team} onChange={e=>setTeam(e.target.value)}/></label></div>
  <div className={styles.filters}><button onClick={()=>setDate(today())}>Hoy</button><button onClick={()=>{setDate('');setTeam('')}}>Todas las fechas</button>{sport==='rugby'&&<button onClick={()=>{setComp('URBA Primera A');setKind('clubes');setDate('');setTeam('GEBA')}}>GEBA · Primera A</button>}</div>
  {loading?<p>Cargando eventos...</p>:error?<p role="alert">{error}</p>:<><h2>Fixture y resultados · {filtered.length}</h2>{!filtered.length&&<p>No hay eventos registrados para los filtros actuales.</p>}
   <div className={styles.groups}>{groups.map(([key,events])=><details key={key} className={styles.group} open={Boolean(comp)||groups.length===1}><summary>{key} ({events.length})</summary>{events.slice(0,limit).map((e,i)=><Card key={e.row.slice(0,4).join('|')+'-'+i} sport={e.sport} row={e.row} geba={geba} playoffs={playoffs}/>)}{events.length>limit&&<button className={styles.more} onClick={()=>setLimit(n=>n+25)}>Ver más eventos</button>}</details>)}</div>
   {!calendar&&availableTables.length>0&&<><h2>Tablas de posiciones</h2><div className={styles.groups}>{availableTables.map(({sport:s,table:t},i)=><details className={styles.group} key={s+t.c+i}><summary>{t.c}{t.f?' · '+t.f:''}</summary><div className={styles.tableWrap}><table><thead><tr>{t.cols.map((v,j)=><th key={j}>{v}</th>)}</tr></thead><tbody>{t.rows.map((row,j)=><tr key={j}>{row.map((v,k)=><td key={k}>{isGeba(s,String(v))&&<img className={styles.crest} alt="GEBA" src="/branding/geba.png"/>}{v}</td>)}</tr>)}</tbody></table>{t.u&&<a href={t.u} target="_blank" rel="noreferrer">Fuente</a>}</div></details>)}</div></>}
  </>}
 </section>
}
