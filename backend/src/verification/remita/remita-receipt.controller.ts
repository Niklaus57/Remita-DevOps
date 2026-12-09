import { Controller, Get, Header, NotFoundException, Param, StreamableFile, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../../auth/jwt-auth.guard'
import { RolesGuard } from '../../auth/roles.guard'
import { Roles } from '../../auth/roles.decorator'
import { Role } from '../../auth/roles'
import { RemitaClient } from './remita.client'
import { RRR_REGEX } from './remita.constants'

/** Serves the receipt exactly as the Remita portal prints it, so the front end can show it inside the software. */
@Controller('remita')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RemitaReceiptController {
  constructor(private remita: RemitaClient) {}

  @Get('receipt/:rrr')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR, Role.OPERATOR)
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'inline; filename="remita-receipt.pdf"')
  @Header('Cache-Control', 'private, max-age=300')
  async receipt(@Param('rrr') rrr: string) {
    if (!RRR_REGEX.test(rrr)) throw new NotFoundException('An RRR must be exactly 12 digits.')
    const pdf = await this.remita.receiptPdf(rrr).catch(() => null)
    if (!pdf) throw new NotFoundException('Remita has no receipt for this RRR.')
    return new StreamableFile(pdf)
  }
}
