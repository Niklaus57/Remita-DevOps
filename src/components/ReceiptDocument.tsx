'use client'

import { QRCodeSVG } from 'qrcode.react'
import { Printer } from 'lucide-react'
import { type Payment, remitaUrlFor } from '@/lib/engine'
import { Btn } from './common'

const money = (n: number) => n.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dmy = (iso: string) => new Date(iso).toLocaleDateString('en-GB')
const STATUS_NOTE: Partial<Record<Payment['status'], { t: string; c: string }>> = {
  PENDING: { t: 'UNPAID', c: 'text-amber-700 border-amber-600' },
  FAILED: { t: 'PAYMENT FAILED', c: 'text-red-700 border-red-600' },
  REFUNDED: { t: 'REFUNDED', c: 'text-sky-700 border-sky-600' },
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className="bg-[#f7f0dc] px-3 py-2 text-[15px] uppercase tracking-wide text-stone-500">{title}</h3>
      {children}
    </section>
  )
}
const Th = ({ children, right }: { children?: React.ReactNode; right?: boolean }) => <th className={`px-2 py-1.5 text-[10px] font-normal uppercase text-stone-600 ${right ? 'text-right' : 'text-left'}`}>{children}</th>

const printReceipt = () => {
  document.body.dataset.printTarget = 'receipt'
  window.addEventListener('afterprint', () => { delete document.body.dataset.printTarget }, { once: true })
  window.print()
}

/** Payment receipt (paid) or invoice (unpaid), laid out like the Remita portal PDF. */
export default function ReceiptDocument({ p }: { p: Payment }) {
  const paid = p.status === 'SUCCESSFUL' || p.status === 'REFUNDED'
  const total = p.amount + p.charge + p.vat
  const balance = paid ? 0 : total
  const note = STATUS_NOTE[p.status]
  const rrrFmt = p.rrr.replace(/(\d{4})(?=\d)/g, '$1-')
  return (
    <div>
      <div className="mb-2 flex items-center justify-between print:hidden">
        <p className="text-xs font-medium uppercase tracking-wider text-ink/50">Remita record · {paid ? 'Payment receipt' : 'Payment invoice'}</p>
        <Btn variant="ghost" className="!px-3 !py-1.5" onClick={printReceipt}><Printer className="size-4" />Print / Save PDF</Btn>
      </div>
      <div id="receipt-doc" className="relative overflow-hidden rounded-xl border border-stone-300 bg-white p-6 font-sans text-stone-900 shadow-sm">
        {/* watermark */}
        <p aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 w-[140%] -translate-x-1/2 -translate-y-1/2 -rotate-[32deg] text-center text-4xl font-bold text-stone-200/60 select-none">Valid only upon verification at www.remita.net</p>
        {/* Remita side branding, as on the printed receipt */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 flex w-5 flex-col items-center justify-around py-4 select-none">
          {[0, 1, 2, 3].map((i) => <span key={i} className="-rotate-90 whitespace-nowrap text-sm font-bold text-red-500/25">remita</span>)}
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-5 select-none">
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-90 whitespace-nowrap text-[10px] uppercase tracking-widest text-stone-400">{p.biller}</span>
        </div>
        <div className="relative px-3">
          <p className="mb-1 text-right text-lg font-bold"><span className="text-red-600">remita</span></p>
          <h2 className="text-center text-lg font-medium sm:text-xl">{p.biller}</h2>

          <div className="mt-4 flex items-start justify-between gap-4">
            <div className="rounded border border-stone-200 bg-white p-2"><QRCodeSVG value={remitaUrlFor(p.rrr)} size={112} /></div>
            <div className="w-60 text-right">
              <p className="text-sm text-orange-600">{paid ? 'Payment Receipt' : 'Payment Invoice'}</p>
              <p className="text-[9px] text-stone-500">Generated on {dmy((paid && p.payment_date) ? p.payment_date : p.invoice_date)}</p>
              <div className="mt-2 bg-[#e6f2e3] p-2 text-center">
                <p className="text-[11px] text-stone-600">Remita Retrieval Reference (RRR)</p>
                <p className="mt-1 whitespace-nowrap bg-white py-1 font-mono text-xl tracking-wider sm:text-2xl">{rrrFmt}</p>
              </div>
              {note && <p className={`mt-3 inline-block -rotate-3 rounded border-2 px-2 py-0.5 text-sm font-bold tracking-widest ${note.c}`}>{note.t}</p>}
            </div>
          </div>

          <Section title="Payer Information">
            <dl className="mt-1 text-sm">
              {([['NAME', p.payer_name], ['EMAIL', p.payer_email], ['PHONE NUMBER', p.payer_phone]] as const).map(([k, v]) => (
                <div key={k} className="mb-1 grid grid-cols-[130px_1fr] bg-[#e6f2e3]"><dt className="px-3 py-1.5 text-[13px]">{k}</dt><dd className={`bg-[#eef7ec] px-3 py-1.5 ${k === 'EMAIL' ? 'text-blue-700' : ''}`}>{v}</dd></div>
              ))}
            </dl>
          </Section>

          <Section title="Payment Details">
            <div className="overflow-x-auto">
              <table className="mt-1 w-full text-xs">
                <thead><tr className="bg-[#e6f2e3]"><Th>Payment date</Th><Th>Payment reference</Th><Th>Service</Th><Th right>Amount</Th><Th right>Charge</Th><Th right>VAT on charges</Th><Th right>Total</Th></tr></thead>
                <tbody>
                  <tr className="bg-[#eef7ec] align-top">
                    <td className="px-2 py-2">{paid && p.payment_date ? dmy(p.payment_date) : '-'}</td>
                    <td className="px-2 py-2 font-mono">{p.payment_reference}</td>
                    <td className="px-2 py-2">{p.service_type}</td>
                    <td className="px-2 py-2 text-right">{money(p.amount)}</td>
                    <td className="px-2 py-2 text-right">{money(p.charge)}</td>
                    <td className="px-2 py-2 text-right">{money(p.vat)}</td>
                    <td className="px-2 py-2 text-right">{money(total)}</td>
                  </tr>
                  <tr className="bg-[#f4faf2]"><td colSpan={3} className="px-2 py-2 text-right text-sm">TOTAL {paid ? 'PAID' : 'DUE'}</td><td className="px-2 text-right text-sm">{money(paid ? p.amount : 0)}</td><td className="px-2 text-right text-sm">{money(paid ? p.charge : 0)}</td><td className="px-2 text-right text-sm">{money(paid ? p.vat : 0)}</td><td className="px-2 text-right text-lg">{money(paid ? total : 0)}</td></tr>
                  <tr className="bg-[#f4faf2]"><td colSpan={6} className="px-2 py-1.5 text-right text-sm">TOTAL AMOUNT</td><td className="px-2 text-right text-sm">{money(total)}</td></tr>
                  <tr className="bg-[#f4faf2]"><td colSpan={6} className="px-2 py-1.5 text-right text-sm text-red-800">BALANCE DUE</td><td className="px-2 text-right text-sm text-red-800">{money(balance)}</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          {p.biller_info.length > 0 && (
            <Section title="Biller-Required Information">
              <dl className="mt-1 text-sm">{p.biller_info.map(([k, v]) => <div key={k} className="mb-1 grid grid-cols-[130px_1fr] bg-[#e6f2e3]"><dt className="px-3 py-1.5 text-[13px] uppercase">{k}</dt><dd className="bg-[#eef7ec] px-3 py-1.5">{v}</dd></div>)}</dl>
            </Section>
          )}

          {paid && (
            <Section title="Payment Channel Information">
              <div className="overflow-x-auto">
                <table className="mt-1 w-full text-xs">
                  <thead><tr className="bg-[#e6f2e3]"><Th>Payment channel</Th><Th>Masked card PAN</Th><Th>Authorization ref.</Th><Th>Card scheme</Th></tr></thead>
                  <tbody><tr className="bg-[#eef7ec]"><td className="px-2 py-3 uppercase">{p.payment_channel} PAYMENT</td><td className="px-2 py-3 font-mono">{p.card_pan}</td><td className="px-2 py-3 font-mono">{p.auth_ref}</td><td className="px-2 py-3">{p.card_scheme}</td></tr></tbody>
                </table>
              </div>
            </Section>
          )}

          <p className="mt-6 text-center text-[10px] text-stone-500">You can contact Remita Support at support@remita.net or on +234 1 280 5182, 0803 555 5051</p>
        </div>
      </div>
    </div>
  )
}
