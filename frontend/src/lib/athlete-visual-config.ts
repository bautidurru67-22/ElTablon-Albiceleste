// Sólo parámetros permitidos: nunca se ejecuta CSS, HTML ni JavaScript remoto.
export const DEFAULT_ATHLETE_VISUAL_CONFIG = {
 theme:'celeste' as 'celeste'|'azul'|'grafito',
 density:'compact' as 'compact'|'comfortable',
 desktop_layout:'grid' as 'grid'|'list',
 sort_order:'oldest' as 'oldest'|'newest',
 default_filter:'confirmed' as 'confirmed'|'all',
 crest_size:26,score_size:21,card_radius:11,
 show_crests:true,show_competition:true,show_outcome:true
}
export type AthleteVisualConfig=typeof DEFAULT_ATHLETE_VISUAL_CONFIG
const bounded=(v:unknown,min:number,max:number,fallback:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max?v:fallback
const flag=(v:unknown,fallback:boolean)=>typeof v==='boolean'?v:fallback
export function normalizeAthleteVisualConfig(value:unknown):AthleteVisualConfig {
 const v=value&&typeof value==='object'?value as Record<string,unknown>:{}, d=DEFAULT_ATHLETE_VISUAL_CONFIG
 return {
  theme:v.theme==='celeste'||v.theme==='azul'||v.theme==='grafito'?v.theme:d.theme,
  density:v.density==='compact'||v.density==='comfortable'?v.density:d.density,
  desktop_layout:v.desktop_layout==='grid'||v.desktop_layout==='list'?v.desktop_layout:d.desktop_layout,
  sort_order:v.sort_order==='oldest'||v.sort_order==='newest'?v.sort_order:d.sort_order,
  default_filter:v.default_filter==='confirmed'||v.default_filter==='all'?v.default_filter:d.default_filter,
  crest_size:bounded(v.crest_size,20,36,d.crest_size),
  score_size:bounded(v.score_size,18,30,d.score_size),
  card_radius:bounded(v.card_radius,4,20,d.card_radius),
  show_crests:flag(v.show_crests,d.show_crests),
  show_competition:flag(v.show_competition,d.show_competition),
  show_outcome:flag(v.show_outcome,d.show_outcome)
 }
}
export const athleteVisualTokens=(config:AthleteVisualConfig)=>({
 '--athlete-accent':{celeste:'#356f9a',azul:'#204e86',grafito:'#3e5263'}[config.theme],
 '--athlete-card-radius':config.card_radius+'px',
 '--athlete-score-size':config.score_size+'px'
})
