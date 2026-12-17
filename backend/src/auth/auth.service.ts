import { Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcrypt'
import { PrismaService } from '../prisma/prisma.service'
import { AuditService } from '../audit/audit.service'

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService, private audit: AuditService) {}

  async login(username: string, password: string, ip: string) {
    // usernames are stored in lower case, so sign-in is case-insensitive
    const user = await this.prisma.user.findUnique({ where: { username: username.trim().toLowerCase() } })
    if (!user || user.status !== 'ACTIVE' || !(await bcrypt.compare(password, user.password))) throw new UnauthorizedException('Invalid credentials')
    await this.audit.record(user.id, 'Signed in', 'AUTH', ip)
    return {
      accessToken: await this.jwt.signAsync({ sub: user.id, role: user.role, username: user.username }),
      refreshToken: await this.jwt.signAsync({ sub: user.id, type: 'refresh' }, { expiresIn: '7d' }),
      mustChangePassword: user.mustChangePassword,
      user: { id: user.id, username: user.username, firstname: user.firstname, lastname: user.lastname, role: user.role },
    }
  }

  async refresh(token: string) {
    const p = await this.jwt.verifyAsync(token).catch(() => null)
    if (!p || p.type !== 'refresh') throw new UnauthorizedException()
    const user = await this.prisma.user.findUnique({ where: { id: p.sub } })
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException()
    return { accessToken: await this.jwt.signAsync({ sub: user.id, role: user.role, username: user.username }) }
  }

  async changePassword(userId: string, oldPw: string, newPw: string, ip = 'unknown') {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } })
    if (!(await bcrypt.compare(oldPw, user.password))) throw new UnauthorizedException('Current password is wrong')
    await this.prisma.user.update({ where: { id: userId }, data: { password: await bcrypt.hash(newPw, 12), mustChangePassword: false } })
    await this.audit.record(userId, 'Changed password', 'AUTH', ip)
    return { ok: true }
  }
}
