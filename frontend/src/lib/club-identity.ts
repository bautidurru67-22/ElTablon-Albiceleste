import aliases from './club-aliases.json'
import verified from './club-verified-links.json'
import {displayTeam,normalizeName,isGeba} from './geba'
const norm=normalizeName
// Identidades adicionales corroboradas por el mismo escudo del índice visual existente.
const crestAliases:Record<string,string>={'Futsal::boca juniors':'boca-juniors','Hockey::river plate b':'river-plate','Fútbol::estudiantes lp':'estudiantes-la-plata','Básquet::gimnasia lp':'gimnasia-la-plata','Fútbol::gimnasia lp':'gimnasia-la-plata','Hockey::velez b':'velez-sarsfield','Futsal::racing club':'racing-club','Básquet::comunicaciones':'comunicaciones','Hockey::comunicaciones b':'comunicaciones'}
export const lookup=(sport:string,name:string)=>{
 const n=norm(name)
 if(isGeba(sport,name)||/^(geba|gimnasia y esgrima (de )?buenos aires)( geba)?( [a-e])?$/.test(n))return 'geba'
 const a=aliases.find(a=>a.sport===sport&&[a.name,...a.aliases].some(v=>norm(v)===n))
 if(a)return a.id
 if(crestAliases[sport+'::'+n])return crestAliases[sport+'::'+n]
 const t=verified.teams.find(t=>t.sport===sport&&norm(t.team)===n)
 if(t)return aliases.find(a=>norm(a.name)===norm(t.club))?.id||t.club_id
 return ''
}
export const matches=(originSport:string,originName:string,sport:string,name:string)=>{
 const id=lookup(originSport,originName)
 if(id&&lookup(sport,name)===id)return true
 if(id==='geba'&&/^(geba|gimnasia y esgrima (de )?buenos aires)( geba)?( [a-e])?$/.test(norm(name)))return true
 if(id==='racing-club'&&verified.disciplines.some(d=>d.club_name==='Racing Club de Avellaneda'&&(d.sport===sport||d.sport==='Hockey sobre césped'&&sport==='Hockey'))&&/^racing club(?: de avellaneda| a| b| c)?(?: masculino| femenino)?$/.test(norm(name)))return true
 return originSport===sport&&norm(displayTeam(sport,name))===norm(displayTeam(originSport,originName))
}
