import type { Metadata } from 'next'
import { IBM_Plex_Sans, IBM_Plex_Mono, Fraunces } from 'next/font/google'
import Providers from '@/components/Providers'
import './globals.css'

const sans = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-plex-sans' })
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-plex-mono' })
const display = Fraunces({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-fraunces' })

export const metadata: Metadata = {
  title: 'Remita Verify | Obafemi Awolowo University',
  description: 'Scan QR codes or capture and enter RRR numbers to generate and view Remita receipts, with records of scanned codes and the users who scanned them.',
  robots: { index: false, follow: false },
  icons: { icon: '/favicon.png' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${display.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
