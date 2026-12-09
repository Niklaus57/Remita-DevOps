import { Controller, Get } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

/** Quick check for testers: GET /health returns ok when the API can reach PostgreSQL. */
@Controller('health')
export class HealthController {
  constructor(private prisma: PrismaService) {}
  @Get() async health() { await this.prisma.$queryRaw`SELECT 1`; return { status: 'ok', time: new Date().toISOString() } }
}
