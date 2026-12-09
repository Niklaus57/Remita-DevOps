import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { channel } from '../logging/winston.config'

const auditLog = channel('audit')

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}
  async record(userId: string | null, action: string, module: string, ipAddress: string) {
    auditLog.info({ userId, action, module, ipAddress })
    await this.prisma.auditLog.create({ data: { userId, action, module, ipAddress } })
  }
}
