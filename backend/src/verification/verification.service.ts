import { Inject, Injectable } from '@nestjs/common'
import { Queue } from 'bullmq'
import { PrismaService } from '../prisma/prisma.service'
import { AuditService } from '../audit/audit.service'
import { RemitaService } from './remita/remita.service'
import { RRR_REGEX } from './remita/remita.constants'
import { queueToken } from '../queue/queue.module'

@Injectable()
export class VerificationService {
  constructor(
    private prisma: PrismaService, private remita: RemitaService, private audit: AuditService,
    @Inject(queueToken('verification-queue')) private queue: Queue,
  ) {}

  /** Refreshes the Remita record, saves its receipt PDF locally, then records this verification. */
  async verify(rrr: string, userId: string, deviceId: string, ip: string) {
    if (!RRR_REGEX.test(rrr)) return { error: 'An RRR must be exactly 12 digits.' }
    let payment = await this.prisma.payment.findUnique({ where: { rrr } })
    try { payment = await this.remita.lookup(rrr) } catch { /* keep the last saved receipt available during a Remita outage */ }
    const result = !payment ? 'UNCONFIRMED' : payment.status === 'SUCCESSFUL' ? 'VALID' : 'NOT_PAID'
    await this.prisma.verificationRequest.create({ data: { rrr, operatorId: userId, deviceId, result } })
    await this.queue.add('verified', { rrr, userId, result })
    await this.audit.record(userId, `Verified RRR ${rrr} -> ${result}`, 'VERIFICATION', ip)
    return { result, payment }
  }

  history(rrr?: string) {
    return this.prisma.verificationRequest.findMany({ where: rrr ? { rrr } : {}, orderBy: { verificationTime: 'desc' }, take: 200 })
  }
}
