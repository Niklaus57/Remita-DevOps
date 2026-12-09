'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ShieldCheck, ShieldX, Search } from 'lucide-react'
import { findSlip, useStore } from '@/lib/engine'
import IssuedReceiptDocument from '@/components/IssuedReceiptDocument'
import { Btn, Input } from '@/components/common'

/** Public page (no sign-in): confirm that a receipt number was issued by the institution. */
export default function Check() {
  useStore()
  const initial = useSearchParams().get('s') ?? ''
  const [q, setQ] = useState(initial)
  const [serial, setSerial] = useState(initial)
  const slip = serial ? findSlip(serial) : null
  return (
    <div className="min-h-screen bg-paper">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2 font-display text-xl"><ShieldCheck className="size-6 text-brand" />Remita Verify</Link>
        <Link href="/login" className="text-sm text-brand underline">Staff sign in</Link>
      </header>
      <main className="mx-auto max-w-3xl px-6 pb-16">
        <h1 className="font-display text-3xl font-semibold">Check a receipt</h1>
        <p className="mt-1 text-sm text-ink/60">Enter the receipt number printed on the receipt (like RV-2025-AB12CD), or scan its QR code.</p>
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); setSerial(q.trim()) }}>
          <Input className="font-mono uppercase" placeholder="RV-2025-XXXXXX" value={q} onChange={(e) => setQ(e.target.value)} />
          <Btn type="submit"><Search className="size-4" />Check</Btn>
        </form>
        {serial && (slip ? (
          <div className="mt-6 space-y-4">
            <div className={`flex items-center gap-3 rounded-xl border p-4 ${slip.status === 'VALID' ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-red-300 bg-red-50 text-red-900'}`}>
              {slip.status === 'VALID' ? <ShieldCheck className="size-7" /> : <ShieldX className="size-7" />}
              <p className="font-display text-xl font-semibold">{slip.status === 'VALID' ? 'Genuine receipt issued by the university' : 'This receipt has been revoked'}</p>
            </div>
            <IssuedReceiptDocument r={slip} note="Issued receipt record" />
          </div>
        ) : (
          <div className="mt-6 flex items-center gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-red-900"><ShieldX className="size-7" /><div><p className="font-display text-xl font-semibold">Receipt not found</p><p className="text-sm">No receipt with this number was issued on this system. Do not accept it without further checks.</p></div></div>
        ))}
      </main>
    </div>
  )
}
