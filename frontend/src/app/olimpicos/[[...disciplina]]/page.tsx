import type {Metadata} from 'next'
import Link from 'next/link'
import OlympicRings from '@/components/OlympicRings'
import styles from '../olimpicos.module.css'

export const metadata:Metadata={title:'Olímpicos · El Tablón Albiceleste',description:'Página en desarrollo. Próximamente, la cobertura olímpica argentina.'}

export default function OlimpicosPage(){
 return <section className={styles.page} aria-labelledby="olimpicos-title">
  <header className={styles.heading}><OlympicRings size={44}/><h1 id="olimpicos-title">Olímpicos</h1></header>
  <div className={styles.state}>
   <span className={styles.lock} aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg></span>
   <h2>Página en desarrollo</h2>
   <p>Las disciplinas ya están organizadas. Los resultados, las competencias y las fichas estarán disponibles cuando habilitemos esta sección.</p>
   <Link href="/hoy">Volver a Hoy</Link>
  </div>
 </section>
}
