import { Body, Controller, Get, Ip, Param, Patch, Req, UseGuards } from '@nestjs/common'
import { IsArray, IsEmail, IsEnum, IsOptional, IsString, Matches } from 'class-validator'
import { PrismaService } from '../prisma/prisma.service'
import { AuditService } from '../audit/audit.service'
import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { RolesGuard } from '../auth/roles.guard'
import { Roles } from '../auth/roles.decorator'
import { Role } from '../auth/roles'

class DetailsDto { @IsOptional() @Matches(/^[a-z0-9][a-z0-9._-]{2,29}$/i) username?: string; @IsOptional() @IsString() firstname?: string; @IsOptional() @IsString() lastname?: string; @IsOptional() @IsEmail() email?: string }
class AccessDto { @IsEnum(Role) role: Role; @IsArray() @IsString({ each: true }) permissions: string[] }
const safe = { id: true, username: true, firstname: true, lastname: true, email: true, role: true, permissions: true, status: true }

/** Only the Super Admin edits user details, roles and permissions, for every user including themselves. */
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPER_ADMIN)
export class UsersController {
  constructor(private prisma: PrismaService, private audit: AuditService) {}
  @Get() list() { return this.prisma.user.findMany({ select: safe }) }
  @Patch(':id/details') async details(@Param('id') id: string, @Body() d: DetailsDto, @Req() r: any, @Ip() ip: string) {
    await this.audit.record(r.user.id, `Edited details of user ${id}`, 'USERS', ip)
    return this.prisma.user.update({ where: { id }, data: { ...d, username: d.username?.toLowerCase() }, select: safe })
  }
  @Patch(':id/access') async access(@Param('id') id: string, @Body() d: AccessDto, @Req() r: any, @Ip() ip: string) {
    await this.audit.record(r.user.id, `Set user ${id} to ${d.role} [${d.permissions.join(',')}]`, 'USERS', ip)
    return this.prisma.user.update({ where: { id }, data: d, select: safe })
  }
}
