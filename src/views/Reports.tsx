'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { useStore, fmtDate, fullName } from '@/lib/engine'
import { apiEnabled, apiReceiptCopies } from '@/lib/api'
import { Btn, Card, PageHeader, Select, Table, Td } from '@/components/common'

type Kind = 'daily' | 'audit' | 'operator' | 'scans' | 'usage' | 'slips' | 'remita'
const KINDS: { id: Kind; label: string }[] = [
  { id: 'daily', label: 'Daily verification' }, { id: 'audit', label: 'Audit' }, { id: 'operator', label: 'Operator activity' }, { id: 'scans', label: 'Scan log' }, { id: 'usage', label: 'Receipt usage' }, { id: 'slips', label: 'Issued receipts' }, { id: 'remita', label: 'Remita receipts' },
]
const RANGES = { '1': 'Last 24 hours', '7': 'Last 7 days', '30': 'Last 30 days', all: 'All time' }

export default function Reports() {
  const s = useStore()
  const archive = useQuery({ queryKey: ['remita-receipt-copies'], queryFn: apiReceiptCopies, enabled: apiEnabled })
  const [kind, setKind] = useState<Kind>('daily')
  const [range, setRange] = useState<keyof typeof RANGES>('7')
  const inRange = (iso: string) => range === 'all' || Date.now() - +new Date(iso) < +range * 864e5

  const { head, rows } = useMemo(() => {
    const name = (id: string) => fullName(s.users.find((u) => u.id === id))
    if (kind === 'remita')
      return { head: ['Captured', 'RRR', 'Format', 'Source URL'], rows: (archive.data ?? []).filter((x) => inRange(x.capturedAt)).map((x) => [fmtDate(x.capturedAt), x.rrr ?? 'RRR not decoded', x.contentType, x.sourceUrl]) }
    if (kind === 'daily') {
      const m = new Map<string, number[]>()
      s.verifications.filter((v) => inRange(v.verification_time)).forEach((v) => {
        const d = new Date(v.verification_time).toISOString().slice(0, 10)
        const a = m.get(d) ?? [0, 0, 0]
        a[0]++; if (v.result === 'VALID') a[1]++; else a[2]++
        m.set(d, a)
      })
      return { head: ['Date', 'Total', 'Valid', 'Not valid'], rows: [...m].sort((a, b) => b[0].localeCompare(a[0])).map(([d, a]) => [d, ...a.map(String)]) }
    }
    if (kind === 'scans')
      return { head: ['Time', 'Source', 'Type', 'RRR', 'Link', 'Raw content', 'Scanned by', 'Times scanned', 'Result'], rows: s.scans.filter((x) => inRange(x.scanned_at)).map((x) => [fmtDate(x.scanned_at), x.source, x.doc_type ?? 'UNKNOWN', x.rrr ?? '', x.url ?? '', x.raw, name(x.operator_id), String(x.scan_count), x.result]) }
    if (kind === 'slips')
      return { head: ['Issued', 'Receipt no.', 'RRR', 'Payer', 'Amount', 'Issued by', 'Role', 'Device', 'Reprints', 'Status'], rows: s.slips.filter((x) => inRange(x.issued_at)).map((x) => [fmtDate(x.issued_at), x.serial, x.rrr, x.payer_name, String(x.amount), x.issued_by.name, x.issued_by.role, x.device_id, String(x.reprints), x.status]) }
    if (kind === 'usage')
      return { head: ['Used at', 'RRR', 'Payer', 'Amount', 'Account', 'Username', 'Role', 'Device', 'IP address'], rows: s.redemptions.filter((r) => inRange(r.redeemed_at)).map((r) => [fmtDate(r.redeemed_at), r.rrr, r.payment?.payer_name ?? '(unconfirmed)', r.payment ? String(r.payment.amount) : '', r.account.name, r.account.username, r.account.role, r.account.device_id, r.account.ip_address]) }
    if (kind === 'audit')
      return { head: ['Time', 'User', 'Module', 'Action', 'IP address'], rows: s.audit.filter((a) => inRange(a.created_at)).map((a) => [fmtDate(a.created_at), a.user_name, a.module, a.action, a.ip_address]) }
    const m = new Map<string, number[]>()
    s.verifications.filter((v) => inRange(v.verification_time)).forEach((v) => {
      const a = m.get(v.operator_id) ?? [0, 0, 0]
      a[0]++; if (v.result === 'VALID') a[1]++; else a[2]++
      m.set(v.operator_id, a)
    })
    return { head: ['Operator', 'Verifications', 'Valid', 'Not valid'], rows: [...m].map(([id, a]) => [name(id), ...a.map(String)]) }
  }, [s, kind, range, archive.data])

  const title = `${KINDS.find((k) => k.id === kind)!.label} report - ${RANGES[range]}`
  const csv = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const blob = new Blob(['\ufeff' + [head, ...rows].map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${kind}-report.csv`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const pdf = () => {
    const w = window.open('', '_blank')
    if (!w) return
    const e = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    w.document.write(`<html><head><title>${e(title)}</title><style>body{font-family:sans-serif;padding:32px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #ccc;padding:6px;text-align:left}th{background:#eee}</style></head><body><h2>${e(title)}</h2><p>Generated ${new Date().toLocaleString()}</p><table><tr>${head.map((h) => `<th>${e(h)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${e(c)}</td>`).join('')}</tr>`).join('')}</table></body></html>`)
    w.document.close(); w.focus(); w.print()
  }
  return (
    <>
      <PageHeader title="Reports" sub="Generate, review and export operational reports." action={<div className="flex gap-2"><Btn variant="ghost" onClick={csv}><FileSpreadsheet className="size-4" />Export Excel (CSV)</Btn><Btn variant="ghost" onClick={pdf}><FileText className="size-4" />Export PDF</Btn></div>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-white p-1">
          {KINDS.map((k) => <button key={k.id} onClick={() => setKind(k.id)} className={`rounded-md px-3 py-1.5 text-sm ${kind === k.id ? 'bg-brand text-white' : 'text-ink/70 hover:bg-paper'}`}>{k.label}</button>)}
        </div>
        <div className="w-44"><Select value={range} onChange={(e) => setRange(e.target.value as keyof typeof RANGES)}>{Object.entries(RANGES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
      </div>
      {kind === 'remita' && !apiEnabled && <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Connect the backend to view receipt copies saved in PostgreSQL.</p>}
      {kind === 'remita' && archive.isError && <p className="mb-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{(archive.error as Error).message}</p>}
      <Card>
        <p className="border-b border-line px-5 py-3 text-sm font-medium">{title} <span className="font-normal text-ink/50">· {rows.length} {rows.length === 1 ? 'row' : 'rows'}</span></p>
        <Table head={head} empty={!rows.length}>
          {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <Td key={j} mono={/^\d{6,}$/.test(c)}>{c}</Td>)}</tr>)}
        </Table>
      </Card>
    </>
  )
}
