import type {SearchEntity, SearchEvent} from './search-engine'
import {normalize, entityHref} from './search-engine'
import catalog from './archive-catalog.json'
import aliases from './club-aliases.json'
import verified from './club-verified-links.json'
import nationals from './arg-athletes.json'
import {parentCompetition} from './competition-order'
import f1 from '../../public/archivo/f1-carreras-2026.json'

export type Follow = {kind:SearchEntity['kind'];name:string;sport:string;sports?:string[];aliases?:string[];team?:string;href:string;id:string}
export const sportNames:Record<string,string>=Object.fromEntries(catalog.map(s=>[s.slug,s.name]))
export const sportSlug=(name:string)=>catalog.find(s=>normalize(s.name)===normalize(name)||normalize(s.slug)===normalize(name))?.slug||''
const clubIdentityCache=new Map<string,string>()
const clubIdentity=(sport:string,name:string)=>{
 const k=sport+'|'+normalize(name);if(clubIdentityCache.has(k))return clubIdentityCache.get(k)!;const id=lookupClub(sport,name);clubIdentityCache.set(k,id);return id
}
const lookupClub=(sport:string,name:string)=>{
 const n=normalize(name)
 if(['Rugby','Hockey','Vóley'].includes(sport)&&/^(geba|gimnasia y esgrima (?:de )?buenos aires)(?: [a-e])?$/.test(n))return 'geba'
 if(verified.disciplines.some(d=>d.club_name==='Racing Club de Avellaneda'&&(d.sport===sport||d.sport==='Hockey sobre césped'&&sport==='Hockey'))&&/^racing club(?: de avellaneda| [a-e])?(?: masculino| femenino)?$/.test(n))return 'racing-club'
 const a=aliases.find(a=>a.sport===sport&&[a.name,...a.aliases].some(v=>normalize(v)===n))
 if(a)return a.id
 const v=verified.teams.find(v=>v.sport===sport&&normalize(v.team)===n)
 if(v)return aliases.find(a=>normalize(a.name)===normalize(v.club))?.id||v.club_id
 return ''
}
export function followId(f:Pick<Follow,'kind'|'name'|'sport'|'team'>){
 if(f.kind==='club')return 'club:'+normalize(f.name)
 return [f.kind,normalize(f.sport),normalize(f.name),f.kind==='deportista'?normalize(f.team||''):''].join(':')
}
export function fromEntity(e:SearchEntity):Follow{
 const base={kind:e.kind,name:e.name,sport:e.sport,sports:e.sports,aliases:e.aliases,team:e.team}
 return {...base,id:followId(base),href:entityHref(e)}
}
export function fromProfile(kind:Follow['kind'],name:string,sport:string,team?:string):Follow{
 const slug=sportSlug(sport),base={kind,name,sport,team}
 return {...base,id:followId(base),href:entityHref({...base,slug,contexts:[],years:[],count:0})}
}
const participants=(e:SearchEvent)=>[e[3],e[4]].flatMap(n=>n.split(' / ')).filter(Boolean)
const raceFor=(e:SearchEvent)=>e[0]==='motor'&&(e[1]==='Fórmula 1'||e[1].startsWith('F1 · GP '))?f1.find(r=>r.date===e[2]&&(e[1].startsWith('F1 · GP ')||normalize(r.name)===normalize(e[3]))):undefined
const nameEquals=(a:string,b:string)=>normalize(a)===normalize(b)
export function followsEvent(f:Follow,e:SearchEvent){
 const sp=sportNames[e[0]]||e[0],names=participants(e)
 if(f.kind==='competencia')return f.sport===sp&&(nameEquals(e[1],f.name)||nameEquals(parentCompetition(sp,e[1]),f.name))
 if(f.kind==='deportista'){
  if(sp!==f.sport)return false
  const race=raceFor(e)
  if(race&&race.classification.some(p=>nameEquals(p.driver,f.name)))return true
  return names.some(n=>[f.name,...(f.aliases||[])].some(v=>nameEquals(n,v)))
 }
 if(f.kind==='club'){
  if(e[8]!=='clubes')return false
  const sports=f.sports||[],identities=new Set([...sports,f.sport].filter(Boolean).flatMap(s=>[f.name,...(f.aliases||[])].map(n=>clubIdentity(s,n))).filter(Boolean))
  if(identities.size&&names.some(n=>identities.has(clubIdentity(sp,n))))return true
  return sports.includes(sp)&&names.some(n=>[f.name,...(f.aliases||[])].some(v=>nameEquals(n,v)))
 }
 if(f.sport!==sp)return false
 const id=clubIdentity(sp,f.name)
 return names.some(n=>[f.name,...(f.aliases||[])].some(v=>nameEquals(n,v))||Boolean(id&&id===clubIdentity(sp,n)))
}
export function isArgentinaWorld(e:SearchEvent){
 const sp=sportNames[e[0]]||e[0]
 if(raceFor(e)?.classification.some(p=>nameEquals(p.driver,'Franco Colapinto')))return true
 return e[8]==='mundo'&&nationals.some(p=>p.sport===sp&&participants(e).some(n=>nameEquals(n,p.name)))
}
export const argentinaToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
export function shiftDate(date:string,n:number){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
export const eventId=(e:SearchEvent)=>[e[0],e[1],e[2],normalize(e[3]),normalize(e[4])].join('|')
let index:Promise<SearchEvent[]>|undefined
export function getEventIndex(){return index??=(fetch('/busqueda/eventos.json').then(r=>{if(!r.ok)throw Error('Archivo');return r.json() as Promise<SearchEvent[]>}).catch(e=>{index=undefined;throw e}))}
