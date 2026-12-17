import { Body, Controller, Get, Ip, Post, Req, UseGuards } from '@nestjs/common'
import { IsString, MinLength } from 'class-validator'
import { AuthService } from './auth.service'
import { JwtAuthGuard } from './jwt-auth.guard'

class LoginDto { @IsString() username: string; @IsString() password: string }
class RefreshDto { @IsString() refreshToken: string }
class ChangePasswordDto { @IsString() oldPassword: string; @IsString() @MinLength(10) newPassword: string }

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}
  @Post('login') login(@Body() d: LoginDto, @Ip() ip: string) { return this.auth.login(d.username, d.password, ip) }
  @Post('refresh') refresh(@Body() d: RefreshDto) { return this.auth.refresh(d.refreshToken) }
  /** Stateless JWT: the client discards its tokens; the call is kept for audit symmetry. */
  @Post('logout') @UseGuards(JwtAuthGuard) logout() { return { ok: true } }
  @Get('session') @UseGuards(JwtAuthGuard) session(@Req() r: any) { return r.user }
  @Post('change-password') @UseGuards(JwtAuthGuard) change(@Req() r: any, @Body() d: ChangePasswordDto, @Ip() ip: string) { return this.auth.changePassword(r.user.id, d.oldPassword, d.newPassword, ip) }
}
