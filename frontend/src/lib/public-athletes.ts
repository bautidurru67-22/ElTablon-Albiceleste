import directory from './public-athletes-directory.json'
export const PUBLIC_ATHLETE_API='https://xxezhcermghldofqpnsx.supabase.co'
export const PUBLIC_ATHLETE_KEY='sb_publishable_FevAedGHrxMGs4iVZ-j-0g_Yt0RFh_R'
const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
export const isGeba=(v:string)=>/^(geba|gimnasia y esgrima(?: de)? buenos aires|gimnasia y esgrima|geba rugby plantel superior)$/.test(norm(v))
export function canonicalAthlete(name:string,sport:string,team='',id=''){
 if(id){const row=directory.find(r=>r.athlete_id===id&&(!sport||norm(r.sport)===norm(sport)));if(row)return row}
 const found=directory.filter(r=>norm(r.sport)===norm(sport)&&[r.name,...r.aliases].some(n=>norm(n)===norm(name))&&(r.team==='GEBA'?(isGeba(team)||(!team&&r.name!=='Felipe Ortiz')):!team))
 return found.length===1?found[0]:undefined
}
export function profileUrl(name:string,sport:string,team='',tab='resumen'){
 const row=canonicalAthlete(name,sport,team)
 return '/deportista?'+new URLSearchParams({nombre:row?.name||name,deporte:row?.sport||sport,...((row?.team||team)?{equipo:row?.team||team}:{}),...(row?{id:row.athlete_id}:{}),pestana:tab}).toString()
}
export type PublicMatch={id:number;date:string;home:string;away:string;score:string;season:number;round:number;competition:string;source:string;notes?:string|null;appearance:string;points?:number|null;tries?:number|null;tries_min?:number|null;conversions?:number|null;penalties?:number|null;drops?:number|null;role?:string|null;points_status?:string}
export type PublicProfile={athlete_id:string;sport:string;name:string;team:string|null;profile:{aliases?:string[];birth_date?:string|null;nationality?:string|null;position?:string|null;jersey_2022?:number;portrait_reference?:string|null;photographer?:string;stats_2026?:Record<string,number>|null;stats_2025?:Record<string,number>|null;matches?:PublicMatch[];historical?:{season:number;detail?:string;round?:number;stage?:string;opponent?:string;tries?:number;source:string}[];national_2021?:{competition:string;total_points:number;finish:string;matches:{date:string;opponent:string;result:string;points:number;source:string}[]};evidence?:{kind:string;source:string}[];identity_note?:string}}
export async function fetchPublicAthlete(id:string,sport:string):Promise<PublicProfile>{
 const qs=new URLSearchParams({athlete_id:'eq.'+id,sport:'eq.'+sport,select:'athlete_id,sport,name,team,profile',limit:'1'})
 try{const r=await fetch(PUBLIC_ATHLETE_API+'/rest/v1/ida_public_athlete_profiles?'+qs,{headers:{apikey:PUBLIC_ATHLETE_KEY},signal:AbortSignal.timeout(4500)});if(r.ok){const rows=await r.json();if(Array.isArray(rows)&&rows.length===1)return rows[0]}}
 catch{}
 const fallback=await fetch('/archivo/perfiles-publicos.json');if(!fallback.ok)throw Error('Perfil no disponible');const rows=await fallback.json() as PublicProfile[];const row=rows.find(r=>r.athlete_id===id&&r.sport===sport);if(!row)throw Error('Perfil no disponible');return row
}
