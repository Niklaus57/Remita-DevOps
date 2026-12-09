'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useStore, currentUser } from '@/lib/engine'

/** Public pages for guests; a signed-in user is sent to the dashboard. */
export default function HomeGate({ children, redirect = '/dashboard' }: { children: React.ReactNode; redirect?: string }) {
  const me = currentUser(useStore())
  const router = useRouter()
  useEffect(() => { if (me) router.replace(redirect) }, [me, router, redirect])
  return me ? null : <>{children}</>
}
