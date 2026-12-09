import { Injectable } from '@nestjs/common'
import { createHash } from 'crypto'
import { REMITA_RECEIPT_PDF_PATH, REMITA_STATUS_PATH } from './remita.constants'
import { RemitaStatusResponse } from './remita.dto'

@Injectable()
export class RemitaClient {
  private base = process.env.REMITA_BASE_URL ?? 'https://login.remita.net'
  private merchantId = process.env.REMITA_MERCHANT_ID ?? ''
  private apiKey = process.env.REMITA_API_KEY ?? ''

  /** Downloads the official Remita receipt PDF. Remita blocks framing and CORS, so only a server can fetch it. */
  async receiptPdf(rrr: string): Promise<Buffer | null> {
    const res = await fetch(this.base + REMITA_RECEIPT_PDF_PATH(rrr), { headers: { Accept: 'application/pdf' } })
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('application/pdf')) return null
    return Buffer.from(await res.arrayBuffer())
  }

  async status(rrr: string): Promise<RemitaStatusResponse> {
    const hash = createHash('sha512').update(rrr + this.apiKey + this.merchantId).digest('hex')
    const res = await fetch(this.base + REMITA_STATUS_PATH(this.merchantId, rrr, hash), {
      headers: { 'Content-Type': 'application/json', Authorization: `remitaConsumerKey=${this.merchantId},remitaConsumerToken=${hash}` },
    })
    if (!res.ok) throw new Error(`Remita responded ${res.status}`)
    return res.json()
  }
}
