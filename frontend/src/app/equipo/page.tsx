import TeamProfile from '@/components/TeamProfile'
export default function Page({searchParams}:{searchParams:{nombre?:string;deporte?:string;temporada?:string;origen?:string}}){
 const val=(x:unknown)=>typeof x==='string'?x.slice(0,180):''
 return <TeamProfile name={val(searchParams.nombre)} sport={val(searchParams.deporte)} initialYear={val(searchParams.temporada)} origin={typeof searchParams.origen==='string'?searchParams.origen.slice(0,512):''}/>
}
