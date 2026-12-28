import SearchPortal from '@/components/SearchPortal'
export const metadata = {title:'Buscar · El Tablón Albiceleste'}
export default function Page({searchParams:p}:{searchParams:{q?:string;deporte?:string;temporada?:string;tipo?:string}}) {
 const val=(x:unknown)=>typeof x==='string'?x.slice(0,128):''
 return <SearchPortal initialQuery={val(p.q)} initialSport={val(p.deporte)} initialYear={val(p.temporada)} initialTab={val(p.tipo)}/>
}
