export type EntityKind = 'club' | 'equipo' | 'seleccion' | 'competencia' | 'deportista'
export type SearchEntity = {kind:EntityKind; name:string; sport:string; slug:string; team?:string; group?:string; contexts:string[]; years:string[]; sports?:string[]; count:number; profile?:boolean; stats?:number; ranking?:boolean; aliases?:string[]}
export type SearchEvent = [string,string,string,string,string,string,string,string,string]
export const normalize = (v:string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
const stop = new Set(['de','del','la','el','los','las','y','en','vs','contra','partido','partidos','resultados','resultado','fixture','tabla','posiciones'])
const searchTerms=(v:string)=>normalize(v).replace(/\bf1\b/g,'formula 1').replace(/\blpf\b/g,'liga profesional')
export function queryTokens(q:string) {
  return searchTerms(q).replace(/\bfutbol sala\b/g,'futsal').replace(/\bbasket(?:ball)?\b|\bbasquetbol\b/g,'basquet').replace(/\bvoleibol\b|\bvolleyball\b/g,'voley').split(' ').filter(t=>t&&!stop.has(t))
}
function oneEdit(a:string,b:string) {
  if(a===b) return true
  if(Math.abs(a.length-b.length)>1) return false
  if(a.length===b.length) {
    const d:number[]=[]; for(let i=0;i<a.length;i++) if(a[i]!==b[i]) d.push(i)
    return d.length<=1||(d.length===2&&d[1]===d[0]+1&&a[d[0]]===b[d[1]]&&a[d[1]]===b[d[0]])
  }
  const short=a.length<b.length?a:b,long=a.length<b.length?b:a
  for(let i=0;i<long.length;i++) if(long.slice(0,i)+long.slice(i+1)===short) return true
  return false
}
const hasToken=(text:string,t:string)=>text.split(' ').some(w=>w===t||(!/^\d+$/.test(t)&&w.startsWith(t)))
const generic = new Set('futbol basquet hockey rugby voley handball tenis futsal playa padel polo golf boxeo esports motor femenino femenina femeninos femeninas masculino masculina masculinos masculinas juvenil juveniles reserva primera segunda tercera cuarta quinta sexta septima octava novena sub mayores senior seleccion selecciones equipo equipos club clubes adultos torneo competencia'.split(' '))
function scoreEntity(e:SearchEntity,tokens:string[]) {
  const name=normalize(e.name),identityName=normalize([e.name,...(e.aliases||[])].join(' ')),primary=normalize([identityName,e.team||'',e.sport,...(e.sports||[])].join(' ')),all=searchTerms([primary,...e.contexts,...e.years].join(' '))
  // A club cannot match solely because another club occurs in an archived context.
  if(['club','equipo','seleccion'].includes(e.kind)){
    const identity=tokens.filter(t=>!generic.has(t)&&!/^\d+$|^sub\d+$/.test(t))
    if(identity.length&&!identity.every(t=>hasToken(identityName,t)||(t.length>=4&&identityName.split(' ').some(w=>oneEdit(w,t)))))return -1
  }
  let score=0
  for(const token of tokens) {
    if(hasToken(name,token)) score+=12
    else if(hasToken(primary,token)) score+=7
    else if(hasToken(all,token)) score+=3
    else if(token.length>=4&&name.split(' ').some(w=>oneEdit(w,token))) score+=1
    else return -1
  }
  if(tokens.join(' ')===name) score+=28
  else if(name.startsWith(tokens.join(' '))) score+=12
  if(e.kind==='club') score+=3
  return score
}
export function searchEntities(data:SearchEntity[],q:string,sport:string,year:string) {
  const tokens=queryTokens(q)
  if(!tokens.length&&!sport&&!year) return []
  return data.filter(e=>(!sport||e.sport===sport||e.sports?.includes(sport))&&(!year||e.years.includes(year)))
    .map(e=>({e,score:scoreEntity(e,tokens)})).filter(r=>r.score>=0)
    .sort((a,b)=>b.score-a.score||b.e.count-a.e.count||a.e.name.localeCompare(b.e.name,'es')).map(r=>r.e)
}
function eventTeam(sport:string,name:string) {
  const n=normalize(name)
  if(['Rugby','Hockey','Vóley'].includes(sport)&&(/^(geba|gimnasia y esgrima(?: de)? buenos aires|gimnasia y esgrima)(?: [a-e])?$/.test(n)||(sport==='Hockey'&&/^g y esgrima(?: [a-e])?$/.test(n)))) return name+' GEBA'
  return name
}
export function searchEvents(data:SearchEvent[],q:string,sport:string,year:string,names:Record<string,string>,display?:(sport:string,team:string)=>string) {
  const tokens=queryTokens(q)
  if(!tokens.length&&!sport&&!year) return []
  const matched: {e:SearchEvent;score:number}[]=[]
  for(const e of data) {
    const [slug,c,d,a,b,,r]=e,s=names[slug]||slug
    if((sport&&s!==sport)||(year&&!d.startsWith(year+'-'))) continue
    const sides=normalize(eventTeam(s,a)+' '+eventTeam(s,b)+' '+(display?display(s,a)+' '+display(s,b):'')),all=searchTerms([sides,s,c,d,r].join(' '))
    if(!tokens.every(t=>hasToken(all,t))) continue
    matched.push({e,score:tokens.reduce((n,t)=>n+(hasToken(sides,t)?8:2),0)})
  }
  return matched.sort((a,b)=>b.score-a.score||b.e[2].localeCompare(a.e[2])).map(r=>r.e)
}
export function eventHref(e:SearchEvent,sportName:string) {
  const key=[sportName,e[1],e[2],normalize(e[3]),normalize(e[4])].join('|')
  return '/archivo?'+new URLSearchParams({deporte:e[0],competencia:e[1],fecha:e[2],temporada:e[2].slice(0,4)||'historico',vista:'agenda',evento:key}).toString()
}
export function entityHref(e:SearchEntity,year='') {
  if(e.kind==='deportista') return '/deportista?'+new URLSearchParams({nombre:e.name,deporte:e.sport,...(e.team?{equipo:e.team}:{})}).toString()
  if(e.kind==='club'&&e.sports?.length&&/^(geba|gimnasia y esgrima (de )?buenos aires|racing club|boca juniors)$/i.test(e.name))return '/equipo?'+new URLSearchParams({nombre:e.name,deporte:e.sports[0],temporada:year||'historico'}).toString()
  if(e.kind==='equipo'||e.kind==='seleccion')return '/equipo?'+new URLSearchParams({nombre:e.name,deporte:e.sport,temporada:year||'historico',equipoExacto:'1'}).toString()
  return '/archivo?'+new URLSearchParams({...(e.slug?{deporte:e.slug}:{}),...(e.kind==='competencia'?{competencia:e.name,...(e.group?{grupo:e.group}:{})}:{equipo:e.name,equipoExacto:'1'}),temporada:year||'historico',vista:e.kind==='competencia'&&e.count===0&&/^(ATP|WTA|ITF|FIP|FAB|WBA|WBC|WBO|IBF) · |^Boxeo · Clasificados|^Turismo Carretera · Clasificación|^Golf · Clasificación|^Moto3 · Mundial|^Korn Ferry Tour ·|^Tour Argentino ·/.test(e.name)?'rankings':'agenda'}).toString()
}
