'use client'
import Image from 'next/image'
import {usePathname} from 'next/navigation'
import styles from './HeroBanner.module.css'

export default function HeroBanner() {
  const pathname=usePathname()
  return (
    <div className={styles.hero} data-home={pathname==='/hoy'||pathname==='/'}>
      <Image
        src="/branding/banner-donde-juega-argentina.png"
        alt="Donde juega Argentina"
        width={876}
        height={104}
        priority
        className={styles.bannerImage}
      />
    </div>
  )
}

