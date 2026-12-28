import index from '@/lib/visual-index.json'
import {isGeba,normalizeName,displayTeam} from '@/lib/geba'
type Position=number[]
const scoped=index.scoped as Record<string,Position>
const global=index.global as Record<string,Position>
const flags=index.flags as Record<string,Position>
const competitions=index.competitions as Record<string,Position>
const aliases:Record<string,string>={futbol:'futbol',football:'futbol',soccer:'futbol',basquet:'basquet',basketball:'basquet',volleyball:'voley','field hockey':'hockey',handball:'handball',rugby:'rugby'}
export default function Crest({sport,name,selection=false,competition=false,competitionName='',size=24}:{sport:string;name:string;selection?:boolean;competition?:boolean;competitionName?:string;size?:number}){
 const sp=aliases[normalizeName(sport)]||normalizeName(sport),n=normalizeName(name)
 const style={display:'inline-block',width:size,height:size,flex:'0 0 '+size+'px',verticalAlign:'middle',marginInlineEnd:4}
 if(isGeba(sp,name)&&!competition)return <img alt="" title="Gimnasia y Esgrima Buenos Aires" src="/branding/geba-mobile.png" style={{...style,objectFit:'contain'}}/>
 // National flags are used only for selection events. Exact sport matches take precedence over global club names.
 const base=n.replace(/ (?:sub ?\d+|u ?\d+|masculino|femenino)$/,'')
 const juvenile=sp==='futbol'&&/^futbol juvenil (4ta|5ta|6ta|7ma|8va|9na) anual$/.test(normalizeName(competitionName))?(n==='estudiantes'?global['estudiantes lp']:n==='central cordoba'?global['central cordoba sde']:undefined):undefined
 const compKey=/^liga profesional/.test(n)?'liga profesional de futbol':n
 const pos=competition?competitions[compKey]:juvenile|| (selection?(flags[n]||flags[base]||scoped[sp+'::'+n]):scoped[sp+'::'+n]||(!/^(gimnasia y esgrima|alumni|san luis|ciudad|nacional)$/.test(n)||sp==='rugby'?global[n]:undefined))
 if(!pos)return null
 return <span role="img" aria-label={displayTeam(sport,name)} style={{...style,backgroundImage:'url(/visuals/crests-'+pos[0]+'.webp)',backgroundSize:size*8+'px '+size*8+'px',backgroundPosition:-pos[1]*size+'px '+(-pos[2]*size)+'px',backgroundRepeat:'no-repeat'}}/>
}
