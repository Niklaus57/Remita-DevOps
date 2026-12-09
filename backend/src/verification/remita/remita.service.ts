import { Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { RemitaClient } from './remita.client'

/** RRR verification, transaction lookup and payment confirmation against Remita, cached in `payments`. */
@Injectable()
export class RemitaService {
  constructor(private client: RemitaClient, private prisma: PrismaService) {}

  async lookup(rrr: string) {
    const r = await this.client.status(rrr)
    const paid = r.status === '00' || r.status === '01'
    return this.prisma.payment.upsert({
      where: { rrr },
      update: { status: paid ? 'SUCCESSFUL' : 'PENDING', payload: r as any },
      create: {
        rrr, amount: r.amount ?? 0, payerName: r.payerName ?? 'Unknown', paymentChannel: r.channel ?? 'Remita',
        status: paid ? 'SUCCESSFUL' : 'PENDING', paymentDate: r.paymentDate ? new Date(r.paymentDate) : null, payload: r as any,
      },
    })
  }
}
