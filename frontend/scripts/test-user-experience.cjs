const assert=require('node:assert/strict')
const fs=require('node:fs')
const ts=require('typescript')
// Exercise the same source modules as the client without a browser or network.
require.extensions['.ts']=(module,filename)=>module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true,resolveJsonModule:true}}).outputText,filename)
const {fromEntity,fromProfile,followsEvent,isArgentinaWorld,shiftDate,eventId}=require('../src/lib/following.ts')
const {extractHoyData}=require('../src/lib/hoy-live.ts')
const base={contexts:[],years:[],count:0,slug:''}
const racing=fromEntity({...base,kind:'club',name:'Racing Club',sport:'',sports:['Fútbol','Básquet','Futsal','Hockey'],aliases:['Racing (A)']})
const racingBasket=['basquet','Liga Argentina','2026-12-28','Racing (A)','Provincial','Programado','','21:00','clubes']
const chivilcoy=['basquet','Liga Nacional','2026-12-28','Racing (Chivilcoy)','Argentino (Junín)','Programado','','21:00','clubes']
assert(followsEvent(racing,racingBasket))
assert(!followsEvent(racing,chivilcoy))
assert(!followsEvent(fromProfile('equipo','Racing Club','Fútbol'),racingBasket))
const liga=fromProfile('competencia','Liga Profesional','Fútbol')
assert(followsEvent(liga,['futbol','Liga Profesional · Apertura','2026-03-01','A','B','Finalizado','1-0','','clubes']))
assert(!followsEvent(liga,['basquet','Liga Profesional','2026-03-01','A','B','Finalizado','1-0','','clubes']))
const colapinto=fromProfile('deportista','Franco Colapinto','Motor')
const races=require('../public/archivo/f1-carreras-2026.json')
assert.equal(races.length,23)
for(const r of races){
 const e=['motor','Fórmula 1',r.date,r.name,'','Finalizado','','','clubes']
 assert(followsEvent(colapinto,e),r.name)
 assert(isArgentinaWorld(e),r.name)
}
assert(!isArgentinaWorld(['tenis','ATP','2026-12-28','Jugador X','Jugador Y','Programado','','','mundo']))
assert.equal(shiftDate('2026-12-31',1),'2027-01-01')
assert.equal(shiftDate('2027-01-01',-1),'2026-12-31')
assert.equal(eventId(racingBasket),eventId([...racingBasket.slice(0,5),'Finalizado','88-77','21:00','clubes']))
assert.equal(extractHoyData({data:{date:'2026-12-28',matches:[{home_team:'Racing Club',away_team:'Boca Juniors',home_score:0,away_score:0,status:'live'}]}}).matches[0].home_score,0)
assert.equal(extractHoyData({}).matches.length,0)
console.log('PASS: club identity, sport scope, competition hierarchy, 23 F1 races, Argentine identity, day rollover, event identity, live payload')
const {partitionEvents,indexRow,headToHead,strictScore,numericPair,eventCalendarText}=require('../src/lib/event-experience.ts')
const prior=['futbol','Liga Profesional','2026-12-21','A','B','Finalizado','2-1','','clubes']
const target=['futbol','Liga Profesional','2027-01-02','B','A','Programado','','18:00','clubes']
const unrelated=[...prior];unrelated[1]='Reserva'
const suspended=[...prior];suspended[5]='Suspendido'
const groups=partitionEvents([prior,target,suspended],indexRow,'2026-12-29')
assert.deepEqual(groups.next,[target]);assert.deepEqual(groups.recent,[prior]);assert.deepEqual(groups.other,[suspended])
assert.deepEqual(headToHead([prior,prior,target,unrelated,suspended],target),[prior])
assert.equal(strictScore('1-1 (4-3 pen.)','Finalizado'),null)
assert.equal(strictScore('1-0','Suspendido'),null)
assert.equal(numericPair('60%','40%'),60)
assert.equal(numericPair('3','9'),25)
assert.equal(numericPair('4%','3'),null)
assert.equal(numericPair('0','0'),null)
assert(eventCalendarText(target,'').includes('DTSTART:20270102T210000Z'))
assert(eventCalendarText([...target.slice(0,7),'','clubes'],'').includes('DTSTART;VALUE=DATE:20270102'))
console.log('PASS: event chronology, scoped history, conservative scoreboard, numeric comparisons, calendar time conversion')
const {tableLayout,tableIdentity,tableHref,tableSeason,validReturn}=require('../src/lib/standings.ts')
const {lookup,matches}=require('../src/lib/club-identity.ts')
const fixtureTable={c:'Liga Argentina 2026/27',f:'Sur',cols:['Pos.','Equipo','PJ','PG','Pts','% vict.'],rows:[[1,'Racing Club',4,3,7,'75,0'],[2,'Provincial',4,1,5,'25,0']]}
assert.deepEqual(tableLayout(fixtureTable),{rank:0,entity:1,points:4,numeric:[true,false,true,true,true,true]})
assert.deepEqual(tableSeason(fixtureTable),['2026','2027'])
assert.notEqual(tableIdentity(fixtureTable),tableIdentity({...fixtureTable,f:'Norte'}))
assert(tableHref('Básquet','basquet',fixtureTable,'Racing Club','2027').includes('destacar=Racing+Club'))
assert(tableHref('Básquet','basquet',{...fixtureTable,c:'Liga Argentina'},'Racing Club','2027').includes('temporada=historico'))
assert(validReturn('/archivo?deporte=rugby'));assert(!validReturn('//example.com'))
assert.equal(lookup('Rugby','GEBA'),'geba');assert(matches('Rugby','GEBA','Hockey','GEBA A'))
assert(!matches('Fútbol','Racing Club','Básquet','Racing (Chivilcoy)'))
console.log('PASS: standings layout and stable return targets, year scopes, verified club identity')

const {eventStatus,eventPresentation}=require('../src/lib/competition-facets.ts')
const {compareEventChronology}=require('../src/lib/event-experience.ts')
assert.equal(eventStatus('2026-12-29','En vivo','0-0','2026-12-29'),'unknown')
assert.equal(eventStatus('2026-12-29','In progress','67-66','2026-12-29'),'unknown')
assert.equal(eventPresentation('2026-12-29','En vivo','0-0','','2026-12-29').kind,'live')
assert.equal(eventPresentation('2026-12-29','Programado','','21:00','2026-12-30').value,'Sin dato')
assert.equal(eventPresentation('2027-01-02','Programado','','21:00','2026-12-30').value,'21:00')
assert.equal(eventPresentation('2026-12-29','Finalizado','0-0','','2026-12-30').value,'0-0')
assert.equal(eventPresentation('2026-12-29','Suspendido','0-0','','2026-12-30').kind,'interrupted')
for(const asc of [true,false])assert(compareEventChronology({date:'2026-12-29',time:'20:00'},{date:'2026-12-29',time:''},asc)<0)
console.log('PASS: live score is not final, historical schedule is not upcoming, postponed match, unknown start times last')

const gebaOld=['rugby','URBA Primera A','2026-04-01','Gimnasia y Esgrima','San Cirano','Finalizado','10-9','','clubes']
const gebaNew=['rugby','URBA Primera A','2026-10-24','San Cirano','GEBA','Finalizado','7-27','','clubes']
assert.deepEqual(headToHead([gebaOld,gebaNew],gebaNew),[gebaOld])
console.log('PASS: head-to-head with verified GEBA alias')
