import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common'
import { IsEnum, IsOptional, IsString } from 'class-validator'
import { ScanSource } from '@prisma/client'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { ScansService } from './scans.service'

class ScanDto {
  @IsString() raw: string
  @IsOptional() @IsString() rrr?: string
  @IsOptional() @IsString() url?: string
  @IsEnum(ScanSource) source: ScanSource
  @IsString() deviceId: string
}

@Controller('scans')
@UseGuards(JwtAuthGuard)
export class ScansController {
  constructor(private svc: ScansService) {}
  @Post() create(@Body() d: ScanDto, @Req() r: any) { return this.svc.record(d, r.user.id) }
  @Get() list(@Query('rrr') rrr?: string) { return this.svc.list(rrr) }
}
