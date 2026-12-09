'use client'

import Link from 'next/link'
import { ShieldCheck, ScanLine, BellRing, FileClock, ArrowRight, Usb, Gauge } from 'lucide-react'

const FEATURES = [
  { i: ScanLine, t: 'Instant RRR verification', d: 'Scan a receipt and see the actual Remita receipt in the app in seconds.' },
  { i: Usb, t: 'Works with your scanner', d: 'Plug in a QR or barcode scanner and verify receipts at the desk with no extra steps.' },
  { i: Gauge, t: 'Camera and manual entry', d: 'Snap the RRR with a camera or type it in. The receipt is generated straight away.' },
  { i: BellRing, t: 'Live webhooks', d: 'Payment and refund events from Remita update records as they happen.' },
  { i: FileClock, t: 'Complete audit trail', d: 'Every sign-in, verification and decision is logged and exportable.' },
  { i: ShieldCheck, t: 'Role-based access', d: 'Operators, supervisors, auditors and admins see only what they should.' },
]

export default function Landing() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2 font-display text-xl"><ShieldCheck className="size-6 text-brand" />Remita Verify<span className="ml-2 hidden border-l border-gold pl-3 font-sans text-xs uppercase tracking-widest text-ink/60 sm:inline">Obafemi Awolowo University</span></div>
        <div className="flex items-center gap-3"><Link href="/check" className="text-sm font-medium text-brand hover:underline">Check a receipt</Link><Link href="/login" className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-brand-dark">Sign in</Link></div>
      </header>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-20 pt-12 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-brand">Obafemi Awolowo University · Receipt verification</p><div className="mb-5 h-1 w-16 bg-gold" />
          <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">Scan any receipt. See it on Remita instantly.</h1>
          <p className="mt-6 max-w-xl text-lg text-ink/70">Built for Obafemi Awolowo University, and for universities, government agencies, examination bodies and hospitals that must confirm a Remita payment is real before they act on it.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login" className="inline-flex items-center gap-2 rounded-lg bg-brand px-6 py-3 font-medium text-white hover:bg-brand-dark">Sign in to verify <ArrowRight className="size-4" /></Link>
            <a href="#features" onClick={(e) => { e.preventDefault(); document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' }) }} className="rounded-lg border border-ink/20 px-6 py-3 font-medium hover:bg-white">See how it works</a>
          </div>
        </div>
        <div className="rounded-2xl bg-ink p-6 text-white shadow-xl">
          <p className="font-mono text-xs text-white/50">RRR 310007781234</p>
          <p className="mt-3 flex items-center gap-2 font-display text-2xl"><ShieldCheck className="size-6 text-gold" />Receipt verified</p>
          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm"><div><dt className="text-white/50">Payer</dt><dd>Oluwaseun Adebayo</dd></div><div><dt className="text-white/50">Amount</dt><dd>₦125,000</dd></div><div><dt className="text-white/50">Channel</dt><dd>Card</dd></div><div><dt className="text-white/50">Status</dt><dd className="text-gold">Paid</dd></div></dl>
        </div>
      </section>
      <section id="features" className="border-t border-line bg-white">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="font-display text-3xl font-semibold">Everything a verification desk needs</h2>
          <div className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.t}><f.i className="size-6 text-brand" /><h3 className="mt-3 font-medium">{f.t}</h3><p className="mt-1 text-sm text-ink/60">{f.d}</p></div>
            ))}
          </div>
        </div>
      </section>
      <footer className="px-6 py-8 text-center text-xs text-ink/50">Remita Receipt Verification Platform V2.0</footer>
    </div>
  )
}
