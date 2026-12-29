import {normalize} from './search-engine'
import {parentCompetition} from './competition-order'
export type Standings={c:string;f?:string;cols:string[];rows:(string|number)[][];u?:string;asOf?:string;ranking?:boolean;coverage?:string;official?:string;rowSources?:Record<string,string>}
export function tableSeason(t:Standings){const m=(t.c+' '+(t.asOf||'')+' '+(t.f||'')+' '+(t.u||'')).match(/\b(20\d{2})(?:[-/](20\d{2}|\d{2}))?\b/);return m?Array.from(new Set([m[1],...(m[2]?[m[2].length===2&&Number(m[2])===Number(m[1].slice(2))+1?'20'+m[2]:m[2].length===4?m[2]:m[1]]:[])])):[]}
const isRank=(v:string)=>/^(#|pos|posicion|puesto|ranking)$/.test(normalize(v))||v==='#'
export const isTeam=(v:string)=>/^(equipo|club|seleccion|team)s?$/.test(normalize(v))
export const isAthlete=(v:string)=>/^(deportista|jugador|piloto)$/.test(normalize(v))
export const isPoints=(v:string)=>/^(pts|puntos|points|total)$/.test(normalize(v))
export const isNumeric=(v:string|number)=>typeof v==='number'||/^[+-]?\d+(?:[.,]\d+)?\s*%?$/.test(String(v).trim())
export const tableIdentity=(t:Standings)=>{const id=[t.c,t.f,t.asOf,t.u,t.cols.join('|')].join('|');let h=5381;for(let i=0;i<id.length;i++)h=(Math.imul(h,33)+id.charCodeAt(i))>>>0;return h.toString(36)}
export const tableLayout=(t:Standings)=>{const rank=isRank(t.cols[0]||'')?0:-1,entity=t.cols.findIndex(c=>isTeam(c)||isAthlete(c));return {rank,entity,points:t.cols.findIndex(isPoints),numeric:t.cols.map((_,i)=>{const vals=t.rows.map(r=>r[i]).filter(v=>v!==''&&v!=='—'&&v!=null);return vals.length>0&&vals.every(isNumeric)})}}
export function tableHref(sport:string,slug:string,t:Standings,team?:string,year?:string){
 return '/archivo?'+new URLSearchParams({deporte:slug,competencia:parentCompetition(sport,t.c),vista:t.ranking?'rankings':'posiciones',temporada:(year&&tableSeason(t).includes(year)?year:tableSeason(t)[0])||'historico',tabla:tableIdentity(t),...(team?{destacar:team}:{})})
}
export const validReturn=(s:string)=>s.startsWith('/archivo?')&&!/[\r\n]/.test(s)
