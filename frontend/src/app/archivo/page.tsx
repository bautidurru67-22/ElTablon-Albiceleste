import {redirect} from 'next/navigation'
import ArchivePortal from '@/components/ArchivePortal'
export const dynamic='force-dynamic'
type View='partidos'|'agenda'|'resultados'|'fixture'|'posiciones'|'planteles'|'rankings'|'deportistas'
type Params={deporte?:string;competencia?:string;grupo?:string;buscar?:string;equipo?:string;equipoExacto?:string;temporada?:string;fecha?:string;vista?:string;evento?:string;origen?:string;tabla?:string;destacar?:string;volver?:string}
export default function ArchivoPage({searchParams:p}:{searchParams:Params}){
 if(p.deporte==='olimpicos')redirect('/olimpicos')
 const str=(x:unknown)=>typeof x==='string'?x.slice(0,512):undefined
 const view=['partidos','agenda','resultados','fixture','posiciones','planteles','rankings','deportistas'].includes(p.vista||'')?p.vista as View:undefined
 const year=p.temporada==='historico'?'':/^20\d{2}$/.test(p.temporada||'')?p.temporada:undefined
 const correctedRugby=p.evento==='Rugby|URBA Primera A|2026-08-01|pueyrredon|san andres'
 const date=correctedRugby?'2026-07-25':/^20\d{2}-\d{2}-\d{2}$/.test(p.fecha||'')?p.fecha:undefined
 return <ArchivePortal key={JSON.stringify(p)} initialSport={str(p.deporte)} initialComp={str(p.competencia)} initialGroup={str(p.grupo)} initialSearch={p.buscar==='1'} initialTeam={str(p.equipo)} initialExactTeam={p.equipoExacto==='1'} initialYear={year} initialDate={date} initialView={view} initialEvent={correctedRugby?'Rugby|URBA Primera A|2026-07-25|pueyrredon|san andres':str(p.evento)} originSearch={str(p.origen)} initialTable={str(p.tabla)} highlightTeam={str(p.destacar)} returnClub={typeof p.volver==='string'&&p.volver.startsWith('/equipo?')?p.volver.slice(0,1800):undefined}/>
}

