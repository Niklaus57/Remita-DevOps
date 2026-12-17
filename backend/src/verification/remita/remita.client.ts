import { Injectable } from '@nestjs/common'
import { createHash } from 'crypto'
import { REMITA_LEGACY_RECEIPT_PDF_PATH, REMITA_RECEIPT_PDF_PATH, REMITA_STATUS_PATH } from './remita.constants'
import { RemitaStatusResponse } from './remita.dto'

@Injectable()
export class RemitaClient {
  private base = process.env.REMITA_BASE_URL ?? 'https://login.remita.net'
  private merchantId = process.env.REMITA_MERCHANT_ID ?? ''
  private apiKey = process.env.REMITA_API_KEY ?? ''

  receiptUrl(rrr: string) { return this.base + REMITA_RECEIPT_PDF_PATH(rrr) }

  async fetchReceiptUrl(url: string): Promise<{ data: Buffer; contentType: string } | null> {
    let parsed = new URL(url)
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'receipt.remita.net' || (parsed.port && parsed.port !== '443') || !/^\/rrr\/view\/[A-Za-z0-9+/_=-]+\/?$/.test(parsed.pathname)) {
      throw new Error('Unsupported Remita receipt URL.')
    }
    let res: Response | null = null
    for (let redirects = 0; redirects <= 3; redirects++) {
      res = await fetch(parsed, { headers: { Accept: 'application/pdf, text/html, application/json' }, redirect: 'manual', signal: AbortSignal.timeout(15_000) })
      if (res.status < 300 || res.status >= 400) break
      const location = res.headers.get('location')
      if (!location || redirects === 3) return null
      parsed = new URL(location, parsed)
      if (parsed.protocol !== 'https:' || !['receipt.remita.net', 'login.remita.net'].includes(parsed.hostname) || (parsed.port && parsed.port !== '443')) {
        throw new Error('Remita redirected the receipt to an unsupported host.')
      }
    }
    if (!res) return null
    if (!res.ok) return null
    const contentType = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
    if (!['application/pdf', 'text/html', 'application/json'].includes(contentType)) return null
    const length = Number(res.headers.get('content-length') ?? 0)
    if (length > 20 * 1024 * 1024) throw new Error('Remita receipt is larger than 20 MB.')
    const data = Buffer.from(await res.arrayBuffer())
    if (data.byteLength > 20 * 1024 * 1024) throw new Error('Remita receipt is larger than 20 MB.')
    return { data, contentType }
  }

  /** Downloads the official Remita receipt PDF. Remita blocks framing and CORS, so only a server can fetch it. */
  async receiptPdf(rrr: string): Promise<Buffer | null> {
    for (const path of [REMITA_RECEIPT_PDF_PATH(rrr), REMITA_LEGACY_RECEIPT_PDF_PATH(rrr)]) {
      try {
        const res = await fetch(this.base + path, { headers: { Accept: 'application/pdf' }, signal: AbortSignal.timeout(15_000) })
        if (res.ok && (res.headers.get('content-type') ?? '').toLowerCase().includes('application/pdf')) {
          return Buffer.from(await res.arrayBuffer())
        }
      } catch { /* try the legacy endpoint if the current receipt route is unavailable */ }
    }
    return null
  }

  async status(rrr: string): Promise<RemitaStatusResponse> {
    if (!this.merchantId || !this.apiKey) throw new Error('Remita API credentials are not configured.')
    const hash = createHash('sha512').update(rrr + this.apiKey + this.merchantId).digest('hex')
    const res = await fetch(this.base + REMITA_STATUS_PATH(this.merchantId, rrr, hash), {
      headers: { 'Content-Type': 'application/json', Authorization: `remitaConsumerKey=${this.merchantId},remitaConsumerToken=${hash}` },
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) throw new Error(`Remita responded ${res.status}`)
    return res.json()
  }
}
