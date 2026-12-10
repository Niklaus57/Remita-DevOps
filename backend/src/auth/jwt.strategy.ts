import { Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { PrismaService } from '../prisma/prisma.service'
import { jwtSecret } from './jwt-secret'

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: jwtSecret() })
  }
  async validate(p: { sub: string; type?: string }) {
    if (p.type === 'refresh' || !p.sub) throw new UnauthorizedException()
    const user = await this.prisma.user.findUnique({
      where: { id: p.sub },
      select: { id: true, role: true, username: true, status: true },
    })
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException()
    return { id: user.id, role: user.role, username: user.username }
  }
}
