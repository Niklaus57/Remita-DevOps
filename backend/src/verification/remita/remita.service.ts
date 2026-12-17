import { Injectable } from '@nestjs/common'
import { createHash } from 'crypto'
import { PrismaService } from '../../prisma/prisma.service'
import { RemitaClient } from './remita.client'

/** RRR verification, transaction lookup and payment confirmation against Remita, cached in `payments`. */
@Injectable()
export class RemitaService {
  constructor(private client: RemitaClient, private prisma: PrismaService) {}

  async lookup(rrr: string) {
    const r = await this.client.status(rrr)
    const paid = r.status === '00' || r.status === '01'
    const knownStatus = paid || r.status === '02' || r.status === '021' || r.amount !== undefined
    if (!knownStatus) return null
    const status = paid ? 'SUCCESSFUL' : r.status === '02' ? 'FAILED' : 'PENDING'
    const parsedDate = r.paymentDate ? new Date(r.paymentDate) : null
    const paymentDate = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : null
    const receiptPdf = paid ? await this.client.receiptPdf(rrr) : null
    return this.prisma.payment.upsert({
      where: { rrr },
      update: {
        status,
        verified: paid,
        payload: r as any,
        amount: r.amount,
        payerName: r.payerName,
        paymentChannel: r.channel,
        paymentDate: paymentDate ?? undefined,
      },
      create: {
        rrr,
        amount: r.amount ?? 0,
        payerName: r.payerName ?? 'Unknown',
        paymentChannel: r.channel ?? 'Remita',
        status,
        verified: paid,
        paymentDate,
        payload: r as any,
      },
    })
      .then(async (payment) => {
        if (receiptPdf) await this.saveReceiptCopy(rrr, receiptPdf, this.client.receiptUrl(rrr), 'application/pdf')
        return payment
      })
  }

  private saveReceiptCopy(rrr: string | null, receiptData: Buffer, sourceUrl: string, contentType: string) {
    const id = rrr ? `rrr:${rrr}` : createHash('sha256').update(sourceUrl).digest('hex')
    return this.prisma.receiptCopy.upsert({
      where: { id },
      update: { rrr, receiptData, sourceUrl, contentType, capturedAt: new Date() },
      create: { id, rrr, receiptData, sourceUrl, contentType },
    })
  }

  async captureScannedUrl(url: string) {
    const copy = await this.client.fetchReceiptUrl(url)
    if (!copy) return null
    const text = copy.contentType === 'application/pdf' ? '' : copy.data.toString('utf8')
    const match = text.match(/(?:rrr|retrieval\s*reference)[^\d]{0,80}(\d{4})[-\s]?(\d{4})[-\s]?(\d{4})/i)
    const rrr = match ? match[1] + match[2] + match[3] : null
    const saved = await this.saveReceiptCopy(rrr, copy.data, url, copy.contentType)
    return { id: saved.id, rrr, contentType: copy.contentType }
  }

  async getReceiptPdf(rrr: string): Promise<Buffer | null> {
    const saved = await this.prisma.receiptCopy.findFirst({ where: { rrr, contentType: 'application/pdf' }, orderBy: { capturedAt: 'desc' }, select: { receiptData: true } })
    if (saved?.receiptData) return Buffer.from(saved.receiptData)
    const receiptPdf = await this.client.receiptPdf(rrr)
    if (receiptPdf) await this.saveReceiptCopy(rrr, receiptPdf, this.client.receiptUrl(rrr), 'application/pdf')
    return receiptPdf
  }

  getReceiptCopy(id: string) {
    return this.prisma.receiptCopy.findUnique({ where: { id } })
  }

  listReceiptCopies() {
    return this.prisma.receiptCopy.findMany({
      select: { id: true, rrr: true, contentType: true, sourceUrl: true, capturedAt: true },
      orderBy: { capturedAt: 'desc' },
      take: 1000,
    })
  }
}
