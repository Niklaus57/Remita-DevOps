import type { Metadata } from 'next'
import Providers from '@/components/Providers'
import './globals.css'

export const metadata: Metadata = {
  title: 'Remita Verify | Obafemi Awolowo University',
  description: 'Scan QR codes or capture and enter RRR numbers to generate and view Remita receipts, with records of scanned codes and the users who scanned them.',
  robots: { index: false, follow: false },
  icons: { icon: '/favicon.png' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
