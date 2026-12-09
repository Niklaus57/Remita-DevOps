'use client'

import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, ExternalLink, Loader2 } from 'lucide-react'
import { apiReceiptPdf } from '@/lib/api'
import { remitaPdfUrl } from '@/lib/engine'

/**
 * The receipt as the Remita portal prints it, shown inside the software. The backend fetches Remita's PDF
 * (Remita blocks other sites from framing or reading it), and TanStack Query caches it per RRR.
 */
export default function RemitaReceiptPdf({ rrr, fallback }: { rrr: string; fallback?: React.ReactNode }) {
  const q = useQuery({
    queryKey: ['remita-receipt-pdf', rrr],
    queryFn: async () => URL.createObjectURL(await apiReceiptPdf(rrr)),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const url = q.data
  // free the blob address when this receipt is replaced or closed
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-ink/50">Remita receipt · as printed on the Remita portal</p>
        <div className="flex gap-3 text-xs font-medium text-brand">
          {url && <a href={url} download={`remita-receipt-${rrr}.pdf`} className="inline-flex items-center gap-1 underline"><Download className="size-3.5" />Download</a>}
          <a href={remitaPdfUrl(rrr)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline"><ExternalLink className="size-3.5" />Open on remita.net</a>
        </div>
      </div>
      {q.isPending && <div className="flex h-40 items-center justify-center gap-2 rounded-xl border border-line bg-white text-sm text-ink/50"><Loader2 className="size-4 animate-spin" />Getting the receipt for {rrr} from Remita…</div>}
      {q.isError && (
        <div className="space-y-3">
          <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{(q.error as Error).message} {fallback ? 'The software\'s saved copy is shown below.' : ''}</p>
          {fallback}
        </div>
      )}
      {url && <iframe src={url} title={`Remita receipt for RRR ${rrr}`} className="h-[1100px] w-full rounded-xl border border-stone-300 bg-white" />}
    </div>
  )
}
