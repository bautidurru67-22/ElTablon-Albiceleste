import TeamProfile from '@/components/TeamProfile'
export default function Page({searchParams}:{searchParams:{nombre?:string;deporte?:string;temporada?:string;origen?:string;regreso?:string;pestana?:string;disciplina?:string;competencia?:string;estado?:string;ancla?:string}}){
 const val=(x:unknown)=>typeof x==='string'?x.slice(0,180):''
 return <TeamProfile name={val(searchParams.nombre)} sport={val(searchParams.deporte)} initialYear={val(searchParams.temporada)} initialTab={val(searchParams.pestana)||undefined} initialFilter={val(searchParams.disciplina)} initialComp={val(searchParams.competencia)} initialStatus={val(searchParams.estado)||undefined} initialAnchor={typeof searchParams.ancla==='string'?searchParams.ancla.slice(0,512):''} backTo={typeof searchParams.regreso==='string'?searchParams.regreso.slice(0,1000):''} origin={typeof searchParams.origen==='string'?searchParams.origen.slice(0,512):''}/>
}
