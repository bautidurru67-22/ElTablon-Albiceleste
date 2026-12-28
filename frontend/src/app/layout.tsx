import type { Metadata, Viewport } from 'next'
import './globals.css'
import Header from '@/components/Header'
import HeroBanner from '@/components/HeroBanner'
import SportNav from '@/components/SportNav'
import AuthProvider from '@/components/AuthProvider'

export const metadata: Metadata = {
  title: 'El Tablón Albiceleste · Donde juega Argentina',
  description: 'Plataforma de información deportiva en tiempo real sobre atletas, equipos y competencias argentinas.',
}

export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#303b45'}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <AuthProvider>
          <Header />
          <HeroBanner />
          <SportNav />
          <main className="tablonContent">
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  )
}


