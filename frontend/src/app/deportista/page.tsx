import AthleteProfile from '@/components/AthleteProfile'
export default function Page({searchParams}:{searchParams:{nombre?:string;deporte?:string;equipo?:string}}) {
 const val=(x:unknown)=>typeof x==='string'?x.slice(0,160):''
 return <AthleteProfile name={val(searchParams.nombre)} sport={val(searchParams.deporte)} team={val(searchParams.equipo)}/>
}
