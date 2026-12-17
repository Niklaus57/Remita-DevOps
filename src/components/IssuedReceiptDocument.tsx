'use client'

import { QRCodeSVG } from 'qrcode.react'
import { Printer, ShieldCheck } from 'lucide-react'
import { type IssuedReceipt, slipUrl, naira } from '@/lib/engine'
import { Btn } from './common'

const stamp = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const printSlip = () => {
  document.body.dataset.printTarget = 'slip'
  window.addEventListener('afterprint', () => { delete document.body.dataset.printTarget }, { once: true })
  window.print()
}

/** The receipt given to the payer. It replaces handing over the Remita receipt. */
export default function IssuedReceiptDocument({ r, note }: { r: IssuedReceipt; note?: string }) {
  const rrr = r.rrr.replace(/(\d{4})(?=\d)/g, '$1-')
  const rows: [string, string][] = [
    ['Payer', r.payer_name], ['Email', r.payer_email || '-'], ['Service', r.service_type], ['Amount paid', naira(r.amount)],
    ['Payment channel', r.payment_channel], ['Payment date', r.payment_date ? stamp(r.payment_date) : '-'],
  ]
  return (
    <div>
      <div className="mb-2 flex items-center justify-between print:hidden">
        <p className="text-xs font-medium uppercase tracking-wider text-ink/50">{note ?? 'Receipt to give to the payer'}</p>
        <Btn variant="ghost" className="!px-3 !py-1.5" onClick={printSlip}><Printer className="size-4" />Print / Save PDF</Btn>
      </div>
      <div id="slip-doc" className="relative overflow-hidden rounded-xl border-2 border-brand bg-white text-ink shadow-sm">
        <div className="bg-brand px-6 py-5 text-white">
          <div className="flex items-center gap-3"><ShieldCheck className="size-8 text-gold" /><div><p className="font-display text-xl font-semibold leading-tight">Obafemi Awolowo University</p><p className="text-xs uppercase tracking-[0.18em] text-white/70">Verified Payment Receipt</p></div></div>
        </div>
        <div className="h-1 bg-gold" />
        {r.status === 'REVOKED' && <p className="bg-red-600 px-6 py-2 text-center text-sm font-bold tracking-widest text-white">REVOKED: NOT VALID</p>}
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-ink/50">Receipt number</p>
              <p className="font-mono text-2xl font-semibold tracking-wider text-brand">{r.serial}</p>
              <p className="mt-3 text-xs uppercase tracking-wider text-ink/50">Remita Retrieval Reference</p>
              <p className="font-mono text-lg tracking-wider">{rrr}</p>
            </div>
            <div className="shrink-0 rounded border border-line p-2 text-center"><QRCodeSVG value={slipUrl(r.serial)} size={104} /><p className="mt-1 text-[9px] text-ink/50">Scan to check</p></div>
          </div>
          <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
            {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[130px_1fr] gap-2 py-2"><dt className="text-ink/60">{k}</dt><dd className="font-medium">{v}</dd></div>)}
          </dl>
          <p className="mt-4 text-xs text-ink/60">Biller: {r.biller}</p>
          <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg bg-paper p-3 text-xs">
            <div><p className="text-ink/50">Verified and issued by</p><p className="font-medium">{r.issued_by.name}</p></div>
            <div><p className="text-ink/50">Issued on</p><p className="font-medium">{stamp(r.issued_at)}</p></div>
          </div>
          <p className="mt-5 text-center text-[11px] text-ink/50">The payment above was confirmed against the Remita record before this receipt was issued. Present this receipt when asked. Its authenticity can be checked by scanning the QR code or entering the receipt number on the verification page.</p>
        </div>
      </div>
    </div>
  )
}
