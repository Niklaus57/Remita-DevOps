import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Req, UseGuards } from '@nestjs/common'
import { IsString } from 'class-validator'
import { randomBytes } from 'crypto'
import { PrismaService } from '../prisma/prisma.service'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { RolesGuard } from '../auth/roles.guard'
import { Roles } from '../auth/roles.decorator'
import { Role } from '../auth/roles'

class IssueDto { @IsString() rrr: string; @IsString() deviceId: string }
const serial = () => `RV-${new Date().getFullYear()}-${randomBytes(4).toString('hex').slice(0, 6).toUpperCase()}`

@Controller('receipts')
export class ReceiptsController {
  constructor(private prisma: PrismaService) {}

  /** Operator issues the payer a university receipt after a successful verification. One per RRR; asking again is a reprint. */
  @Post() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR, Role.OPERATOR)
  async issue(@Body() d: IssueDto, @Req() r: any) {
    const payment = await this.prisma.payment.findUnique({ where: { rrr: d.rrr } })
    if (!payment || payment.status !== 'SUCCESSFUL') throw new BadRequestException('Payment is not confirmed.')
    const existing = await this.prisma.issuedReceipt.findFirst({ where: { rrr: d.rrr, revoked: false } })
    if (existing) return this.prisma.issuedReceipt.update({ where: { id: existing.id }, data: { reprints: { increment: 1 } } })
    return this.prisma.issuedReceipt.create({ data: { serial: serial(), rrr: d.rrr, payerName: payment.payerName, amount: payment.amount, issuedById: r.user.id, deviceId: d.deviceId } })
  }

  /** Public: anyone holding the receipt can confirm it was issued. */
  @Get(':serial') async check(@Param('serial') s: string) {
    const x = await this.prisma.issuedReceipt.findUnique({ where: { serial: s.toUpperCase() } })
    if (!x) throw new NotFoundException('Receipt not found')
    return x
  }
}
