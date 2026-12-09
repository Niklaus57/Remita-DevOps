'use client'

import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { changePassword, logout, fullName, type User } from '@/lib/engine'
import { Btn, Field, PasswordInput } from './common'

/** Shown instead of the app after the first sign-in with a temporary password. */
export default function ForcePasswordChange({ me }: { me: User }) {
  const [temp, setTemp] = useState('')
  const [n, setN] = useState('')
  const [c, setC] = useState('')
  const [err, setErr] = useState('')
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (n !== c) return setErr('The new password and its confirmation do not match.')
    const r = changePassword(temp, n)
    if (!r.ok) setErr(r.error!)
  }
  return (
    <div className="grid min-h-screen place-items-center bg-paper p-6">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 shadow-sm">
        <div className="mb-4 grid size-11 place-items-center rounded-full bg-brand/10 text-brand"><KeyRound className="size-5" /></div>
        <h1 className="font-display text-2xl font-semibold">Set your own password</h1>
        <p className="mt-1 text-sm text-ink/60">Welcome, {fullName(me)}. You signed in with a temporary password. Choose a new one now to continue.</p>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <Field label="Temporary password"><PasswordInput required autoComplete="current-password" value={temp} onChange={(e) => { setTemp(e.target.value); setErr('') }} /></Field>
          <Field label="New password (at least 8 characters)"><PasswordInput required autoComplete="new-password" value={n} onChange={(e) => { setN(e.target.value); setErr('') }} /></Field>
          <Field label="Confirm new password"><PasswordInput required autoComplete="new-password" value={c} onChange={(e) => { setC(e.target.value); setErr('') }} /></Field>
          {err && <p className="text-sm text-red-700">{err}</p>}
          <Btn type="submit" className="w-full">Save password and continue</Btn>
        </form>
        <button onClick={logout} className="mt-4 w-full text-center text-sm text-ink/50 underline hover:text-brand">Sign out</button>
      </div>
    </div>
  )
}
