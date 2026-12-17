'use client'

import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { WifiOff, Usb, Camera, Keyboard, FilePlus2 } from 'lucide-react'
import { verifyRRR, recordScan, issueReceipt, lookupRemita, type IssuedReceipt, setScanResult, isRemitaUrl, remitaUrlFor, remitaPdfUrl, secureUrl, useStore, fmtDate, fullName, type VerifyOutcome } from '@/lib/engine'
import { Btn, Card, PageHeader, Badge, Table, Td, resultTone } from '@/components/common'
import ResultPanel from '@/components/ResultPanel'
import ReceiptDocument from '@/components/ReceiptDocument'
import RemitaOnlineReceipt from '@/components/RemitaOnlineReceipt'
import RemitaReceiptPdf from '@/components/RemitaReceiptPdf'
import { apiArchivedReceiptUrl, apiCaptureReceiptUrl, apiEnabled, apiVerify, type BackendVerification } from '@/lib/api'
import IssuedReceiptDocument from '@/components/IssuedReceiptDocument'
import { ExternalScanner, CameraScanner, ManualEntry, type ScanHit } from '@/components/Scanner'

const methodOf = (h: ScanHit) => (h.source === 'UPLOAD' ? 'UPLOAD' : h.source === 'MANUAL' ? 'MANUAL' : h.source === 'CAMERA' ? 'CAMERA' : 'QR') as 'UPLOAD' | 'MANUAL' | 'CAMERA' | 'QR'
const QKEY = 'remita-offline-queue'
type Queued = ScanHit & { scanId?: string }
const readQ = (): Queued[] => { try { return JSON.parse(localStorage.getItem(QKEY) || '[]') } catch { return [] } }
const refocusScanner = () => setTimeout(() => document.querySelector<HTMLInputElement>('input[aria-label="External scanner input"]')?.focus(), 50)

const toPayment = (v: BackendVerification, rrr: string): VerifyOutcome['payment'] => {
  if (!v.payment) return null
  const existing = lookupRemita(rrr)
  const paymentDate = v.payment.paymentDate ?? existing?.payment_date ?? ''
  return {
    id: v.payment.id,
    rrr,
    amount: Number(v.payment.amount),
    payer_name: v.payment.payerName ?? existing?.payer_name ?? 'Unknown',
    payment_channel: v.payment.paymentChannel ?? existing?.payment_channel ?? 'Remita',
    status: v.payment.status,
    payment_date: paymentDate,
    verified: v.result === 'VALID',
    payer_email: existing?.payer_email ?? '',
    payer_phone: existing?.payer_phone ?? '',
    biller: existing?.biller ?? 'Remita',
    service_type: existing?.service_type ?? 'Payment',
    payment_reference: existing?.payment_reference ?? rrr,
    charge: existing?.charge ?? 0,
    vat: existing?.vat ?? 0,
    card_pan: existing?.card_pan ?? '',
    auth_ref: existing?.auth_ref ?? '',
    card_scheme: existing?.card_scheme ?? '',
    biller_info: existing?.biller_info ?? [],
    invoice_date: existing?.invoice_date ?? (paymentDate || new Date().toISOString()),
  }
}

const TABS = [
  { id: 'external', label: 'External scanner', icon: Usb },
  { id: 'camera', label: 'Camera scan', icon: Camera },
  { id: 'manual', label: 'Manual entry', icon: Keyboard },
] as const

export default function Scan() {
  const s = useStore()
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('external')
  const [out, setOut] = useState<VerifyOutcome | null>(null)
  const [msg, setMsg] = useState('')
  const [link, setLink] = useState('')
  const [view, setView] = useState<'receipt' | 'portal'>('receipt')
  const [slip, setSlip] = useState<IssuedReceipt | null>(null)
  const [slipMsg, setSlipMsg] = useState('')
  const [liveReceiptUrl, setLiveReceiptUrl] = useState('')
  const [liveReceiptSourceUrl, setLiveReceiptSourceUrl] = useState('')
  const [queue, setQueue] = useState<Queued[]>(readQ)
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
  const deviceIdRef = useRef(s.deviceId)
  deviceIdRef.current = s.deviceId
  const flushingRef = useRef(false)
  const scanSeqRef = useRef(0)
  /** TanStack Query runs the verification request and exposes its loading and error state. */
  const verify = useMutation({
    mutationFn: async ({ h }: { h: ScanHit; scanId?: string }) => {
      const remote = apiEnabled ? await apiVerify(h.rrr, deviceIdRef.current) : undefined
      const r = verifyRRR(h.rrr, methodOf(h), remote ? { result: remote.result, payment: toPayment(remote, h.rrr) } : undefined)
      if ('error' in r) throw new Error(r.error)
      return r
    },
    onSuccess: (r, { h, scanId }) => {
      if (scanId) setScanResult(scanId, r.request.result, r.docType, h.rrr)
      setOut(r)
      // The live Remita page for this RRR is shown inside the app (the scanned Remita link when there is one).
      setLink(secureUrl(h.url && isRemitaUrl(h.url) ? h.url : remitaUrlFor(h.rrr)))
      setView(h.url && isRemitaUrl(h.url) ? 'portal' : 'receipt')
      refocusScanner()
    },
    onError: (e: Error) => setMsg(e.message),
  })
  const saveQ = (q: Queued[]) => { localStorage.setItem(QKEY, JSON.stringify(q)); setQueue(q) }
  useEffect(() => () => { if (liveReceiptUrl.startsWith('blob:')) URL.revokeObjectURL(liveReceiptUrl) }, [liveReceiptUrl])

  /** Every scan is stored immediately. */
  const handle = (h: ScanHit) => {
    const seq = ++scanSeqRef.current
    const rec = recordScan({ ...h, queued: !navigator.onLine })
    setOut(null); setLink(''); setSlip(null); setSlipMsg(''); setLiveReceiptUrl(''); setLiveReceiptSourceUrl('')
    if (!h.rrr) {
      if (h.url && isRemitaUrl(h.url)) {
        const receiptUrl = secureUrl(h.url)
        const parsedReceipt = new URL(receiptUrl)
        const archiveSupported = parsedReceipt.hostname === 'receipt.remita.net' && /^\/rrr\/view\/[A-Za-z0-9+/_=-]+\/?$/.test(parsedReceipt.pathname)
        setLiveReceiptUrl(receiptUrl)
        setLiveReceiptSourceUrl(receiptUrl)
        setMsg(!apiEnabled
          ? 'Opening the Remita receipt. Connect the backend to archive a copy in the local database.'
          : archiveSupported
            ? 'Opening the Remita receipt and saving a copy to the local database…'
            : 'Opening the Remita receipt. This link format cannot be archived automatically.')
        if (apiEnabled && archiveSupported) {
          void apiCaptureReceiptUrl(receiptUrl).then((copy) => {
            if (scanSeqRef.current !== seq) return
            setMsg(copy.rrr ? `Receipt archived for RRR ${copy.rrr}.` : 'Receipt archived locally. This QR link does not expose an RRR for report matching.')
            if (copy.contentType === 'application/pdf') {
              void apiArchivedReceiptUrl(copy.id).then((blobUrl) => {
                if (scanSeqRef.current === seq) setLiveReceiptUrl(blobUrl)
                else URL.revokeObjectURL(blobUrl)
              }).catch((e: Error) => { if (scanSeqRef.current === seq) setMsg(`${e.message} The Remita link is still open above.`) })
            }
            if (copy.rrr) complete({ ...h, rrr: copy.rrr }, rec?.id)
          }).catch((e: Error) => { if (scanSeqRef.current === seq) setMsg(`${e.message} The Remita link is still open above.`) })
        }
        return
      }
      setMsg(h.url ? 'Scan stored, but no RRR could be read from this link.' : 'Scan stored, but no 12-digit RRR was found in it.')
      return
    }
    if (rec && rec.scan_count > 1) setMsg(`This RRR has now been scanned ${rec.scan_count} times.`); else setMsg('')
    complete(h, rec?.id)
  }

  const complete = (h: ScanHit, scanId?: string) => {
    if (!navigator.onLine) {
      saveQ([...readQ(), { ...h, scanId }])
      setMsg(`Offline: RRR ${h.rrr} is stored and will be verified when you reconnect.`)
      return
    }
    verify.mutate({ h, scanId })
  }

  const flush = async () => {
    if (flushingRef.current) return
    const q = readQ()
    if (!q.length) return
    flushingRef.current = true
    saveQ([])
    let last: VerifyOutcome | null = null
    let failed = 0
    try {
      for (const h of q) {
        try {
          const remote = apiEnabled ? await apiVerify(h.rrr, deviceIdRef.current) : undefined
          const r = verifyRRR(h.rrr, methodOf(h), remote ? { result: remote.result, payment: toPayment(remote, h.rrr) } : undefined)
          if ('error' in r) {
            failed++
            saveQ([...readQ(), h])
          } else {
            last = r
            if (h.scanId) setScanResult(h.scanId, r.request.result, r.docType, h.rrr)
          }
        } catch {
          failed++
          saveQ([...readQ(), h])
        }
      }
      if (last) { setOut(last); setView('receipt'); setLink('') }
      setMsg(failed ? `${q.length - failed} processed; ${failed} remain queued because verification could not complete.` : `${q.length} queued verification(s) processed.`)
    } finally {
      flushingRef.current = false
    }
  }
  useEffect(() => {
    const on = () => { setOnline(true); if (readQ().length) void flush() }
    const off = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  return (
    <>
      <PageHeader title="Scan & verify" sub="Scan the receipt or enter the RRR and the Remita receipt opens here." />
      {(!online || queue.length > 0) && (
        <div className="mb-4 flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <WifiOff className="size-4" />
          {online ? `${queue.length} verification(s) waiting in the offline queue.` : 'You are offline. Scans are stored in the offline queue.'}
          {online && queue.length > 0 && <Btn variant="ghost" className="ml-auto !py-1" onClick={flush}>Process now</Btn>}
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
        <Card className="h-fit p-5">
          <div className="mb-4 flex gap-1 rounded-lg bg-paper p-1">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm ${tab === t.id ? 'bg-white font-medium shadow-sm' : 'text-ink/60'}`}><t.icon className="size-4" />{t.label}</button>
            ))}
          </div>
          {tab === 'external' && <ExternalScanner onHit={handle} />}
          {tab === 'camera' && <CameraScanner onHit={handle} />}
          {tab === 'manual' && <ManualEntry onHit={handle} />}
        </Card>
        <div className="space-y-4">
          {msg && <p className="rounded-lg border border-line bg-white p-3 text-sm">{msg}</p>}
          {out ? (
            <div className="space-y-4">
              <ResultPanel o={out} />
              {out.payment?.status === 'SUCCESSFUL' && (
                <Card className="border-brand/40 p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1"><p className="font-medium">Give the payer a university receipt</p><p className="text-sm text-ink/60">Issue a verified receipt the payer can present when asked, instead of the Remita receipt.</p></div>
                    <Btn onClick={() => { const r = issueReceipt(out.request.rrr); if (r.ok) { setSlip(r.slip); setSlipMsg(r.reissued ? 'A receipt was already issued for this RRR. This is a reprint of the same receipt.' : 'Receipt issued.') } else setSlipMsg(r.error) }}><FilePlus2 className="size-4" />{slip ? 'Reprint receipt' : 'Generate receipt'}</Btn>
                  </div>
                  {slipMsg && <p className="mt-3 text-sm text-ink/70">{slipMsg}</p>}
                </Card>
              )}
              {slip && <IssuedReceiptDocument r={slip} />}
              <div className="flex gap-1 rounded-lg bg-paper p-1 text-sm print:hidden">
                <button onClick={() => setView('receipt')} className={`flex-1 rounded-md px-3 py-1.5 ${view === 'receipt' ? 'bg-white font-medium shadow-sm' : 'text-ink/60'}`}>Remita receipt</button>
                <button onClick={() => setView('portal')} className={`flex-1 rounded-md px-3 py-1.5 ${view === 'portal' ? 'bg-white font-medium shadow-sm' : 'text-ink/60'}`}>Remita portal page</button>
              </div>
              {view === 'portal'
                ? <RemitaOnlineReceipt url={link || secureUrl(remitaUrlFor(out.request.rrr))} rrr={out.request.rrr} />
                : apiEnabled
                  ? <RemitaReceiptPdf rrr={out.request.rrr} fallback={out.payment ? <ReceiptDocument p={out.payment} /> : undefined} />
                  : out.payment
                    ? <div className="space-y-2">
                        <p className="rounded-lg border border-line bg-white p-3 text-sm text-ink/70">This is the receipt laid out as Remita prints it. <a href={remitaPdfUrl(out.request.rrr)} target="_blank" rel="noopener noreferrer" className="font-medium text-brand underline">Open the official PDF on remita.net</a>. Link the backend (see start.md) to show that PDF here.</p>
                        <ReceiptDocument p={out.payment} />
                      </div>
                    : <Card className="p-5 text-sm text-ink/60">No saved copy of this receipt exists. <a href={remitaPdfUrl(out.request.rrr)} target="_blank" rel="noopener noreferrer" className="font-medium text-brand underline">Open the official receipt on remita.net</a>, or use the Remita portal page tab.</Card>}
            </div>
          ) : liveReceiptUrl ? <RemitaOnlineReceipt url={liveReceiptUrl} sourceUrl={liveReceiptSourceUrl} rrr="Scanned Remita receipt" /> : slip ? <IssuedReceiptDocument r={slip} /> : <Card className="flex min-h-64 flex-col items-center justify-center gap-2 p-8 text-sm text-ink/50"><Badge>Waiting for scan</Badge>The Remita receipt will appear here.</Card>}
        </div>
      </div>
      <Card className="mt-4">
        <div className="flex items-center justify-between p-5 pb-0"><h2 className="font-medium">Issued receipts</h2><span className="text-xs text-ink/50">{s.slips.length} issued</span></div>
        <Table head={['Receipt no.', 'RRR', 'Payer', 'Issued by', 'Issued', '']} empty={!s.slips.length}>
          {s.slips.slice(0, 10).map((x) => (
            <tr key={x.id}><Td mono>{x.serial}</Td><Td mono>{x.rrr}</Td><Td>{x.payer_name}</Td><Td>{x.issued_by.name}</Td><Td className="whitespace-nowrap text-ink/60">{fmtDate(x.issued_at)}</Td>
              <Td><Btn variant="ghost" className="!px-2 !py-1 text-xs" onClick={() => { setSlip(x); setSlipMsg(''); setOut(null); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>View</Btn></Td></tr>
          ))}
        </Table>
      </Card>
      <Card className="mt-4">
        <div className="flex items-center justify-between p-5 pb-0"><h2 className="font-medium">Scan log</h2><span className="text-xs text-ink/50">{s.scans.length} scans stored</span></div>
        <Table head={['Time', 'Source', 'RRR / content', 'Scanned by', 'Times scanned', 'Result']} empty={!s.scans.length}>
          {s.scans.slice(0, 15).map((x) => (
            <tr key={x.id}>
              <Td className="whitespace-nowrap text-ink/60">{fmtDate(x.scanned_at)}</Td>
              <Td>{x.source === 'EXTERNAL' ? 'Scanner' : x.source === 'UPLOAD' ? 'Upload' : x.source === 'CAMERA' ? 'Camera' : 'Manual'}{x.file_name && <span className="block max-w-32 truncate text-xs text-ink/50">{x.file_name}</span>}</Td>
              <Td mono>{x.rrr ?? <span className="block max-w-48 truncate text-ink/50">{x.url || x.raw}</span>}{x.doc_type && x.doc_type !== 'UNKNOWN' && <Badge tone="blue">{x.doc_type}</Badge>}</Td>
              <Td>{fullName(s.users.find((u) => u.id === x.operator_id))}</Td>
              <Td>{x.scan_count > 1 ? <Badge tone="amber">{x.scan_count}x</Badge> : '1'}</Td>
              <Td><Badge tone={x.result === 'UNREADABLE' ? 'red' : x.result === 'UNVERIFIED' ? 'amber' : x.result === 'QUEUED' ? 'blue' : resultTone(x.result)}>{x.result === 'UNVERIFIED' ? 'PENDING' : x.result}</Badge></Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  )
}
