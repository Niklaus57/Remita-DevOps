import { Inject, Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { Worker } from 'bullmq'
import IORedis from 'ioredis'
import { REDIS } from '../queue/queue.module'
import { PrismaService } from '../prisma/prisma.service'
import { AuditService } from '../audit/audit.service'

@Injectable()
export class WebhooksProcessor implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker
  constructor(@Inject(REDIS) private redis: IORedis, private prisma: PrismaService, private audit: AuditService) {}
  onModuleInit() {
    this.worker = new Worker('webhook-queue', async (job) => {
      const { rrr, amount, payerName } = job.data
      const status = job.name === 'refund' ? 'REFUNDED' : 'SUCCESSFUL'
      await this.prisma.payment.upsert({
        where: { rrr },
        update: { status, amount, paymentDate: new Date() },
        create: { rrr, amount, payerName: payerName ?? 'Unknown payer', paymentChannel: 'Webhook', status, paymentDate: new Date() },
      })
      await this.audit.record(null, `Webhook ${job.name} for RRR ${rrr}`, 'WEBHOOK', 'remita')
    }, { connection: this.redis })
  }
  onModuleDestroy() { return this.worker?.close() }
}
