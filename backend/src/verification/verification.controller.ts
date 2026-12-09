import { Body, Controller, Get, Ip, Post, Query, Req, UseGuards } from '@nestjs/common'
import { IsString } from 'class-validator'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { RolesGuard } from '../auth/roles.guard'
import { Roles } from '../auth/roles.decorator'
import { Role } from '../auth/roles'
import { VerificationService } from './verification.service'

class VerifyDto { @IsString() rrr: string; @IsString() deviceId: string }

@Controller('verify')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VerificationController {
  constructor(private svc: VerificationService) {}
  @Post() @Roles(Role.SUPER_ADMIN, Role.ADMIN, Role.SUPERVISOR, Role.OPERATOR)
  verify(@Body() d: VerifyDto, @Req() r: any, @Ip() ip: string) { return this.svc.verify(d.rrr, r.user.id, d.deviceId, ip) }
  @Get('history') history(@Query('rrr') rrr?: string) { return this.svc.history(rrr) }
}
