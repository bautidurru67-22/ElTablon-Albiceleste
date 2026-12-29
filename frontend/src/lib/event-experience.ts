import {eventStatus} from './competition-facets'
import {normalize,type SearchEvent} from './search-engine'
export const teamSports=new Set(['Fútbol','Fútbol playa','Futsal','Básquet','Rugby','Hockey','Vóley','Handball','Polo'])
export const strictScore=(result:string,status:string)=>{
 if(!/^(finalizado|finalizada|finished|concluido|concluida|jugado|jugada|completed|final)$/i.test(status.trim()))return null
 const m=result.trim().match(/^(\d{1,3})\s*[-–—:]\s*(\d{1,3})$/)
 return m?[Number(m[1]),Number(m[2])] as const:null
}
export function partitionEvents<T>(items:T[],row:(x:T)=>{date:string,status:string,result:string,time:string},today:string){
 const next:T[]=[],recent:T[]=[],other:T[]=[]
 for(const x of items){const r=row(x),s=eventStatus(r.date,r.status,r.result,today);if(/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&r.date>=today&&s==='upcoming')next.push(x);else if(/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&r.date<=today&&s==='played')recent.push(x);else other.push(x)}
 const compare=(a:T,b:T)=>row(a).date.localeCompare(row(b).date)||row(a).time.localeCompare(row(b).time)
 return {next:next.sort(compare),recent:recent.sort((a,b)=>compare(b,a)),other:other.sort((a,b)=>compare(b,a))}
}
export const indexRow=(e:SearchEvent)=>({date:e[2],status:e[5],result:e[6],time:e[7]})
export function headToHead(events:SearchEvent[],target:SearchEvent){
 const a=normalize(target[3]),b=normalize(target[4]);if(!a||!b||a===b)return []
 const seen=new Set<string>()
 return events.filter(e=>{
  if(e[0]!==target[0]||e[1]!==target[1]||!e[2]||e[2]>=target[2]||!strictScore(e[6],e[5]))return false
  const x=normalize(e[3]),y=normalize(e[4]);if(!((x===a&&y===b)||(x===b&&y===a)))return false
  const key=[e[2],x,y].join('|');if(seen.has(key))return false;seen.add(key);return true
 }).sort((a,b)=>b[2].localeCompare(a[2]))
}
export function numericPair(left:string,right:string){
 const parse=(s:string)=>String(s).trim().match(/^(\d+(?:[.,]\d+)?)\s*(%)?$/)
 const a=parse(left),b=parse(right);if(!a||!b||a[2]!==b[2])return null
 const x=Number(a[1].replace(',','.')),y=Number(b[1].replace(',','.'));if(!Number.isFinite(x+y)||x+y===0||a[2]&&(x>100||y>100))return null
 return 100*x/(x+y)
}
const esc=(s:string)=>s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,')
export function eventCalendarText(event:SearchEvent,href:string,now=new Date()){
 const date=event[2].replace(/-/g,'');if(!/^\d{8}$/.test(date))return ''
 const time=event[7].match(/^([01]\d|2[0-3]):([0-5]\d)$/)
 const id=[...event.slice(0,5).join('|')].reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0,5381)
 const start=time?'DTSTART:'+date+'T'+time[1]+time[2]+'00-0300':'DTSTART;VALUE=DATE:'+date
 // RFC 5545 UTC time, converted from the archive's Argentine local time.
 const dt=time?new Date(event[2]+'T'+event[7]+':00-03:00').toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''):null
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//El Tablon Albiceleste//Agenda//ES','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+id+'@el-tablon-albiceleste.vercel.app','DTSTAMP:'+now.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,''),dt?'DTSTART:'+dt:start,'SUMMARY:'+esc([event[3],event[4]].filter(Boolean).join(' vs ')),'DESCRIPTION:'+esc(event[1]),...(href?['URL:'+href]:[]),'END:VEVENT','END:VCALENDAR',''].join('\r\n')
}
