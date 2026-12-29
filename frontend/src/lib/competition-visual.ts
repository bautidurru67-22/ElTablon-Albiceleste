// Competition marks distinguish event identity from its circuit, federation or source entity.
export type VisualScope='competencia'|'circuito'|'organizador'|'entidad'
type Mark={sport:string;regex:string;file:string;title:string;source:string;scope?:string;background?:string}
type VisualIndex={global:Record<string,number[]>;competitions:Record<string,number[]>}
export type CompetitionVisual={kind:'file';file:string;title:string;scope:VisualScope;background?:string;source?:string}|{kind:'sprite';pos:number[];title:string;scope:VisualScope}|{kind:'pending'}
const labels:Record<VisualScope,string>={competencia:'Competencia',circuito:'Circuito',organizador:'Organizador / federación',entidad:'Entidad de referencia'}
export const visualLabel=(visual:Exclude<CompetitionVisual,{kind:'pending'}>)=>labels[visual.scope]+': '+visual.title
export function competitionVisual(sp:string,n:string,marks:Mark[],index:VisualIndex):CompetitionVisual{
 const mark=marks.find(m=>m.sport===sp&&new RegExp(m.regex).test(n))
 if(mark)return {kind:'file',file:mark.file,title:mark.title,scope:(mark.scope||'competencia') as VisualScope,background:mark.background,source:mark.source}
 const rd=(file:string,title:string,scope:VisualScope='organizador'):CompetitionVisual=>({kind:'file',file:file+'.webp',title,scope})
 if(sp==='futsal'&&/^(futsal masculino|futsal femenino|primera a|villa del parque)/.test(n))return n.includes('villa del parque')?rd('futsala-buenos-aires','FUTSALA Buenos Aires'):rd('afa-futsal','AFA Futsal')
 if(sp==='futbol playa')return rd('afa-playa','AFA Fútbol Playa')
 if(sp==='futbol'&&n.includes('copa uc'))return rd('copa-uc','Copa UC','competencia')
 if(sp==='futbol'&&n.includes('mundial de clubes'))return rd('mundial-de-clubes','Mundial de Clubes juvenil','competencia')
 if(sp==='futbol'&&n.startsWith('futbol femenino'))return rd('campeonato-femenino','Campeonato Femenino AFA','circuito')
 if(sp==='futbol'&&n.startsWith('futbol senior'))return rd('lsfa','Liga Senior de Fútbol Argentino')
 if(sp==='handball'&&/^(femebal|handball femenino)/.test(n))return rd('femebal','FEMEBAL')
 if(sp==='voley'&&n.startsWith('voley femenino'))return rd('fmv','Federación Metropolitana de Voleibol')
 if(sp==='hockey'&&/^(metropolitano|hockey femenino|hockey masculino)(?: |$)/.test(n))return rd('hockey-buenos-aires','Asociación de Hockey de Buenos Aires')
 const compKey=/^liga profesional/.test(n)?'liga profesional de futbol':n==='liga femenina'?'liga femenina de basquet':/^turismo carretera (?:20\d{2}|clasificacion|gp)(?: |$)/.test(n)?'turismo carretera':n
 const pos=index.competitions[n]||index.competitions[compKey]
 if(pos)return {kind:'sprite',pos,title:compKey,scope:'competencia'}
 const federation=sp==='rugby'&&n.startsWith('urba')?'urba':sp==='rugby'&&/^(los pumas|los pumitas|argentina xv|ciudad del cabo 7s)/.test(n)?'uar':sp==='voley'&&n.includes('aclav')?'aclav':sp==='voley'&&/^(liga argentina femenina|seleccion argentina|las panteras)/.test(n)?'feva':sp==='hockey'&&/^(las leonas|los leones)/.test(n)?'confederacion argentina de hockey':sp==='polo'?'asociacion argentina de polo':sp==='basquet'&&/^(seleccion argentina|liga federal)/.test(n)?'cab':sp==='handball'&&n.startsWith('sur centro')?'confederacion argentina de handball':sp==='futbol'&&/^reserva(?:$| (?!femenina))/.test(n)?'liga profesional de futbol':sp==='futbol'&&/^(primera [bcd]|primera nacional|federal a|futbol juvenil|copa argentina|archivo historico|promocional amateur|regional federal amateur|reserva femenina|seleccion (?:argentina|mayor|femenina).*amistosos|seleccion argentina femenina)/.test(n)?'afa':''
 if(federation&&index.global[federation])return {kind:'sprite',pos:index.global[federation],title:federation,scope:'organizador'}
 return {kind:'pending'}
}
