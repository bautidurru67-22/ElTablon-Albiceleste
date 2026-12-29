import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {competitionVisual,visualLabel} from '../src/lib/competition-visual.ts'
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'))
const marks=json('../src/lib/competition-marks.json')
const index=json('../src/lib/visual-index.json')
const catalog=json('../src/lib/archive-catalog.json')
const norm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const v=(s,n)=>competitionVisual(norm(s),norm(n),marks,index)
assert.equal(v('Fútbol','Mundial Sub-17').file,'fifa-u17-qatar-2026.png')
assert.equal(v('Fútbol','Mundial FIFA 2026').file,'fifa-world-cup-2026.png')
assert.equal(v('Futsal','Selección femenina · Mundial de Futsal 2025').file,'fifa-futsal-femenino-2025.webp')
assert.equal(v('Futsal','Selección masculina · Copa América Futsal 2026').file,'copa-america-futsal-2026.webp')
assert.equal(v('Tenis','ATP Challenger Río').file,'atp-challenger-tour.png')
assert.equal(v('Tenis','ATP 500 · Munich Open').scope,'circuito')
assert.equal(v('Pádel','Premier Padel · Buenos Aires P1 2027').scope,'circuito')
assert.equal(v('Pádel','CUPRA FIP Finals · Masculino').file,'fip.svg')
assert.equal(v('Boxeo','Título latino FIB welter').file,'ibf.png')
assert.equal(v('Golf','Campeonato Argentino de Aficionados').scope,'entidad')
assert.equal(v('Motor','Moto3 · Mundial 2026').scope,'circuito')
assert.equal(v('Motor','Turismo Carretera · GP Coronación').kind,'sprite')
assert.equal(v('Motor','Turismo Carretera 2027').kind,'sprite')
assert.equal(v('Fútbol','Mundial Sub-20 2025').file,'fifa-u20-chile-2025.webp')
assert.equal(v('Fútbol','Copa América 2024').file,'copa-america-2024.webp')
assert.equal(v('Básquet','Básquet masculino · FeBAMBA · U21').scope,'organizador')
assert.equal(v('Fútbol','Reserva · Apertura').scope,'organizador')
assert.equal(v('Polo','Palermo').scope,'organizador')
assert.equal(v('Esports','Punto Gamers Cup · CS2').kind,'pending')
assert.equal(v('Boxeo','Future Champions · Ligero').kind,'pending')
assert.match(visualLabel(v('Pádel','Premier Padel Finals')),/^Circuito: /)
for(const m of marks){assert(existsSync(new URL('../public/visuals/competition/'+m.file,import.meta.url)),m.file+' missing');assert(m.source,m.file+' source missing')}
const totals={competencia:0,circuito:0,organizador:0,entidad:0,pendiente:0}
for(const s of catalog)for(const c of s.competitions){
 const resolved=v(s.name,c.name)
 if(resolved.kind==='pending')totals.pendiente++
 else {totals[resolved.scope]++; if(resolved.kind==='file')assert(existsSync(new URL('../public/visuals/competition/'+resolved.file,import.meta.url)),resolved.file+' missing')}
}
const crest=readFileSync(new URL('../src/components/Crest.tsx',import.meta.url),'utf8')
const flagCodes=JSON.parse(crest.match(/const localFlags=new Set\((\[[^\n]+\])\)/)[1])
for(const code of flagCodes)assert(existsSync(new URL('../public/visuals/flags/'+code+'.svg',import.meta.url)),code+' flag missing')
console.log('21 competition-visual assertions + referenced competition files and '+flagCodes.length+' flag files checked:',totals)
