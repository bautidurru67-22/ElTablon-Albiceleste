import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
const dir=new URL('../public/archivo/',import.meta.url)
const read=name=>JSON.parse(readFileSync(new URL(name,dir),'utf8'))
const norm=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const score=s=>s.match(/^(\d+)\s*[-–—]\s*(\d+)$/)?.slice(1).map(Number)
const shardFor=k=>{let h=5381;for(let i=0;i<k.length;i++)h=(Math.imul(h,33)+k.charCodeAt(i))>>>0;return h%16}
const events=new Map()
for(const file of readdirSync(dir).filter(f=>/^rugby-\d+\.json$/.test(f)))for(const [comp,date,h,a,status,result] of read(file)){
 const key=['Rugby',comp,date,norm(h),norm(a)].join('|')
 const rows=events.get(key)||[];rows.push({status,result});events.set(key,rows)
}
const seen=new Set();let chron=0,lineups=0,actions=0,topChron=0,topLineups=0,topCards=0,playoffReserves=0
for(let shard=0;shard<16;shard++){
 const file='recuperacion-rugby-2026-'+String(shard).padStart(2,'0')+'.json'
 for(const [key,card] of Object.entries(read(file))){
  assert.equal(shardFor(key),shard,key);assert(!seen.has(key),key);seen.add(key)
  const matches=events.get(key)||[]
  assert.equal(matches.length,1,key);assert.equal(matches[0].status,'Finalizado',key);assert.deepEqual(score(matches[0].result),score(card.score),key)
  const a=card.a;const isTop=key.includes('|URBA Top 14|');if(isTop){topCards++;if(a.scorers?.length)topChron++;if(a.lineups?.length===2)topLineups++;if(/2026-(10-30|10-31|11-07)/.test(key)){for(const l of a.lineups||[]){assert.equal(l.substitutes?.length,8,key);playoffReserves+=l.substitutes.length}}}if(key==='Rugby|URBA Top 14|2026-07-18|cuba|hindu'){assert.equal(card.score,'18 – 26');assert.equal(a.scoreCorrection.previous,'16 – 26');assert.equal(a.scoreCorrection.corrected,'18 – 26')}assert(a.evidenceSources?.length,key);assert(a.evidenceSources.every(s=>/^https:\/\//.test(s)),key)
  if(a.lineups){lineups++;assert.deepEqual(a.lineups.map(l=>l.side).sort(),['away','home'],key);for(const l of a.lineups){assert.equal(l.starters.length,15,key);assert(l.starters.every(x=>x.name.trim()),key)}}
  if(a.scorers){chron++;let totals=[0,0];const counts=new Map();for(const e of a.scorers){
   actions++;assert(['home','away'].includes(e.side),key);const n=e.side==='home'?0:1
   const points={'try':5,'conversión':2,'penal':3,'drop':3,'try penal':7}[e.action];assert.equal(e.points,points,key)
   assert(e.name.trim(),key);if(e.action==='try penal')assert.equal(e.teamEvent,true,key)
   totals[n]+=e.points;if(e.score)assert.deepEqual(score(e.score),totals,key)
   const c=counts.get(e.action)||[0,0];c[n]++;counts.set(e.action,c)
  }assert.deepEqual(totals,score(card.score),key)
  for(const [action,label] of [['try','Tries'],['conversión','Conversiones'],['penal','Penales de gol'],['drop','Drops'],['try penal','Tries penales']]){
   const s=a.teamStats?.find(x=>x.label===label);assert(s,key);assert.deepEqual([Number(s.home),Number(s.away)],counts.get(action)||[0,0],key)
  }}
 }
}
assert(seen.size>=213);assert(chron>=213);assert.equal(topCards,185);assert.equal(topChron,185);assert.equal(topLineups,185);assert.equal(playoffReserves,48)
console.log('PASS Rugby: '+seen.size+' fichas, '+chron+' cronologías, '+lineups+' formaciones dobles, '+actions+' anotaciones')
