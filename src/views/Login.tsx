'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ShieldCheck } from 'lucide-react'
import { login, loginTrusted, requestPasswordReset } from '@/lib/engine'
import { apiEnabled, apiLogin } from '@/lib/api'
import { Btn, Field, Input, PasswordInput } from '@/components/common'

export default function Login() {
  const [username, setUsername] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [reset, setReset] = useState(false)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setErr('')
    if (reset) { requestPasswordReset(username); setSent(true); return }
    // With a backend linked, the backend checks the password and issues the JWT.
    if (apiEnabled) {
      setBusy(true)
      const a = await apiLogin(username.trim(), pw)
      setBusy(false)
      if (!a.ok) { setErr(a.error!); return }
      const r = loginTrusted(username)
      if (!r.ok) setErr(r.error!)
      return
    }
    const r = login(username, pw)
    if (!r.ok) setErr(r.error!)
  }
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand-dark p-12 text-white lg:flex">
        <div className="flex items-center gap-2 font-display text-xl"><ShieldCheck className="size-6 text-gold" />Remita Verify</div>
        <div>
          <p className="font-display text-5xl font-semibold leading-tight">Every receipt,<br />checked against<br />the source.</p>
          <p className="mt-5 max-w-md text-white/70">Real-time RRR lookup, instant Remita receipts and a complete audit trail.</p>
        </div>
        <p className="font-mono text-xs text-white/50">Platform V2.0 · RBAC · Audit logged</p>
        <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-8 -top-8 size-96 rounded-full border border-white/10" />
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl font-semibold">{reset ? 'Reset password' : 'Sign in'}</h1>
          <p className="mb-6 mt-1 text-sm text-ink/60">{reset ? 'We will email a reset link.' : 'Sign in with your username.'}</p>
          <form onSubmit={submit} className="space-y-4">
            <Field label="Username"><Input required autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} /></Field>
            {!reset && <Field label="Password"><PasswordInput required value={pw} onChange={(e) => setPw(e.target.value)} /></Field>}
            {err && <p className="text-sm text-red-700">{err}</p>}
            {sent && <p className="text-sm text-emerald-700">If the account exists, a reset link has been queued.</p>}
            <Btn className="w-full" type="submit" loading={busy}>{reset ? 'Send reset link' : 'Sign in'}</Btn>
          </form>
          <div className="mt-3 flex items-center gap-4"><button type="button" className="text-sm text-brand underline" onClick={() => { setReset(!reset); setErr(''); setSent(false) }}>{reset ? 'Back to sign in' : 'Forgot password?'}</button><Link href="/" className="text-sm text-ink/60 underline">Home</Link></div>
        </div>
      </div>
    </div>
  )
}
