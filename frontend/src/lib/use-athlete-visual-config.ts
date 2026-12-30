'use client'
import {useEffect,useState} from 'react'
import {PUBLIC_ATHLETE_API,PUBLIC_ATHLETE_KEY} from './public-athletes'
import {DEFAULT_ATHLETE_VISUAL_CONFIG,normalizeAthleteVisualConfig} from './athlete-visual-config'
export function useAthleteVisualConfig(){
 const [config,setConfig]=useState(DEFAULT_ATHLETE_VISUAL_CONFIG)
 useEffect(()=>{
  let live=true, last=0, pending=false
  const refresh=async()=>{
   if(pending||Date.now()-last<30000)return
   pending=true;last=Date.now()
   try{
    const qs=new URLSearchParams({scope:'eq.athlete-results',select:'theme,density,desktop_layout,sort_order,default_filter,crest_size,score_size,card_radius,show_crests,show_competition,show_outcome',limit:'1'})
    const r=await fetch(PUBLIC_ATHLETE_API+'/rest/v1/ida_athlete_visual_config?'+qs,{headers:{apikey:PUBLIC_ATHLETE_KEY},cache:'no-store',signal:AbortSignal.timeout(4500)})
    if(r.ok){const rows=await r.json();if(live&&Array.isArray(rows)&&rows.length===1)setConfig(normalizeAthleteVisualConfig(rows[0]))}
   }catch{/* La ficha sigue funcionando con la configuración local o la última válida. */}
   finally{pending=false}
  }
  void refresh()
  const onFocus=()=>{void refresh()}
  const onVisibility=()=>{if(document.visibilityState==='visible')void refresh()}
  window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onVisibility)
  return()=>{live=false;window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onVisibility)}
 },[])
 return config
}
