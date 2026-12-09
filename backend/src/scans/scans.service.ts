import { Injectable } from '@nestjs/common'
import { ScanSource } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class ScansService {
  constructor(private prisma: PrismaService) {}
  /** Stores the scanned QR code (invoice or receipt) and the account that scanned it. */
  record(d: { raw: string; rrr?: string; url?: string; source: ScanSource; deviceId: string }, userId: string) {
    return this.prisma.scan.create({ data: { ...d, scannedById: userId } })
  }
  async list(rrr?: string) {
    const scans = await this.prisma.scan.findMany({ where: rrr ? { rrr } : {}, orderBy: { scannedAt: 'desc' }, take: 200, include: { scannedBy: { select: { username: true, firstname: true, lastname: true, email: true } } } })
    return scans
  }
}
