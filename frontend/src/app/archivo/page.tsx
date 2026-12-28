import ArchivePortal from '@/components/ArchivePortal'
export const dynamic='force-dynamic'
export default function ArchivoPage({searchParams}:{searchParams:{deporte?:string;competencia?:string;grupo?:string;buscar?:string}}){
 return <ArchivePortal key={JSON.stringify(searchParams)} initialSport={searchParams.deporte} initialComp={searchParams.competencia} initialGroup={searchParams.grupo} initialSearch={searchParams.buscar==='1'}/>
}

