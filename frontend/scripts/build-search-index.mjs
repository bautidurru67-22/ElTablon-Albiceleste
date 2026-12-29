import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const json = path => JSON.parse(readFileSync(join(root, path), 'utf8'))
const catalog = json('src/lib/archive-catalog.json')
const knownClubs = new Set(json('src/lib/arg-clubs.json'))
const curatedAliases = json('src/lib/club-aliases.json')
const athleteAliases = json('src/lib/athlete-aliases.json')
for(const a of curatedAliases) if([a.name,...a.aliases].some(n=>knownClubs.has(String(n).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()))) knownClubs.add(String(a.name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim())
const publicDir = join(root, 'public/archivo')
const destination = join(root, 'public/busqueda')
mkdirSync(destination, { recursive: true })
const norm = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const display = (sport, name) => {
  const canonical=curatedAliases.find(a=>a.sport===sport&&[a.name,...a.aliases].some(n=>norm(n)===norm(name)))?.name||name
  if (!['Rugby','Hockey','Vóley'].includes(sport)) return canonical
  const n = norm(name)
  const yes = /^(geba|gimnasia y esgrima(?: de)? buenos aires|gimnasia y esgrima)(?: [a-e])?$/.test(n) || (sport === 'Hockey' && /^g y esgrima(?: [a-e])?$/.test(n))
  return yes ? 'GEBA' + (n.match(/ ([a-e])$/) ? ' ' + n.slice(-1).toUpperCase() : '') : canonical
}
const sports = new Map(catalog.map(s=>[s.name,s.slug]))
const teamSports = new Set(['Fútbol','Básquet','Hockey','Rugby','Vóley','Handball','Futsal','Fútbol playa','Polo','Esports','Tenis'])
const realName = n => Boolean(norm(n)) && !/^(?:a confirmar|por confirmar|sin rival|no definido|tbd|bye|libre|participacion argentina|ganador|perdedor)(?: |$)/.test(norm(n))
const entities = new Map()
const events = []
const eventKeys = new Set()
const individualEntries = new Map()
const rankings = []
let discarded = 0
function record(kind, name, sport, extra = {}) {
  const team = extra.team || ''
  const key = [kind, norm(name), sport, norm(team),extra.group||''].join('|')
  if(!entities.has(key)) entities.set(key,{kind,name,sport,slug:sports.get(sport)||'',team:team||undefined,group:extra.group||undefined,contexts:new Set(),years:new Set(),count:0,profile:false,stats:0})
  const e=entities.get(key)
  if(extra.context) e.contexts.add(extra.context)
  if(extra.year && /^20\d{2}$/.test(extra.year)) e.years.add(extra.year)
  if(extra.profile) e.profile = true
  if(extra.stats) e.stats = Math.max(e.stats, extra.stats)
  e.count += extra.count||0
  return e
}
for(const sport of catalog) {
  const allowed = new Map(sport.competitions.map(c=>[c.name,c.kind]))
  for(const c of sport.competitions) record('competencia',c.name,sport.name,{group:c.kind})
  for(const file of sport.files) {
    const rows = json('public/archivo/'+file)
    if(!Array.isArray(rows)) throw new Error('Invalid archive '+file)
    for(const row of rows) {
      if(!Array.isArray(row)||row.length<7||!allowed.has(row[0])) {discarded++; continue}
      const [competition,date,home,away,status,score,time]=row.map(x=>String(x??''))
      if(!home && !away) {discarded++; continue}
      const group=allowed.get(competition),year=date.slice(0,4)
      const key=JSON.stringify([sport.slug,competition,date,norm(home),norm(away),status,score,time])
      if(eventKeys.has(key)) continue
      eventKeys.add(key)
      events.push([sport.slug,competition,date,home,away,status,score,time,group])
      record('competencia',competition,sport.name,{group,year,count:1})
      // These source categories identify individual competitors, rather than clubs.
      const individual = sport.name==='Boxeo'||sport.name==='Pádel'&&!/2027$/.test(competition)||(sport.name==='Tenis'&&/^(Grand Slam|Challenger|ITF|ATP|WTA)/.test(competition))
      const individualNames=individual?[home,away].flatMap(n=>n.split(' / ')):(sport.name==='Motor'&&competition==='Fórmula 1'?[away]:sport.name==='Motor'&&/^F1 · GP /.test(competition)?[home]:[])
      for(const name of individualNames) if(realName(name)&&norm(name).split(' ').length>=2) {
        const k=norm(name)+'|'+sport.name
        if(!individualEntries.has(k)) individualEntries.set(k,{name,sport:sport.name,contexts:new Set(),years:new Set(),count:0})
        const entry=individualEntries.get(k);entry.contexts.add(competition);if(/^20\d{2}$/.test(year))entry.years.add(year);entry.count++
      }
      if(group==='selecciones'||(group==='clubes'&&teamSports.has(sport.name))) for(const name of new Set([home,away])) {
        if(!realName(name)) continue
        const label=display(sport.name,name)
        record(group==='selecciones'?'seleccion':'equipo',label,sport.name,{context:competition,year,count:1})
      }
    }
  }
}
for(const r of [...json('public/archivo/planteles-archivo.json'),...readdirSync(publicDir).filter(f=>/^nominas-partidos-.*\.json$/.test(f)).flatMap(f=>json('public/archivo/'+f))]) {
  if(!sports.has(r.sport)||!realName(r.team)) continue
  record('equipo',display(r.sport,r.team),r.sport,{context:r.branch,year:r.season?.slice(0,4)})
  for(const p of r.players||[]) {
    if(realName(p.name)) record('deportista',p.name,r.sport,{team:r.team,context:r.branch,year:r.season?.slice(0,4)})
  }
}
for(const file of readdirSync(publicDir).filter(x=>/^profile-[a-z]+\.json$/.test(x))) {
  for(const p of json('public/archivo/'+file)) {
    if(!sports.has(p.sport)||!realName(p.name)) continue
    const e=record('deportista',p.name,p.sport,{team:p.team,profile:true,stats:p.stats?.length||0})
    for(const r of [...(p.rosters||[]),...(p.stats||[])]) {
      if(r.branch) e.contexts.add(r.branch)
      if(/^20\d{2}/.test(r.season||'')) e.years.add(r.season.slice(0,4))
    }
  }
}
const namedAthletes = new Set([...entities.values()].filter(e=>e.kind==='deportista').map(e=>norm(e.name)+'|'+e.sport))
for(const p of json('src/lib/arg-athletes.json')) {
  if(!sports.has(p.sport)||!realName(p.name)) continue
  if(!namedAthletes.has(norm(p.name)+'|'+p.sport)) record('deportista',p.name,p.sport)
}
for(const [key,p] of individualEntries) {
  const existing=[...entities.values()].filter(e=>e.kind==='deportista'&&norm(e.name)+'|'+e.sport===key)
  const e=existing.length===1?existing[0]:record('deportista',p.name,p.sport);e.count+=p.count
  p.contexts.forEach(v=>e.contexts.add(v));p.years.forEach(v=>e.years.add(v))
}
// These archived ranking tables contain identified individual competitors.
for(const sport of catalog) {
  for(const table of json('public/archivo/'+sport.tables)) {
    const ranking=Boolean(table.ranking)||(sport.name==='Tenis'||sport.name==='Pádel')&&/^(ATP|WTA|ITF|FIP)/.test(table.c)
    const drivers=sport.name==='Motor'&&table.c==='Fórmula 1'&&table.f==='Pilotos'
    if(!ranking&&!drivers) continue
    const col=table.cols.findIndex(c=>norm(c)===(drivers?'piloto':'deportista'))
    if(col<0) continue
    for(const row of table.rows||[]) {
      const name=String(row[col]||'')
      if(!realName(name)) continue
      const values=Object.fromEntries(table.cols.map((c,i)=>[c,row[i]]).filter(([c,v])=>c!==table.cols[col]&&(typeof v==='string'||typeof v==='number')))
      rankings.push({name,sport:sport.name,competition:table.c,section:table.f||'',source:table.rowSources?.[name]||table.u||'',values})
      const existing=[...entities.values()].filter(e=>e.kind==='deportista'&&norm(e.name)===norm(name)&&e.sport===sport.name)
      const e=existing.length===1?existing[0]:record('deportista',name,sport.name)
      e.ranking=true;e.contexts.add(table.c);if(/^20\d{2}/.test(table.asOf||''))e.years.add(table.asOf.slice(0,4))
      if(drivers&&/\b2026\b/.test(table.u||''))e.years.add('2026')
    }
  }
}
// Add the public canonical identity catalogue without coalescing club homonyms.
for(const p of json('src/lib/public-athletes-directory.json')){
 if(!sports.has(p.sport))continue
 const names=[p.name,...p.aliases].map(norm)
 const isGeba=t=>/^(geba|gimnasia y esgrima(?: de)? buenos aires|gimnasia y esgrima|geba rugby plantel superior)$/.test(norm(t))
 if(p.team==='GEBA'){
  for(const [k,e] of entities)if(e.kind==='deportista'&&e.sport===p.sport&&names.includes(norm(e.name))&&isGeba(e.team||''))entities.delete(k)
  const e=record('deportista',p.name,p.sport,{team:'GEBA',profile:true,stats:p.name==='Felipe Ortiz'?1:2,year:'2026',context:'URBA Primera A'});e.years.add('2025');e.contexts.add('URBA Primera B')
 }else if(![...entities.values()].some(e=>e.kind==='deportista'&&e.sport===p.sport&&norm(e.name)===norm(p.name)))record('deportista',p.name,p.sport,{profile:true,context:'Nómina oficial'})
}
// Institutions are linked across sports only when their name matches the Argentine club registry.
const clubs = new Map()
for(const e of entities.values()) if(e.kind==='equipo' && knownClubs.has(norm(e.name))) {
  const k=norm(e.name)
  if(!clubs.has(k)) clubs.set(k,{kind:'club',name:e.name,sport:'',slug:'',sports:new Set(),years:new Set(),contexts:new Set(),count:0})
  const c=clubs.get(k);c.sports.add(e.sport);e.years.forEach(y=>c.years.add(y));e.contexts.forEach(y=>c.contexts.add(y));c.count+=e.count
}
const list=[...entities.values(),...clubs.values()].map(e=>({...e,contexts:[...e.contexts],years:[...e.years].sort().reverse(),...(e.sports?{sports:[...e.sports]}:{})}))
for(const e of list) if(['club','equipo','seleccion'].includes(e.kind)) {
  const aliases=curatedAliases.filter(a=>(e.sport===a.sport||e.sports?.includes(a.sport))&&norm(a.name)===norm(e.name)).flatMap(a=>a.aliases)
  if(/^geba(?: [a-e])?$/i.test(e.name))aliases.push('Gimnasia y Esgrima de Buenos Aires'+e.name.slice(4))
  if(aliases.length)e.aliases=[...new Set(aliases)]
}
for(const e of list) if(e.kind==='deportista'){const a=athleteAliases.find(x=>x.sport===e.sport&&norm(x.name)===norm(e.name));if(a)e.aliases=a.aliases}
list.sort((a,b)=>a.name.localeCompare(b.name,'es')||a.sport.localeCompare(b.sport,'es'))
events.sort((a,b)=>b[2].localeCompare(a[2]))
writeFileSync(join(destination,'entidades.json'),JSON.stringify(list))
writeFileSync(join(destination,'eventos.json'),JSON.stringify(events))
writeFileSync(join(destination,'rankings.json'),JSON.stringify(rankings))
const manifest={rankings:rankings.length,entities:list.length,events:events.length,excludedRows:discarded,competitions:list.filter(e=>e.kind==='competencia').length,athleteRecords:list.filter(e=>e.kind==='deportista').length,teams:list.filter(e=>e.kind==='equipo').length,clubs:list.filter(e=>e.kind==='club').length,selections:list.filter(e=>e.kind==='seleccion').length}
writeFileSync(join(destination,'manifest.json'),JSON.stringify(manifest))
console.log('Search archive:',manifest)
