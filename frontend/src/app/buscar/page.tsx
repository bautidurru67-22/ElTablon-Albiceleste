import SearchPortal from '@/components/SearchPortal'
export const metadata = {title:'Buscar · El Tablón Albiceleste'}
export default function Page({searchParams}:{searchParams:{q?:string}}) {
  return <SearchPortal initialQuery={typeof searchParams.q==='string'?searchParams.q.slice(0,128):''}/>
}
