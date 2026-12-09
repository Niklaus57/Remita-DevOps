'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutDashboard, QrCode, FileBarChart, Settings as Cog, LogOut, Bell, ShieldCheck, Lock, KeyRound } from 'lucide-react'
import { useStore, currentUser, can, logout, fullName, markNotificationsRead, fmtDate, type Page } from '@/lib/engine'
import { apiBase, useApiStatus } from '@/lib/api'
import ForcePasswordChange from './ForcePasswordChange'

const NAV: { id: Page; label: string; icon: typeof Cog }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'scan', label: 'Scan & Verify', icon: QrCode },
  { id: 'reports', label: 'Reports', icon: FileBarChart },
  { id: 'access', label: 'Roles & permissions', icon: KeyRound },
  { id: 'settings', label: 'Settings', icon: Cog },
]

/** Signed-in layout: sidebar, header and permission check around every staff page. */
export default function AppShell({ children }: { children: React.ReactNode }) {
  const s = useStore()
  const me = currentUser(s)
  const router = useRouter()
  const pathname = usePathname()
  const [bell, setBell] = useState(false)
  const api = useApiStatus()
  useEffect(() => { if (!me) router.replace('/') }, [me, router])
  // An account suspended while signed in loses its session.
  useEffect(() => { if (me && me.status !== 'ACTIVE') logout() }, [me])
  if (!me || me.status !== 'ACTIVE') return null
  // First sign-in with a temporary password: nothing else is reachable until a new password is set.
  if (me.must_change_password) return <ForcePasswordChange me={me} />
  const cur = NAV.find((n) => pathname === `/${n.id}` || pathname.startsWith(`/${n.id}/`)) ?? NAV[0]
  const allowed = can(me, cur.id)
  const unread = s.notifications.filter((n) => !n.read).length
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col bg-ink p-4 text-white md:flex">
        <div className="mb-8 flex items-center gap-2 px-2 font-display text-lg"><ShieldCheck className="size-5 text-gold" />Remita Verify</div>
        <nav className="space-y-1">
          {NAV.filter((n) => n.id !== 'access' || can(me, 'access')).map((n) => (
            <Link key={n.id} href={`/${n.id}`} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${cur.id === n.id ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5'}`}>
              <n.icon className="size-4" />{n.label}{!can(me, n.id) && <Lock className="ml-auto size-3 opacity-50" />}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-white/10 pt-4">
          <p className="mb-3 flex items-center gap-2 px-2 text-[11px] text-white/60" title={api.error || apiBase}>
            <span className={`size-2 rounded-full ${api.status === 'ok' ? 'bg-emerald-400' : api.status === 'error' ? 'bg-red-500' : 'bg-white/30'}`} />
            {api.status === 'ok' ? 'Backend connected' : api.status === 'error' ? 'Backend unreachable' : 'Demo data (no backend)'}
          </p>
          <p className="px-2 text-sm font-medium">{fullName(me)}</p>
          <p className="px-2 font-mono text-[11px] text-white/50">{me.role}</p>
          <button onClick={logout} className="mt-3 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/60 hover:bg-white/5"><LogOut className="size-4" />Sign out</button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur md:justify-end md:px-8">
          <nav className="flex gap-1 overflow-x-auto md:hidden">
            {NAV.filter((n) => can(me, n.id)).map((n) => <Link key={n.id} href={`/${n.id}`} className={`rounded-md p-2 ${cur.id === n.id ? 'bg-brand text-white' : ''}`} aria-label={n.label}><n.icon className="size-4" /></Link>)}
          </nav>
          <div className="relative flex items-center gap-2">
            <button onClick={() => { setBell(!bell); if (!bell) markNotificationsRead() }} className="relative rounded-lg p-2 hover:bg-white" aria-label="Notifications">
              <Bell className="size-5" />{unread > 0 && <span className="absolute right-1 top-1 size-2 rounded-full bg-red-600" />}
            </button>
            <button onClick={logout} className="rounded-lg p-2 hover:bg-white md:hidden" aria-label="Sign out"><LogOut className="size-5" /></button>
            {bell && (
              <div className="absolute right-0 top-11 w-80 rounded-xl border border-line bg-white p-2 shadow-lg">
                {s.notifications.length === 0 && <p className="p-3 text-sm text-ink/50">No notifications.</p>}
                {s.notifications.slice(0, 8).map((n) => <div key={n.id} className="rounded-lg p-3 text-sm hover:bg-paper">{n.text}<p className="text-xs text-ink/40">{fmtDate(n.created_at)}</p></div>)}
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-6xl p-4 md:p-8">
          {allowed ? children : (
            <div className="mx-auto mt-24 max-w-sm text-center"><Lock className="mx-auto size-8 text-ink/40" /><h1 className="mt-3 font-display text-2xl">Access restricted</h1><p className="mt-1 text-sm text-ink/60">Your role ({me.role}) does not have permission to view {cur.label}.</p></div>
          )}
        </main>
      </div>
    </div>
  )
}
