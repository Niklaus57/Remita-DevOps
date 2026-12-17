'use client'

import { useEffect, useRef, useState } from 'react'
import { Camera, Usb, Search } from 'lucide-react'
import { parseScanPayload, isRemitaUrl, useStore, type DocType } from '@/lib/engine'
import { Html5Qrcode } from 'html5-qrcode'
import { Btn, Field, Input } from './common'

/** raw is exactly what was read; rrr is empty when no RRR could be found. */
export interface ScanHit { raw: string; rrr: string; amount?: number; url: string; docType: DocType; source: 'EXTERNAL' | 'UPLOAD' | 'MANUAL' | 'CAMERA'; fileName?: string }
const parsePayload = parseScanPayload

/**
 * External USB / Bluetooth scanners act as a keyboard: they type the decoded
 * payload quickly and usually finish with Enter. This field keeps focus so every
 * scan is captured, and auto-submits once a full RRR has arrived.
 */
export function ExternalScanner({ onHit }: { onHit: (h: ScanHit) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef<number>(0)
  const [val, setVal] = useState('')
  const [count, setCount] = useState(0)
  useEffect(() => {
    input.current?.focus()
    // When the user returns to this window, the field takes focus again unless they are typing elsewhere.
    const refocus = () => { if (!document.activeElement || document.activeElement === document.body || document.activeElement === input.current) input.current?.focus() }
    window.addEventListener('focus', refocus)
    document.addEventListener('visibilitychange', refocus)
    return () => { window.clearTimeout(timer.current); window.removeEventListener('focus', refocus); document.removeEventListener('visibilitychange', refocus) }
  }, [])
  const submit = (text: string) => {
    window.clearTimeout(timer.current)
    if (!text.trim()) return
    setVal('')
    setCount((c) => c + 1)
    onHit({ raw: text, ...parsePayload(text), source: 'EXTERNAL' })
    input.current?.focus()
  }
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-4 rounded-lg border border-dashed border-brand/40 bg-paper p-6 text-center">
      <Usb className="size-10 text-brand" />
      <div>
        <p className="font-medium">External scanner ready</p>
        <p className="text-sm text-ink/60">Scan a Remita receipt or invoice QR code. It is stored automatically (no Enter key) and the receipt opens here.</p>
      </div>
      <input
        ref={input}
        value={val}
        autoComplete="off"
        spellCheck={false}
        onBlur={() => setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) input.current?.focus() }, 50)}
        onChange={(e) => {
          const v = e.target.value
          setVal(v)
          window.clearTimeout(timer.current)
          // A scanner types the whole code in a burst; submit as soon as typing pauses. No Enter needed.
          if (v.trim()) timer.current = window.setTimeout(() => submit(v), 250)
        }}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit(val) } }}
        placeholder="Waiting for scan…"
        aria-label="External scanner input"
        className="w-full max-w-xs rounded-lg border border-line bg-white px-3 py-2 text-center font-mono text-sm focus:border-brand focus:ring-2 focus:ring-brand/20"
      />
      <p className="text-xs text-ink/50">{count} scan(s) this session · keep this field focused</p>
    </div>
  )
}

/** An RRR as printed on the receipt (2802-8027-7080) or 12 plain digits. */
const RRR_TEXT = /(?<!\d)(\d{4})[-\s–]?(\d{4})[-\s–]?(\d{4})(?!\d)/
const MOBILE = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

type OcrWorker = { recognize: (i: HTMLCanvasElement) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown>; setParameters: (p: Record<string, string>) => Promise<unknown> }

interface Cam { deviceId: string; label: string }
/** Phone-as-webcam apps register as ordinary camera devices with these names. */
const PHONE_CAM = /camo|iriun|droidcam|epoccam|ivcam|phone link|mobile connected|continuity|iphone|android/i
const phoneApp = (label: string) => (/camo/i.test(label) ? 'Camo' : /iriun/i.test(label) ? 'Iriun Webcam' : /droidcam/i.test(label) ? 'DroidCam' : label)

/** Which camera or app to link, based on what this device actually offers. */
function CameraAdvice({ cams, width, running, onRefresh }: { cams: Cam[]; width: number; running: boolean; onRefresh: () => void }) {
  const lowRes = running && width > 0 && width < 1280
  const phone = cams.find((c) => PHONE_CAM.test(c.label))
  return (
    <div className="mt-4 rounded-lg border border-line bg-paper p-4 text-sm">
      <p className="mb-2 font-medium">Using a phone camera</p>
      {lowRes && <p className="mb-2 rounded border border-amber-300 bg-amber-50 p-2 text-amber-900">This camera is only {width}px wide, which is too low to read small print reliably. Switch to a sharper camera or link a phone.</p>}
      {MOBILE ? (
        <p className="text-ink/70">You are on a phone: open this page in Chrome (Android) or Safari (iPhone), choose the rear camera above and hold the receipt flat and steady.</p>
      ) : phone ? (
        <p className="rounded border border-emerald-300 bg-emerald-50 p-2 text-emerald-900">{phoneApp(phone.label)} detected{!running && ' and ready: press Start camera'}.</p>
      ) : (
        <>
          <p className="text-ink/70">Link your phone as a webcam. It then appears in the camera list above.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-white p-3">
              <p className="font-medium">Camo</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-ink/70">
                <li>Install Camo on your phone and Camo Studio on this computer (reincubate.com/camo).</li>
                <li>Connect by USB cable or the same Wi-Fi and open both apps.</li>
                <li>Keep Camo Studio running, then press Refresh cameras.</li>
              </ol>
            </div>
            <div className="rounded-lg bg-white p-3">
              <p className="font-medium">Iriun Webcam</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-ink/70">
                <li>Install Iriun Webcam on your phone and the Iriun computer app (iriun.com).</li>
                <li>Connect by USB or the same Wi-Fi and open both apps.</li>
                <li>Press Refresh cameras, then choose "Iriun Webcam".</li>
              </ol>
            </div>
          </div>
          <p className="mt-3 text-ink/60">Also works: DroidCam, EpocCam, iVCam or Windows Phone Link. If the camera does not appear after installing, restart your browser.</p>
        </>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Btn variant="ghost" className="!py-1.5" onClick={onRefresh}>Refresh cameras</Btn>
        <span className="text-xs text-ink/50">Tips: mount the phone on a stand over the receipt, use good light, keep the QR code and RRR inside the frame. If the image is mirrored, turn off mirroring in the phone app. Close Zoom or Teams if they hold the camera.</span>
      </div>
      <p className="mt-3 text-ink/60">No camera at all? A USB document camera (for example IPEVO V4K) or a 1080p autofocus webcam also works, and the External scanner tab needs no camera.</p>
    </div>
  )
}

/** Crop the guide band, enlarge and convert to high-contrast grayscale so printed digits read cleanly. */
function prepare(v: HTMLVideoElement, band: boolean) {
  const sw = band ? v.videoWidth * 0.84 : v.videoWidth
  const sh = band ? v.videoHeight * 0.3 : v.videoHeight
  const sx = (v.videoWidth - sw) / 2
  const sy = (v.videoHeight - sh) / 2
  const scale = Math.min(2.5, 2200 / sw)
  const c = document.createElement('canvas')
  c.width = Math.round(sw * scale); c.height = Math.round(sh * scale)
  const g = c.getContext('2d')!
  g.drawImage(v, sx, sy, sw, sh, 0, 0, c.width, c.height)
  const img = g.getImageData(0, 0, c.width, c.height)
  for (let i = 0; i < img.data.length; i += 4) {
    const y = img.data[i] * 0.3 + img.data[i + 1] * 0.59 + img.data[i + 2] * 0.11
    const k = Math.max(0, Math.min(255, (y - 128) * 1.6 + 128))
    img.data[i] = img.data[i + 1] = img.data[i + 2] = k
  }
  g.putImageData(img, 0, 0)
  return c
}

/**
 * Camera capture for printed receipts: frame the RRR number inside the guide, take
 * one picture, and the number is read from it. The app then opens the actual receipt on Remita.
 */
export function CameraScanner({ onHit }: { onHit: (h: ScanHit) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const mounted = useRef(true)
  const [cams, setCams] = useState<Cam[]>([])
  const [camId, setCamId] = useState('')
  const [running, setRunning] = useState(false)
  const [width, setWidth] = useState(0)
  const [busy, setBusy] = useState(false)
  const [shot, setShot] = useState('')
  const [manual, setManual] = useState('')
  const [err, setErr] = useState('')

  const listCams = async () => {
    try {
      const d = (await navigator.mediaDevices.enumerateDevices()).filter((x) => x.kind === 'videoinput')
      setCams(d.map((x, i) => ({ deviceId: x.deviceId, label: x.label || `Camera ${i + 1}` })))
    } catch { setCams([]) }
  }
  useEffect(() => {
    void listCams()
    // plugging in a phone camera, or starting Camo/Iriun, changes the device list
    navigator.mediaDevices?.addEventListener?.('devicechange', listCams)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', listCams)
  }, [])
  /** Browsers hide camera names until permission is granted, so ask once and relist. */
  const refresh = async () => {
    setErr('')
    try { (await navigator.mediaDevices.getUserMedia({ video: true })).getTracks().forEach((t) => t.stop()) } catch { setErr('Allow camera access in the browser so camera names can be shown.') }
    await listCams()
  }

  const stop = () => {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    setRunning(false)
  }
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; stop() }
  }, [])

  const start = async (deviceId = camId) => {
    stop(); setErr(''); setShot('')
    if (!navigator.mediaDevices?.getUserMedia) { setErr('This browser cannot access a camera. Use Chrome or Safari over HTTPS.'); return }
    // Prefer a connected phone camera (Camo, Iriun...) on a desktop when none is chosen yet.
    if (!deviceId && !MOBILE) deviceId = cams.find((c) => PHONE_CAM.test(c.label))?.deviceId ?? ''
    const base = deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: 'environment' } }
    // Virtual cameras often reject resolution hints, so fall back to the plain device.
    const attempts: MediaStreamConstraints[] = [
      { video: { ...base, width: { ideal: 1920 }, height: { ideal: 1080 } } },
      { video: base },
      ...(deviceId ? [{ video: true } as MediaStreamConstraints] : []),
    ]
    let lastErr: unknown = null
    for (const c of attempts) {
      try { stream.current = await navigator.mediaDevices.getUserMedia(c); break } catch (e) { lastErr = e }
    }
    if (!mounted.current) { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; return }
    if (!stream.current) {
      const name = (lastErr as { name?: string } | null)?.name
      setErr(
        name === 'NotAllowedError' ? 'Camera permission was denied. Allow camera access in the browser address bar and try again.'
        : name === 'NotReadableError' ? 'The camera is in use by another app. Close Zoom, Teams or other camera apps and try again. For Camo or Iriun, make sure the phone app is connected.'
        : name === 'NotFoundError' ? 'No camera found. Connect your phone through Camo or Iriun, then press Refresh cameras.'
        : 'Camera unavailable. Use the External scanner or Manual entry tab.',
      )
      return
    }
    setCamId(stream.current.getVideoTracks()[0].getSettings().deviceId ?? deviceId)
    await listCams()
    setRunning(true)
    requestAnimationFrame(async () => {
      const v = video.current
      if (!v || !stream.current) return
      v.srcObject = stream.current
      await v.play().catch(() => {})
      setWidth(v.videoWidth)
    })
  }

  const proceed = (rrr: string, raw: string) => { stop(); setManual(''); onHit({ raw, rrr, url: '', docType: 'UNKNOWN', source: 'CAMERA' }) }

  const capture = async () => {
    const v = video.current
    if (!v || !v.videoWidth) { setErr('The camera is not ready yet. Wait a moment and try again.'); return }
    setBusy(true); setErr('')
    // 1) QR code on the receipt or invoice, decoded with html5-qrcode
    let qr: Html5Qrcode | null = null
    try {
      const full = document.createElement('canvas')
      full.width = v.videoWidth; full.height = v.videoHeight
      full.getContext('2d')?.drawImage(v, 0, 0)
      const blob = await new Promise<Blob | null>((r) => full.toBlob(r, 'image/jpeg', 0.9))
      if (blob) {
        qr = new Html5Qrcode('qr-file-decoder', false)
        const text = await qr.scanFile(new File([blob], 'snap.jpg', { type: 'image/jpeg' }), false)
        const hit = parsePayload(text)
        if (hit.rrr || (hit.url && isRemitaUrl(hit.url))) {
          stop()
          setBusy(false)
          onHit({ raw: text, rrr: hit.rrr, url: hit.url ?? '', docType: hit.docType, source: 'CAMERA' })
          return
        }
      }
    } catch { /* no QR code in the frame: fall back to reading the RRR digits */ } finally {
      try { qr?.clear() } catch {}
    }
    const band = prepare(v, true)
    setShot(band.toDataURL('image/jpeg', 0.7))
    let worker: OcrWorker | null = null
    try {
      const { createWorker } = await import('tesseract.js')
      const langPath = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/tessdata`
      worker = (await createWorker('eng', 1, { langPath, gzip: false })) as unknown as OcrWorker
      // 1) the RRR band as a single line of digits; 2) whole picture as a fallback
      await worker.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789- ' })
      let text = (await worker.recognize(band)).data.text
      let m = text.match(RRR_TEXT)
      if (!m) {
        await worker.setParameters({ tessedit_pageseg_mode: '11', tessedit_char_whitelist: '' })
        text = (await worker.recognize(prepare(v, false))).data.text
        m = text.match(RRR_TEXT)
      }
      if (m) proceed(m[1] + m[2] + m[3], m[0])
      else setErr('Could not read an RRR in that picture. Put the RRR number inside the frame, keep the camera steady and try again, or type it below.')
    } catch {
      setErr('Text recognition failed (offline?). Type the RRR below or use the Manual entry tab.')
    } finally { void worker?.terminate(); setBusy(false) }
  }

  const typed = manual.replace(/\D/g, '')
  return (
    <div>
      <div id="qr-file-decoder" className="hidden" />
      <div className="mb-3 flex gap-2">
        <select value={camId} onChange={(e) => { setCamId(e.target.value); if (running) void start(e.target.value) }} aria-label="Camera" className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-sm">
          {cams.length === 0 && <option value="">Default camera</option>}
          {cams.map((c) => <option key={c.deviceId} value={c.deviceId}>{c.label}{PHONE_CAM.test(c.label) ? ' (phone)' : ''}</option>)}
        </select>
        {running ? <Btn variant="ghost" onClick={stop}>Stop</Btn> : <Btn onClick={() => start()}><Camera className="size-4" />Start camera</Btn>}
      </div>
      <div className={`relative overflow-hidden rounded-lg bg-ink ${running ? '' : 'hidden'}`}>
        <video ref={video} playsInline muted onLoadedMetadata={(e) => setWidth(e.currentTarget.videoWidth)} className="w-full" />
        {/* guide band: only this strip is read */}
        <div className="pointer-events-none absolute inset-x-[8%] top-[35%] h-[30%] rounded-lg border-2 border-emerald-300 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
        <p className="pointer-events-none absolute inset-x-0 top-[66%] text-center text-xs text-white/90">Place the RRR number inside the frame</p>
      </div>
      {running && <Btn className="mt-3 w-full" loading={busy} onClick={capture}><Camera className="size-4" />{busy ? 'Reading RRR…' : 'Take picture of RRR'}</Btn>}
      {!running && (
        <div className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-paper p-4 text-center">
          <Camera className="size-10 text-brand" />
          <p className="text-sm text-ink/60">Point the camera at the RRR number on the receipt (like 2802-8027-7080), take a picture and the receipt opens here.</p>
        </div>
      )}
      {shot && <img src={shot} alt="Picture of the RRR that was read" className="mt-3 w-full rounded-lg border border-line" />}
      {err && <p className="mt-3 text-sm text-red-700">{err}</p>}
      {err && (
        <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (typed.length === 12) proceed(typed, typed) }}>
          <Input inputMode="numeric" placeholder="Type the 12-digit RRR" className="font-mono" value={manual} onChange={(e) => setManual(e.target.value)} />
          <Btn type="submit" disabled={typed.length !== 12}>Open receipt</Btn>
        </form>
      )}
      <CameraAdvice cams={cams} width={width} running={running} onRefresh={refresh} />
    </div>
  )
}

/** Fallback when a code is damaged or an RRR is given by phone. */
export function ManualEntry({ onHit }: { onHit: (h: ScanHit) => void }) {
  const s = useStore()
  const [rrr, setRrr] = useState('')
  const [err, setErr] = useState('')
  const ok = s.payments.filter((p) => p.status === 'SUCCESSFUL')
  const sample = [...ok.slice(0, 2), ...ok.filter((p) => p.rrr === '280280277080')].filter((p, idx, arr) => arr.findIndex((x) => x.id === p.id) === idx)
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = rrr.replace(/\D/g, '')
    if (clean.length !== 12) { setErr('An RRR must be exactly 12 digits.'); return }
    setErr('')
    onHit({ raw: clean, rrr: clean, url: '', docType: 'UNKNOWN', source: 'MANUAL' })
    setRrr('')
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Remita Retrieval Reference (12 digits)"><Input inputMode="numeric" maxLength={24} required placeholder="310007781234" className="font-mono" value={rrr} onChange={(e) => setRrr(e.target.value)} /></Field>
      {err && <p className="text-sm text-red-700">{err}</p>}
      <Btn type="submit" className="w-full"><Search className="size-4" />Verify</Btn>
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-ink/50">Try a sample RRR</p>
        <div className="mt-2 space-y-1">
          {sample.map((p) => <button type="button" key={p.id} onClick={() => { setRrr(p.rrr) }} className="block w-full rounded border border-line px-3 py-1.5 text-left font-mono text-xs hover:bg-paper">{p.rrr}</button>)}
        </div>
      </div>
    </form>
  )
}
