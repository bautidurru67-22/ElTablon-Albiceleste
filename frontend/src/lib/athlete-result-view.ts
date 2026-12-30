export function parseScore(score:string):[number,number]|null {
 const match=score.match(/^\s*(\d+)\s*[-–—:]\s*(\d+)\s*$/)
 return match?[Number(match[1]),Number(match[2])]:null
}
export function matchOutcome(score:[number,number]|null,home:boolean,away:boolean):'win'|'draw'|'loss'|null {
 if(!score||home===away)return null
 const diff=home?score[0]-score[1]:score[1]-score[0]
 return diff>0?'win':diff<0?'loss':'draw'
}
export function metric(value:number|null|undefined,singular:string,plural:string,minimum=false):string|null {
 return value==null?null:`${minimum?'≥ ':''}${value} ${value===1?singular:plural}`
}
export function seasonsOf(matches:{season:number}[]) {
 return [...new Set(matches.map(m=>m.season))].sort((a,b)=>b-a)
}
