import Script from 'next/script'
import { createElement } from 'react'
import styles from '../hoy/hoy.module.css'

export default function Handball(){
  return <main className={styles.page}>
    <div className={styles.wrapper}>
      <a className={styles.metaChip} href="/hoy">HOY</a>
      {createElement('femebal-history',null,'En proceso')}
      <Script src="/femebal.js" strategy="afterInteractive"/>
    </div>
  </main>
}
