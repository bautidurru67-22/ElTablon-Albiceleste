export type Gender='masculino'|'femenino'|'mixto'|'sin-identificar'
export type MatchStatus='all'|'played'|'upcoming'|'unknown'
export const genderLabels:Record<Gender,string>={masculino:'Masculino',femenino:'Femenino',mixto:'Mixto','sin-identificar':'Sin identificar'}
export const statusLabels:Record<MatchStatus,string>={all:'Todos',played:'Jugados',upcoming:'Próximos',unknown:'Otros estados'}
const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9+]+/g,' ').trim()
// Classify names and documented divisions only; never infer from an athlete or team name.
export function competitionFacets(sport:string,competition:string,detail=''){
 const sp=norm(sport),c=norm(competition),n=c+' '+norm(detail)
 const women=/\b(femenin[oa]s?|damas|aficionadas|jugadoras|tenistas mujeres|boxeadoras|wta|las leonas|las panteras)\b/.test(n)
 const men=/\b(masculin[oa]s?|caballeros|aficionados|atp|los leones|los pumas)\b/.test(n)
 let gender:Gender='sin-identificar'
 if(/\bmixt[oa]s?\b/.test(n))gender='mixto'
 else if(women&&!men)gender='femenino'
 else if(men&&!women)gender='masculino'
 else if(!women&&!men&&((sp==='futbol'&&/^(liga profesional|primera nacional|primera b|primera c|federal a|regional federal amateur|promocional amateur|copa argentina|copa libertadores|copa sudamericana|recopa sudamericana|reserva|futbol juvenil|futbol reserva|futbol senior|mundial fifa|mundial sub 17|mundial sub 20|eliminatorias conmebol|copa america 2024|seleccion mayor)\b/.test(c))||(sp==='basquet'&&/^(liga nacional|liga argentina|liga federal|liga de desarrollo)\b/.test(c))||(sp==='rugby'&&/^urba (top 14|primera [abc]|segunda division|tercera division|desarrollo)\b/.test(c))||(sp==='voley'&&/^(superliga aclav|copa aclav|supercopa aclav)\b/.test(c))||(sp==='tenis'&&/^challenger\b/.test(c))||(sp==='polo'&&/^(palermo|tortugas|hurlingham|clasificatorio triple corona)$/.test(c))))gender='masculino'
 const categories:string[]=[]
 const age=[...n.matchAll(/\b(?:sub|u) ?(\d{1,2})\b/g)].map(m=>'Sub-'+m[1])
 const grade=(sp==='futbol'&&/^futbol juvenil\b/.test(c)||sp==='futsal'&&/^futsal (femenino|masculino) [3-8]/.test(c))?n.match(/\b([3-9])(?:ra|ta|ma|va|na)\b/):null
 const gradeWord=sp==='futbol'?c.match(/^(cuarta|quinta|sexta|septima|octava|novena) division$/):null
 if(/\breserva\b/.test(n))categories.push('Reserva')
 else if(/\b(senior|master|leyendas|veteranos|veteranas)\b/.test(n))categories.push('Senior / Máster')
 else if(/\b(juvenil(?:es)?|junior(?:es)?|infantil(?:es)?)\b/.test(n)||grade||gradeWord||age.some(x=>Number(x.slice(4))<=23))categories.push('Juveniles')
 else if(/\b(adaptado|integrado|powerchair)\b/.test(n))categories.push('Adaptado')
 else if(/\bintermedia\b/.test(n))categories.push('Intermedia')
 else if(/\blibres\b/.test(n))categories.push('Libres')
 else if(/\bdesarrollo\b/.test(n))categories.push('Desarrollo')
 else if(/\b(profesional(?:es)?|atp|wta|challenger|grand slam|premier padel)\b/.test(n))categories.push('Profesional')
 else if(/\b(aficionados|aficionadas|amateur)\b/.test(n))categories.push('Amateur')
 else if(/\bmayores\b/.test(n)||/\bprimera(?: [abcd]| damas| caballeros| femenina| masculino| nacional| division|$)\b/.test(c)||(sp==='futbol'&&/^(liga profesional|federal a|copa argentina|copa libertadores|copa sudamericana|recopa sudamericana|mundial fifa|copa america|seleccion mayor|seleccion femenina|seleccion argentina femenina|eliminatorias)\b/.test(c))||(sp==='basquet'&&/^(liga nacional|liga argentina|liga federal|liga femenina)\b/.test(c))||(sp==='rugby'&&/^urba (top 14|segunda division|tercera division)\b/.test(c))||(sp==='voley'&&/^(superliga aclav|copa aclav|supercopa aclav|liga argentina femenina)\b/.test(c))||(sp==='polo'&&/^(palermo|tortugas|hurlingham|abierto argentino femenino|clasificatorio triple corona)$/.test(c)))categories.push('Primera / Mayores')
 categories.push(...age)
 if(grade)categories.push(({'3':'3ra','4':'4ta','5':'5ta','6':'6ta','7':'7ma','8':'8va','9':'9na'} as Record<string,string>)[grade[1]])
 if(gradeWord)categories.push(({cuarta:'4ta',quinta:'5ta',sexta:'6ta',septima:'7ma',octava:'8va',novena:'9na'} as Record<string,string>)[gradeWord[1]])
 for(const a of n.matchAll(/\+(\d{2})\b/g))categories.push('+'+a[1])
 if(/\bdobles\b/.test(n))categories.push('Dobles')
 if(/\b(singles|individuales)\b/.test(n))categories.push('Singles')
 if(!categories.length)categories.push('Sin identificar')
 return {gender,categories:[...new Set(categories)]}
}
export function matchesFacets(sp:string,c:string,d:string,g:string,cat:string){if(!g&&!cat)return true;const f=competitionFacets(sp,c,d);return (!g||g===f.gender)&&(!cat||f.categories.includes(cat))}
export const isLiveStatus=(status:string)=>/^(?:live|en vivo|in progress|playing|in play|en juego|en curso|halftime|entretiempo|descanso|ht|[1-4](?:st|nd|rd|th) (?:half|quarter))$/i.test(norm(status))
const isCancelledStatus=(status:string)=>/suspendid|cancelad|postergad|aplazad|abandonad|postponed|cancelled|canceled|abandoned/.test(norm(status))
export function eventStatus(date:string,status:string,result:string,today:string):Exclude<MatchStatus,'all'>{
 const s=norm(status)
 if(isCancelledStatus(status)||isLiveStatus(status))return 'unknown'
 if(/finalizad|finished|walkover|concluid|\bplayed\b|\bjugad[oa]\b|\b(?:final|completed|ended|ft)\b/.test(s)||Boolean(result.trim())&&!/programad|anunciad|pendiente|confirmar|upcoming|scheduled|sin actualizacion/.test(s))return 'played'
 if(date>=today&&/programad|anunciad|participantes a confirmar|upcoming|scheduled/.test(s))return 'upcoming'
 return 'unknown'
}
export function sortCategories(values:string[]){const order=['Primera / Mayores','Reserva','Juveniles','Senior / Máster','Intermedia','Libres','Desarrollo','Profesional','Amateur','Adaptado','Singles','Dobles'];const r=(v:string)=>v==='Sin identificar'?999:order.includes(v)?order.indexOf(v):order.length;return [...new Set(values)].sort((a,b)=>r(a)-r(b)||a.localeCompare(b,'es',{numeric:true}))}

/** Shared display: historical schedules must never look like upcoming games, and live scores never look final. */
export function eventPresentation(date:string,status:string,result:string,time:string,today:string){
 const s=status.trim(),score=result.trim(),hour=time.trim(),kind=eventStatus(date,s,score,today)
 if(isCancelledStatus(s))return {kind:'interrupted',label:s||'Interrumpido',value:score||'—'} as const
 if(isLiveStatus(s))return {kind:'live',label:'En vivo',value:score||'—'} as const
 if(kind==='played')return {kind:'played',label:/walkover/i.test(s)?s:/finalizad|finished|concluid|\b(?:final|completed|ended|ft)\b/i.test(s)?'Finalizado':s||'Resultado archivado',value:score||'Sin dato'} as const
 if(kind==='upcoming')return {kind:'upcoming',label:s||'Programado',value:hour||'A confirmar'} as const
 return {kind:'unknown',label:date&&date<today&&!score&&/programad|anunciad|confirmar|scheduled|upcoming/i.test(s)?'Sin resultado archivado':s||'Estado pendiente',value:score||'Sin dato'} as const
}
