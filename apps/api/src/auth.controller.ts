import { Body, Controller, Get, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto, UpdateProfileDto } from './auth.dto';
import { CurrentUser, SessionAuthGuard, type AuthRequest } from './auth.guard';

const COOKIE = 'jansetu_session';
function setSessionCookie(response: Response, token: string) {
  const maxAge = 7 * 24 * 60 * 60;
  response.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
}
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Get('demo-accounts') demoAccounts() { if (process.env.NODE_ENV === 'production') return []; return this.auth.demoAccounts(); }
  @Post('register') async register(@Body() body: RegisterDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.register(body); setSessionCookie(response, result.token); return { user: result.user, demoMode: result.user.id.startsWith('local-') };
  }
  @Post('login') async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(body); setSessionCookie(response, result.token); return { user: result.user, demoMode: result.user.id.startsWith('demo-') };
  }
  @Post('logout') @UseGuards(SessionAuthGuard) async logout(@Req() request: AuthRequest, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(request.sessionToken); response.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`); return { loggedOut: true };
  }
  @Get('me') @UseGuards(SessionAuthGuard) me(@CurrentUser() user: AuthRequest['user']) { return user; }
  @Patch('profile') @UseGuards(SessionAuthGuard) async updateProfile(@CurrentUser() user: NonNullable<AuthRequest['user']>, @Body() body: UpdateProfileDto) { return this.auth.updateProfile(user.id, body); }
}
