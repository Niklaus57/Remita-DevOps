import { BadRequestException, Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { AuditService } from '../audit/audit.service'
import { RemitaService } from './remita/remita.service'
import { RRR_REGEX } from './remita/remita.constants'

@Injectable()
export class VerificationService {
  constructor(
    private prisma: PrismaService, private remita: RemitaService, private audit: AuditService,
  ) {}

  /** Refreshes the Remita record, saves its receipt PDF locally, then records this verification. */
  async verify(rrr: string, userId: string, deviceId: string, ip: string) {
    if (!RRR_REGEX.test(rrr)) throw new BadRequestException('An RRR must be exactly 12 digits.')
    let payment = await this.prisma.payment.findUnique({ where: { rrr } })
    let liveLookupSucceeded = false
    try { payment = await this.remita.lookup(rrr); liveLookupSucceeded = true } catch { /* keep the last saved receipt available during a Remita outage */ }
    // A cached successful payment is useful context, but cannot confirm a fresh check while Remita is unavailable.
    const result = !liveLookupSucceeded ? 'UNCONFIRMED' : !payment ? 'UNCONFIRMED' : payment.status === 'SUCCESSFUL' ? 'VALID' : 'NOT_PAID'
    await this.prisma.verificationRequest.create({ data: { rrr, operatorId: userId, deviceId, result } })
    await this.audit.record(userId, `Verified RRR ${rrr} -> ${result}`, 'VERIFICATION', ip)
    return { result, payment }
  }

  history(rrr?: string) {
    return this.prisma.verificationRequest.findMany({ where: rrr ? { rrr } : {}, orderBy: { verificationTime: 'desc' }, take: 200 })
  }
}
