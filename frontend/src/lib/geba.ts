import aliases from './club-aliases.json'
import rosterAliases from './roster-club-aliases.json'
export function normalizeName(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}
export function isGeba(sport: string, team: string) {
  const s=normalizeName(sport), n=normalizeName(team);
  return ['rugby','hockey','voley','volleyball','field hockey'].includes(s)
    && ((s==='hockey'||s==='field hockey')&&/^g y esgrima(?: [a-e])?$/.test(n) || /^(geba|(?:club de )?gimnasia y esgrima(?: de)? buenos aires(?: geba)?|gimnasia (?:y )?esgrima|geba rugby plantel superior)(?: [a-e])?$/.test(n));
}

export function displayTeam(sport:string,team:string) {
  if(!isGeba(sport,team)) {const match=aliases.find(a=>a.sport===sport&&[a.name,...a.aliases].some(n=>normalizeName(n)===normalizeName(team)));return match?.name||team}
  const suffix=normalizeName(team).match(/ ([a-e])$/)
  return 'GEBA'+(suffix?' '+suffix[1].toUpperCase():'')
}


/** Resolve known roster aliases without conflating teams with different genders or categories. */
export function rosterTeam(sport:string,team:string) {
  if(isGeba(sport,team)) return displayTeam(sport,team)
  const n=normalizeName(team)
  const alias=rosterAliases.find(a=>normalizeName(a.sport)===normalizeName(sport)&&[a.name,...a.aliases].some(x=>normalizeName(x)===n))
  return alias?.name||displayTeam(sport,team)
}
export function sameRosterTeam(sport:string,a:string,b:string) {
  return normalizeName(rosterTeam(sport,a))===normalizeName(rosterTeam(sport,b))
}

export function rosterAliasNames(sport:string,team:string) {
  const resolved=normalizeName(rosterTeam(sport,team))
  return [...rosterAliases,...aliases].filter(a=>normalizeName(a.sport)===normalizeName(sport)&&normalizeName(rosterTeam(sport,a.name))===resolved).flatMap(a=>[a.name,...a.aliases])
}
