import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
const data=src=>'data:text/javascript;base64,'+Buffer.from(src).toString('base64')
const identity=data(stripTypeScriptTypes(read('src/lib/geba.ts').replace("import aliases from './club-aliases.json'",'const aliases='+read('src/lib/club-aliases.json')).replace("import rosterAliases from './roster-club-aliases.json'",'const rosterAliases='+read('src/lib/roster-club-aliases.json'))))
const {rosterTeam,sameRosterTeam}=await import(identity)
const {mergeRosterRows}=await import(data(stripTypeScriptTypes(read('src/lib/rosters-v4.ts').replace("from '@/lib/geba'",'from '+JSON.stringify(identity)).replace("import catalog from '@/lib/archive-catalog.json'",'const catalog=[]'))))
const raw=['planteles-rugby-voley-v3.json','planteles-v4-rugby-1.json'].flatMap(f=>JSON.parse(read('public/archivo/'+f))).filter(r=>r.sport==='Rugby'&&r.branch==='URBA Primera A'&&r.season==='2026'&&sameRosterTeam('Rugby',r.team,'GEBA'))
assert.equal(raw.length,2)
const merged=mergeRosterRows(raw)
assert.equal(merged.length,1)
assert.equal(merged[0].team,'GEBA')
assert.equal(merged[0].players.length,8)
assert.deepEqual(new Set(merged[0].players.map(p=>p.name)),new Set(raw.flatMap(r=>r.players.map(p=>p.name))))
assert(merged[0].players.some(p=>p.name==='Javier Yaber'))
assert(sameRosterTeam('Rugby','Gimnasia Esgrima','GEBA'))
assert(sameRosterTeam('Rugby','Gimnasia y Esgrima de Buenos Aires (GEBA)','GEBA'))
assert(!sameRosterTeam('Fútbol','Gimnasia y Esgrima (La Plata)','GEBA'))
assert(!sameRosterTeam('Rugby','GEBA B','GEBA'))
assert(!sameRosterTeam('Básquet','Racing (CH)','Racing Club'))
assert(!sameRosterTeam('Básquet','Regatas (SN)','Regatas (C)'))
assert(sameRosterTeam('Básquet','Regatas (SN)','Regatas (San Nicolás, BA)'))
assert(sameRosterTeam('Handball','SEDALO','S.E.D.A.L.O.'))
const p={name:'Prueba de enlace',source:'https://example.org/a'}
const base={sport:'Rugby',team:'GEBA',branch:'URBA Primera A',season:'2026',players:[p]}
assert.deepEqual(mergeRosterRows([base,{...base,team:'Gimnasia Esgrima',players:[{...p,source:'https://example.org/b'}]}])[0].players[0].sources,['https://example.org/a','https://example.org/b'])
console.log('Identidades de planteles: GEBA 7 + 8 → 8 únicos; aliases, fuentes y categorías verificados.')
