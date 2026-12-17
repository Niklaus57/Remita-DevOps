'use client'

import { ScanSearch, BadgeCheck, Activity } from 'lucide-react'
import { useStore, fmtDate, fullName, naira } from '@/lib/engine'
import { Card, PageHeader, Table, Td, Badge, resultTone } from '@/components/common'

export default function Dashboard() {
  const s = useStore()
  const nowMs = Date.now()
  const today = s.verifications.filter((v) => nowMs - +new Date(v.verification_time) < 864e5)
  const valid = today.filter((v) => v.result === 'VALID').length
  const failedRate = today.length ? Math.round(((today.length - valid) / today.length) * 100) : 0
  const stats = [
    { l: 'Verifications (24h)', v: today.length, i: ScanSearch },
    { l: 'Verified valid', v: valid, i: BadgeCheck },
    { l: 'Not completed rate', v: failedRate + '%', i: Activity },
  ]
  // hourly buckets, last 12 hours
  const buckets = Array.from({ length: 12 }, (_, i) => {
    const end = nowMs - (11 - i) * 36e5
    const items = s.verifications.filter((v) => { const t = +new Date(v.verification_time); return t > end - 36e5 && t <= end })
    return { h: String(new Date(end).getHours()).padStart(2, '0') + ':00', ok: items.filter((x) => x.result === 'VALID').length, bad: items.filter((x) => x.result !== 'VALID').length }
  })
  const max = Math.max(1, ...buckets.map((b) => b.ok + b.bad))
  const metrics = { verified: s.verifications.length, webhooks: s.jobs.filter((j) => j.queue === 'webhook-queue').length, errors: s.jobs.filter((j) => j.state === 'FAILED').length }
  const opName = (id: string) => fullName(s.users.find((u) => u.id === id))
  return (
    <>
      <PageHeader title="Dashboard" sub="Receipt verification activity across your institution." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map((x) => (
          <Card key={x.l} className="p-5">
            <x.i className="size-5 text-brand" />
            <p className="mt-4 font-display text-4xl font-semibold">{x.v}</p>
            <p className="text-sm text-ink/60">{x.l}</p>
          </Card>
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between"><h2 className="font-medium">Verifications per hour</h2>
            <div className="flex gap-3 text-xs text-ink/60"><span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-brand" />Valid</span><span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-red-600" />Other</span></div></div>
          <div className="mt-6 flex h-44 items-end gap-2">
            {buckets.map((b) => (
              <div key={b.h} className="flex h-full flex-1 flex-col items-center gap-1">
                <div className="flex w-full flex-1 flex-col justify-end overflow-hidden rounded-t" title={`${b.ok} valid, ${b.bad} other`}>
                  <div className="bg-red-600" style={{ height: `${(b.bad / max) * 100}%` }} />
                  <div className="bg-brand" style={{ height: `${(b.ok / max) * 100}%` }} />
                </div>
                <span className="font-mono text-[10px] text-ink/50">{b.h}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <h2 className="font-medium">Platform metrics</h2>
          <dl className="mt-4 space-y-3 text-sm">
            {[['Verification count', metrics.verified], ['Webhook activity', metrics.webhooks], ['Queue errors', metrics.errors]].map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-line/70 pb-2"><dt className="text-ink/60">{k}</dt><dd className="font-mono">{v}</dd></div>
            ))}
          </dl>
        </Card>
      </div>
      <div className="mt-4">
        <Card>
          <h2 className="p-5 pb-0 font-medium">Recent verifications</h2>
          <Table head={['RRR', 'Operator', 'Result', 'Time']} empty={!s.verifications.length}>
            {s.verifications.slice(0, 6).map((v) => (
              <tr key={v.id}><Td mono>{v.rrr}</Td><Td>{opName(v.operator_id)}</Td><Td><Badge tone={resultTone(v.result)}>{v.result}</Badge></Td><Td className="text-ink/60">{fmtDate(v.verification_time)}</Td></tr>
            ))}
          </Table>
        </Card>
      </div>
      <p className="mt-4 text-xs text-ink/40">Total value on file: {naira(s.payments.reduce((a, p) => a + (p.status === 'SUCCESSFUL' ? p.amount : 0), 0))}</p>
    </>
  )
}
