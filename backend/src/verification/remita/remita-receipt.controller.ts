import { BadRequestException, Body, Controller, Get, Header, NotFoundException, Param, Post, StreamableFile, UseGuards } from '@nestjs/common'
import { IsUrl } from 'class-validator'
import { JwtAuthGuard } from '../../auth/jwt-auth.guard'
import { RolesGuard } from '../../auth/roles.guard'
import { Roles } from '../../auth/roles.decorator'
import { Role } from '../../auth/roles'
import { RemitaService } from './remita.service'
import { RRR_REGEX } from './remita.constants'

class CaptureReceiptDto { @IsUrl({ require_protocol: true }) url: string }

/** Serves the receipt exactly as the Remita portal prints it, so the front end can show it inside the software. */
@Controller('remita')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RemitaReceiptController {
  constructor(private remita: RemitaService) {}

  @Get('receipt/:rrr')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR, Role.OPERATOR)
  @Header('Content-Type', 'application/pdf')
  @Header('Content-Disposition', 'inline; filename="remita-receipt.pdf"')
  @Header('Cache-Control', 'private, max-age=300')
  async receipt(@Param('rrr') rrr: string) {
    if (!RRR_REGEX.test(rrr)) throw new NotFoundException('An RRR must be exactly 12 digits.')
    const pdf = await this.remita.getReceiptPdf(rrr).catch(() => null)
    if (!pdf) throw new NotFoundException('Remita has no receipt for this RRR.')
    return new StreamableFile(pdf)
  }

  @Post('capture')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR, Role.OPERATOR)
  async capture(@Body() d: CaptureReceiptDto) {
    let url: URL
    try { url = new URL(d.url) } catch { throw new BadRequestException('A valid Remita receipt URL is required.') }
    if (url.protocol !== 'https:' || url.hostname !== 'receipt.remita.net' || (url.port && url.port !== '443') || !/^\/rrr\/view\/[A-Za-z0-9+/_=-]+\/?$/.test(url.pathname)) {
      throw new BadRequestException('Only current receipt.remita.net QR links can be archived.')
    }
    const copy = await this.remita.captureScannedUrl(url.toString())
    if (!copy) throw new NotFoundException('Remita did not return a receipt for this QR URL.')
    return copy
  }

  @Get('copies')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR, Role.AUDITOR, Role.OPERATOR)
  copies() { return this.remita.listReceiptCopies() }

  @Get('copy/:id')
  @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR, Role.AUDITOR, Role.OPERATOR)
  async archivedCopy(@Param('id') id: string) {
    const copy = await this.remita.getReceiptCopy(id)
    if (!copy) throw new NotFoundException('Archived receipt not found.')
    return new StreamableFile(Buffer.from(copy.receiptData), { type: copy.contentType, disposition: 'inline' })
  }
}
