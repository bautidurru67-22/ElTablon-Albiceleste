import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const data=path.join(root,'data','pnr-2026-recovered')
const pub=path.join(root,'public','archivo')
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const key=(c,d,h,a)=>['Básquet',c,d,normalize(h),normalize(a)].join('|')
const shard=k=>{let h=5381;for(let i=0;i<k.length;i++)h=(Math.imul(h,33)+k.charCodeAt(i))>>>0;return h%16}
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const catalog=read(path.join(root,'src','lib','archive-catalog.json')).find(r=>r.name==='Básquet')
const archive=new Map(catalog.files.flatMap(f=>read(path.join(pub,f))).map(r=>[key(...r.slice(0,4)),r]))
const shards=Array.from({length:16},()=>({}))
const ids=new Set(), accepted=[]
for(const name of fs.readdirSync(data).filter(f=>/^batch-\d+\.json$/.test(f)).sort()){
 for(const r of read(path.join(data,name)).accepted){
  const m=r.match,c=r.card,k=key(m.c,m.d,m.h,m.a),score=m.s.match(/\d+/g).map(Number)
  assert(!ids.has(r.id)&&!shards[shard(k)][k],'duplicate recovered game')
  const existing=archive.get(k)
  assert(existing&&existing[4]==='Finalizado'&&JSON.stringify(existing[5].match(/\d+/g).map(Number))===JSON.stringify(score),'archive identity mismatch '+k)
  for(const [idx,side] of ['home','away'].entries()){
   const pp=c.boxscore[side]
   assert(pp.length>=5&&pp.filter(p=>p.starter).length===5&&pp.reduce((a,p)=>a+p.points,0)===score[idx],'invalid lineup or score '+k)
   assert.equal(new Set(pp.map(p=>p.number)).size,pp.length)
   assert.equal(c.quarters.reduce((a,q)=>a+q[idx+1],0),score[idx])
   for(const p of pp){const shots=['two_pointers','three_pointers','free_throws'].map(f=>p[f]?.split('/').map(Number));if(shots.every(Boolean)){assert(shots.every(([m,a])=>m<=a));assert.equal(shots[0][0]*2+shots[1][0]*3+shots[2][0],p.points)}}
  }
  assert(new URL(r.source).hostname==='pickandroll.com.ar')
  shards[shard(k)][k]={a:{...c,lineup_url:r.source},m:{u:r.source}}
  ids.add(r.id);accepted.push({id:r.id,competition:m.c,key:k})
 }
}
assert(accepted.length>=530,'historical evidence incomplete')
for(const [i,s] of shards.entries())fs.writeFileSync(path.join(pub,'pnr-historical-'+String(i).padStart(2,'0')+'.json'),JSON.stringify(s)+'\n')
console.log('Historical basketball evidence:',accepted.length, 'games in 16 shards')

// Reuse the same shard function for official basketball evidence. Keep the source intact;
// a single event no longer needs the multi-megabyte full archive on mobile.
const official=read(path.join(pub,'rd-evidence-basquet.json'))
const officialShards=Array.from({length:16},()=>({}))
for(const [key,value] of Object.entries(official))officialShards[shard(key)][key]=value
assert.equal(officialShards.reduce((total,part)=>total+Object.keys(part).length,0),Object.keys(official).length)
for(const [i,part] of officialShards.entries())fs.writeFileSync(path.join(pub,'rd-evidence-basquet-'+String(i).padStart(2,'0')+'.json'),JSON.stringify(part)+'\n')
console.log('Official basketball evidence:',Object.keys(official).length,'games in 16 shards')
