'use client'

import { useEffect, useState } from 'react'
import { Provider } from 'react-redux'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { store } from '@/lib/engine'

/**
 * Redux Toolkit holds the app state (seeded and saved in the browser) and TanStack Query runs requests.
 * Children render after mount so that the server-rendered shell never disagrees with browser-saved state.
 */
export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }))
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>{mounted ? children : null}</QueryClientProvider>
    </Provider>
  )
}
