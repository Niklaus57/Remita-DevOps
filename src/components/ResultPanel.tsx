'use client'

import { CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'
import { type VerifyOutcome, fmtDate } from '@/lib/engine'
import { Badge, resultTone } from './common'

const META: Record<string, { icon: typeof XCircle; title: string; cls: string }> = {
  VALID: { icon: CheckCircle2, title: 'Receipt found on Remita', cls: 'border-emerald-300 bg-emerald-50 text-emerald-900' },
  UNCONFIRMED: { icon: AlertTriangle, title: 'Could not confirm payment on Remita', cls: 'border-sky-300 bg-sky-50 text-sky-900' },
  NOT_PAID: { icon: AlertTriangle, title: 'Payment not completed', cls: 'border-amber-300 bg-amber-50 text-amber-900' },
}
export default function ResultPanel({ o }: { o: VerifyOutcome }) {
  const m = META[o.request.result]
  const Icon = m.icon
  return (
    <div className={`rounded-xl border p-5 ${m.cls}`}>
      <div className="flex items-center gap-3">
        <Icon className="size-7 shrink-0" />
        <div>
          <p className="font-display text-xl font-semibold">{m.title}</p>
          <p className="font-mono text-sm opacity-80">RRR {o.request.rrr}</p>
        </div>
      </div>
      {o.payment && (
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div><dt className="opacity-60">Payer</dt><dd className="font-medium">{o.payment.payer_name}</dd></div>
          <div><dt className="opacity-60">Channel</dt><dd className="font-medium">{o.payment.payment_channel}</dd></div>
          <div><dt className="opacity-60">Paid on</dt><dd className="font-medium">{o.payment.payment_date && (o.payment.status === 'SUCCESSFUL' || o.payment.status === 'REFUNDED') ? fmtDate(o.payment.payment_date) : 'Not paid'}</dd></div>
        </dl>
      )}
      <div className="mt-4 flex items-center gap-2 text-sm">
        <Badge tone={resultTone(o.request.result)}>{o.request.result}</Badge>
      </div>
      {o.redemption && (
        <div className="mt-4 rounded-lg border border-current/15 bg-white/60 p-3 text-sm">
          <p className="mb-1 text-xs font-medium uppercase tracking-wider opacity-60">{o.firstUse ? 'Receipt now marked as used by' : 'Receipt originally used by'}</p>
          <p className="font-medium">{o.redemption.account.name} <span className="font-normal opacity-70">· @{o.redemption.account.username} · {o.redemption.account.role}</span></p>
          <p className="font-mono text-xs opacity-70">Device {o.redemption.account.device_id} · IP {o.redemption.account.ip_address} · {fmtDate(o.redemption.redeemed_at)}</p>
        </div>
      )}
      {o.reasons.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{o.reasons.map((r) => <li key={r}>{r}</li>)}</ul>}
    </div>
  )
}
