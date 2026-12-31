import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
const dir=new URL('../public/archivo/',import.meta.url)
const read=name=>JSON.parse(readFileSync(new URL(name,dir),'utf8'))
const norm=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const score=s=>s.match(/^(\d+)\s*[-–—]\s*(\d+)$/)?.slice(1).map(Number)
const shardFor=k=>{let h=5381;for(let i=0;i<k.length;i++)h=(Math.imul(h,33)+k.charCodeAt(i))>>>0;return h%16}
const events=new Map()
for(const file of readdirSync(dir).filter(f=>/^basquet-(?:\d+|2025-26-2026)\.json$/.test(f)))for(const [comp,date,h,a,status,result] of read(file)){
 const k=['Básquet',comp,date,norm(h),norm(a)].join('|')
 const rows=events.get(k)||[];rows.push({status,result});events.set(k,rows)
}
const old=read('recuperacion-basquet-2026.json'),seen=new Set()
let official=0,partial=0,boxes=0,lineups=0,quarters=0,fullNames=0,verifiedShots=0,admin=0
for(const prefix of ['recuperacion-basquet-2026-','recuperacion-basquet-ampliacion-2026-'])for(let shard=0;shard<16;shard++){
 const file=prefix+String(shard).padStart(2,'0')+'.json'
 for(const [key,card] of Object.entries(read(file))){
  assert.equal(shardFor(key),shard,key);assert(!seen.has(key),key);seen.add(key)
  const matches=events.get(key)||[]
  assert.equal(matches.length,1,key);assert.equal(matches[0].status,'Finalizado',key);assert.deepEqual(score(matches[0].result),score(card.score),key)
  const a=card.a;assert(a.evidenceSources?.length,key);assert(a.evidenceSources.every(s=>/^https:\/\//.test(s)),key)
  if(['official_adc_boxscore','official_cab_boxscore'].includes(a.source_type)){official++;assert(a.boxscore?.home?.length&&a.boxscore?.away?.length,key);assert.equal(a.lineups?.length,2,key)}
  if(a.source_type==='specialist_partial')partial++
  if(a.source_type==='official_administrative_result'){admin++;assert.equal(a.administrativeResolution.played,false,key);assert(!a.boxscore,key)}
  if(a.boxscore?.home?.length&&a.boxscore?.away?.length)boxes++
  if(a.lineups?.length===2)lineups++
  if(a.quarters?.length){quarters++;const totals=[0,0];for(const q of a.quarters){assert(q.length>=3,key);totals[0]+=Number(q[1]);totals[1]+=Number(q[2])}assert.deepEqual(totals,score(card.score),key)}
  if(a.source_type)for(const [i,side] of ['home','away'].entries()){
   const p=a.boxscore?.[side];if(!p?.length||(a.validated_sides&&!a.validated_sides.includes(side)))continue
   assert(p.every(x=>x.name?.trim()&&Number.isInteger(x.points)),key)
   assert.equal(new Set(p.map(x=>a.source_type==='journalistic_synthesis'?norm(x.name):x.number)).size,p.length,key)
   assert.equal(p.filter(x=>x.starter).length,5,key)
   assert.equal(p.reduce((s,x)=>s+x.points,0),score(card.score)[i],key)
   fullNames+=p.filter(x=>x.source_player_id!=null).length
   for(const x of p){const shots=[x.two_pointers,x.three_pointers,x.free_throws].map(s=>typeof s==='string'?s.match(/^(\d+)\s*\/\s*(\d+)$/)?.slice(1).map(Number):null);if(shots.every(Boolean)){assert(shots.every(([m,a])=>m<=a),key);assert.equal(shots[0][0]*2+shots[1][0]*3+shots[2][0],x.points,key);verifiedShots++}}
  }
  for(const l of a.lineups||[]){if(a.source_type){assert.equal(l.starters?.length,5,key);assert.equal(new Set([...(l.starters||[]),...(l.substitutes||[])].map(x=>a.source_type==='journalistic_synthesis'?norm(x.name):x.number)).size,(l.starters||[]).length+(l.substitutes||[]).length,key)}}
 }
}
assert(Object.keys(old).every(k=>seen.has(k)),'Previously published recovery was lost')
assert(seen.size>=Object.keys(old).length)
console.log({cards:seen.size,official,partial,boxes,lineups,quarters,fullNames,verifiedShots,admin})
