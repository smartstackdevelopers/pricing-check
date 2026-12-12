import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { isProd } from '../../config/env';
import { AuthUser, CurrentUser, NoOrg, Public } from '../../common/decorators';
import { AcceptInviteDto, EmailDto, LoginDto, MfaTokenDto, MfaVerifyDto, RegisterDto, ResetPasswordDto, TokenDto } from './auth.dto';
import { AuthService, ClientInfo, Session } from './auth.service';

const COOKIE = 'pm_refresh';
const client = (req: Request): ClientInfo => ({ ip: req.ip, userAgent: req.headers['user-agent'] });

/** Refresh token lives only in an httpOnly cookie; the access token is returned in the body and kept in memory. */
function setCookie(res: Response, s: Session) {
  res.cookie(COOKIE, s.refreshToken, {
    httpOnly: true,
    secure: isProd(),
    sameSite: 'lax',
    path: '/api/v1/auth',
    expires: s.refreshExpiresAt,
  });
  return { accessToken: s.accessToken, user: s.user };
}

@ApiTags('auth')
@Controller('auth')
@Throttle({ default: { limit: 10, ttl: 60_000 } })
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public() @Post('register')
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return setCookie(res, await this.auth.register(dto, client(req)));
  }

  @Public() @Post('login') @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const r = await this.auth.login(dto.email, dto.password, client(req));
    if ('status' in r) return r; // { status: 'mfa', mfaToken, enrolled }
    return { status: 'ok', ...setCookie(res, r) };
  }

  @Public() @Post('2fa/setup') @HttpCode(200)
  mfaSetup(@Body() dto: MfaTokenDto) {
    return this.auth.mfaSetup(dto.mfaToken);
  }

  @Public() @Post('2fa/verify') @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async mfaVerify(@Body() dto: MfaVerifyDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const r = await this.auth.mfaVerify(dto.mfaToken, dto.code, dto.kind ?? 'totp', client(req));
    return { ...setCookie(res, r), recoveryCodes: r.recoveryCodes };
  }

  @Public() @Post('refresh') @HttpCode(200)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      return setCookie(res, await this.auth.refresh(req.cookies?.[COOKIE], client(req)));
    } catch (e) {
      res.clearCookie(COOKIE, { path: '/api/v1/auth' });
      throw e;
    }
  }

  @Public() @Post('logout') @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[COOKIE]);
    res.clearCookie(COOKIE, { path: '/api/v1/auth' });
    return { ok: true };
  }

  @NoOrg() @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  @Public() @Post('verify-email') @HttpCode(200)
  async verifyEmail(@Body() dto: TokenDto) {
    await this.auth.verifyEmail(dto.token);
    return { ok: true };
  }

  @Public() @Post('resend-verification') @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async resend(@Body() dto: EmailDto) {
    await this.auth.resendVerification(dto.email);
    return { ok: true };
  }

  @Public() @Post('forgot-password') @HttpCode(200)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async forgot(@Body() dto: EmailDto) {
    await this.auth.forgotPassword(dto.email);
    return { ok: true };
  }

  @Public() @Post('reset-password') @HttpCode(200)
  async reset(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.token, dto.password);
    return { ok: true };
  }

  @Public() @Post('accept-invite') @HttpCode(200)
  async acceptInvite(@Body() dto: AcceptInviteDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return setCookie(res, await this.auth.acceptInvite(dto.token, dto.name, dto.password, client(req)));
  }
}
