import {canonicalAthlete} from '@/lib/public-athletes'
import AthleteProfile from '@/components/AthleteProfile'
export default function Page({searchParams}:{searchParams:{nombre?:string;deporte?:string;equipo?:string;origen?:string;pestana?:string;id?:string}}) {
 const val=(x:unknown)=>typeof x==='string'?x.slice(0,160):''
 const row=canonicalAthlete(val(searchParams.nombre),val(searchParams.deporte),val(searchParams.equipo),val(searchParams.id))
 return <AthleteProfile name={row?.name||val(searchParams.nombre)} sport={row?.sport||val(searchParams.deporte)} team={row?.team||val(searchParams.equipo)} canonicalId={row?.athlete_id} initialTab={val(searchParams.pestana)} originSearch={typeof searchParams.origen==='string'?searchParams.origen.slice(0,512):''}/>
}

export function generateMetadata({searchParams}:{searchParams:{nombre?:string;deporte?:string}}){const name=typeof searchParams.nombre==='string'?searchParams.nombre.slice(0,160):'';const sport=typeof searchParams.deporte==='string'?searchParams.deporte.slice(0,80):'';return {title:name?name+' · '+(sport||'Perfil deportivo')+' | El Tablón Albiceleste':'Perfil deportivo | El Tablón Albiceleste',description:name?'Ficha deportiva y registros archivados de '+name+' en El Tablón Albiceleste.':'Perfiles deportivos argentinos.'}}
