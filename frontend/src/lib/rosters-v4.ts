
import {normalizeName,rosterTeam} from '@/lib/geba'
import catalog from '@/lib/archive-catalog.json'
import type {SearchEntity} from '@/lib/search-engine'

export type V4Player = {name:string;source:string;id:string;evidence:string;date?:string;shirt?:string;position?:string;height?:number;weight?:number}
export type V4Roster = {sport:string;team:string;branch:string;season:string;country:'AR';kind:string;players:V4Player[]}
const manifest:Record<string,string[]>={"basquet":["planteles-v4-basquet-1.json","planteles-v4-basquet-2.json","planteles-v4-basquet-3.json","planteles-v4-basquet-4.json","planteles-v4-basquet-5.json","planteles-v4-basquet-6.json"],"futsal":["planteles-v4-futsal-1.json"],"futbol":["planteles-v4-futbol-1.json","planteles-v4-futbol-2.json","planteles-v4-futbol-3.json","planteles-v4-futbol-4.json","planteles-v4-futbol-5.json","planteles-v4-futbol-6.json","planteles-v4-futbol-7.json","planteles-v4-futbol-8.json","planteles-v4-futbol-9.json"],"handball":["planteles-v4-handball-1.json"],"hockey":["planteles-v4-hockey-1.json"],"rugby":["planteles-v4-rugby-1.json","planteles-v4-rugby-2.json"],"voley":["planteles-v4-voley-1.json","planteles-v4-voley-2.json"]}
const cache=new Map<string,Promise<V4Roster[]>>()
function loadFile(file:string){
 if(!cache.has(file))cache.set(file,fetch('/archivo/'+file).then(r=>{if(!r.ok)throw Error('Planteles: '+file);return (r.json() as Promise<V4Roster[]>).then(rows=>rows.map(row=>({...row,players:row.players.filter(p=>Boolean(normalizeName(p.name||''))&&/^https?:\/\//i.test(p.source||''))})).filter(row=>row.players.length))}).catch(e=>{cache.delete(file);throw e}))
 return cache.get(file)!
}
export function v4SlugsForSport(sport:string){return catalog.filter(s=>s.name===sport).map(s=>s.slug)}
export async function loadV4Rosters(slugs?:string[]):Promise<V4Roster[]>{
 const files=Array.from(new Set((slugs||Object.keys(manifest)).flatMap(s=>manifest[s]||[])))
 return (await Promise.all(files.map(loadFile))).flat()
}
type BasicRoster={sport:string;team:string;branch:string;season?:string;players:{name:string;source?:string;sources?:string[]}[]}
export function mergeRosterRows<T extends BasicRoster>(rows:T[]):T[]{
 const map=new Map<string,T>()
 for(const row of rows){
  const team=rosterTeam(row.sport,row.team)
  const k=[row.sport,team,row.branch,row.season||''].map(normalizeName).join('|')
  const prev=map.get(k),players=new Map<string,T['players'][number]>()
  for(const p of prev?.players||[])if(normalizeName(p.name||''))players.set(normalizeName(p.name),p)
  for(const p of row.players||[]){
   const key=normalizeName(p.name||'');if(!key)continue;const old=players.get(key)
   const sources=Array.from(new Set([...(old?.sources||[]),old?.source,...(p.sources||[]),p.source].filter((s):s is string=>Boolean(s))))
   players.set(key,{...old,...p,sources} as T['players'][number])
  }
  map.set(k,{...prev,...row,team,players:Array.from(players.values())} as T)
 }
 return Array.from(map.values())
}
export function mergeV4Search(base:SearchEntity[],rows:V4Roster[]):SearchEntity[]{
 const map=new Map<string,SearchEntity>()
 const key=(x:SearchEntity)=>[x.kind,x.sport,x.name,rosterTeam(x.sport,x.team||''),x.group||''].map(normalizeName).join('|')
 for(const x of base)if(x.kind!=='deportista'||normalizeName(x.name||'')){const k=key(x),old=map.get(k);map.set(k,old?{...old,...x,contexts:Array.from(new Set([...old.contexts,...x.contexts])),years:Array.from(new Set([...old.years,...x.years])),profile:Boolean(old.profile||x.profile),count:Math.max(old.count,x.count),stats:Math.max(old.stats||0,x.stats||0)}:x)}
 for(const r of rows)for(const p of r.players){
  if(!normalizeName(p.name||''))continue
  const years=Array.from(new Set([r.season.slice(0,4),...(r.season.includes('/')?['20'+r.season.split('/')[1].slice(-2)]:[])]))
  const item:SearchEntity={kind:'deportista',name:p.name,sport:r.sport,slug:v4SlugsForSport(r.sport)[0]||'',team:rosterTeam(r.sport,r.team),contexts:[r.branch],years,count:1,profile:true}
  const k=key(item),prev=map.get(k)
  map.set(k,prev?{...prev,contexts:Array.from(new Set([...prev.contexts,...item.contexts])),years:Array.from(new Set([...prev.years,...item.years])),profile:true,count:Math.max(prev.count,1)}:item)
 }
 return Array.from(map.values())
}
