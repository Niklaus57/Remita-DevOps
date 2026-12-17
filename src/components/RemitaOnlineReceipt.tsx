'use client'

import { useEffect, useState } from 'react'
import { ExternalLink, Loader2 } from 'lucide-react'

/**
 * The live receipt page from Remita, shown inside the software. It is the page Remita itself serves for
 * this RRR, so it matches what the payer sees on remita.net (receipt when paid, invoice when unpaid).
 */
export default function RemitaOnlineReceipt({ url, rrr, sourceUrl }: { url: string; rrr: string; sourceUrl?: string }) {
  const [loaded, setLoaded] = useState(false)
  useEffect(() => setLoaded(false), [url])
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-ink/50">Remita online receipt · live from remita.net</p>
        <a href={sourceUrl ?? url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-brand underline"><ExternalLink className="size-3.5" />Open in a new tab (print or save PDF)</a>
      </div>
      <div className="relative overflow-hidden rounded-xl border border-stone-300 bg-white">
        {!loaded && <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-ink/50"><Loader2 className="size-4 animate-spin" />Loading the receipt for {rrr} from Remita…</div>}
        <iframe
          key={url}
          src={url}
          title={`Remita receipt for RRR ${rrr}`}
          onLoad={() => setLoaded(true)}
          sandbox={url.startsWith('blob:') ? undefined : 'allow-scripts allow-same-origin allow-forms allow-popups allow-downloads'}
          className="relative h-[1100px] w-full bg-white"
        />
      </div>
      <p className="mt-2 text-xs text-ink/50">If the page stays blank, your network may be blocking remita.net. Use the link above.</p>
    </div>
  )
}
