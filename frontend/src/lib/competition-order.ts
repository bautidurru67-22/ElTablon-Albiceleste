import catalog from './archive-catalog.json'
import {normalizeName as norm} from './geba'
export const parentCompetition=(sport:string,c:string)=>sport==='Fútbol'?(/^Liga Profesional/.test(c)?'Liga Profesional':/^Primera Nacional/.test(c)?'Primera Nacional':/^Primera B(?: |$)/.test(c)?'Primera B Metropolitana':/^Primera C(?: |$)/.test(c)?'Primera C':/^Reserva(?: ·|$)/.test(c)?'Reserva':c):sport==='Vóley'&&c.startsWith('Copa ACLAV')?'Copa ACLAV':sport==='Motor'&&c.startsWith('F1 · GP ')?'Fórmula 1':c
const orders:Record<string,string[]>={
 'Fútbol':['Mundial FIFA','Eliminatorias','Copa América','Selección mayor','Mundial Sub-20','Mundial Sub-17','JJOO','Selección femenina','Selección Argentina Femenina','Liga Profesional','Copa Argentina','Copa Libertadores','Copa Sudamericana','Recopa','Primera Nacional','Primera B','Federal A','Primera C','Promocional','Regional Federal','Fútbol femenino','Reserva femenina','Reserva','Fútbol juvenil · 4ta','Fútbol juvenil · 5ta','Fútbol juvenil · 6ta','Fútbol juvenil · 7ma','Fútbol juvenil · 8va','Fútbol juvenil · 9na','Fútbol juvenil','Fútbol senior','Archivo histórico'],
 'Básquet':['Selección Argentina','Liga Nacional','Liga Argentina','Liga Federal','Liga Femenina','Liga de Desarrollo','Básquet masculino'],
 'Rugby':['URBA Top 14','URBA Primera A','URBA Primera B','URBA Primera C','URBA Segunda','URBA Tercera','URBA Desarrollo'],
 'Hockey':['Las Leonas','Los Leones','Metropolitano Damas A','Metropolitano Damas B','Metropolitano Caballeros A','Metropolitano Caballeros B','Metropolitano','Hockey femenino A','Hockey femenino B','Hockey masculino'],
 'Vóley':['Superliga ACLAV','Liga Argentina Femenina','Copa ACLAV','Supercopa ACLAV','Vóley femenino · Superiores Quinta','Vóley femenino · Superiores Sexta','Vóley femenino · Sub 21','Vóley femenino · Sub 16'],
 'Tenis':['Grand Slam','ATP','WTA','Challenger','ITF','Orange Bowl','AAT Interclubes','Interclubes'],
 'Polo':['Palermo','Hurlingham','Tortugas','Abierto Argentino Femenino','Clasificatorio Triple Corona','Copa','Liga'],
 'Motor':['Fórmula 1','Turismo Carretera','TC2000','Top Race','Fórmula Nacional','Fiat Competizione'],
 'Pádel':['FIP','Premier Padel'], 'Golf':['Campeonato Argentino','Gran Premio','Interclubes','Emiliano Grillo','RAGA'],
}
export function priority(sp:string,c:string){const k=catalog.find(s=>s.name===sp)?.competitions.find(v=>v.name===c)?.kind;return k==='selecciones'?0:k==='mundo'?2:1}
export function rank(sport:string,c:string){const n=norm(c),order=orders[sport]||[];let i=order.findIndex(k=>n.startsWith(norm(k)));if(sport==='Handball')i=/liga de honor/.test(n)?0:/primera division|1 division/.test(n)?1:/segunda division|2 division/.test(n)?2:/tercera division|3 division/.test(n)?3:10;if(sport==='Futsal')i=/villa del parque/.test(n)?90:/\b[3-8](ra|ta|ma|va)\b/.test(n)?60:/primera a/.test(n)?0:/primera b/.test(n)?1:/primera c/.test(n)?2:/primera d/.test(n)?3:/copa argentina/.test(n)?10:20;return (catalog.findIndex(s=>s.name===sport)+1)*1000+(i<0?100:i)}
export function displayPriority(sp:string,c:string){const p=priority(sp,c);return ['Tenis','Boxeo','Motor'].includes(sp)?(p===2?0:p===0?1:2):p}
export function compareCompetitions(sport:string,a:string,b:string){return displayPriority(sport,a)-displayPriority(sport,b)||rank(sport,a)-rank(sport,b)||a.localeCompare(b,'es')}
export function edition(c:string,f=''){if(c.startsWith('Liga Profesional'))return /anual|acumulada/i.test(f)?(/anual/i.test(f)?'Tabla anual':c.includes('Apertura')?'Apertura':'Clausura'):c.includes('Apertura')?'Apertura':'Clausura';return c}
export function stageRank(s:string){const m=s.match(/^(?:Grupo|Zona) ([A-L])$/i);if(m)return m[1].charCodeAt(0);return /fase clasificatoria/i.test(s)?0:/Apertura/.test(s)?1:/Clausura/.test(s)?2:/Tabla anual/.test(s)?3:/dieciseisavos/i.test(s)?100:/octavos/i.test(s)?101:/cuartos/i.test(s)?102:/semifinal/i.test(s)?103:/tercer/i.test(s)?104:/final/i.test(s)?105:200}

