import { CanActivate, createParamDecorator, ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Role } from '@jansetu/shared';
import { AuthService, type AuthUser } from './auth.service';

export const ROLE_KEY = 'jansetu:roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLE_KEY, roles);
export interface AuthRequest extends Request { user?: AuthUser; sessionToken?: string }
function readSession(request: Request) { const cookie = request.headers.cookie?.split(';').map(x => x.trim()).find(x => x.startsWith('jansetu_session=')); return cookie ? decodeURIComponent(cookie.slice('jansetu_session='.length)) : undefined; }

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthRequest>(); const token = readSession(request);
    const user = await this.auth.authenticate(token); if (!user) throw new UnauthorizedException('Sign in to continue.');
    request.user = user; request.sessionToken = token; return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext) {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLE_KEY, [context.getHandler(), context.getClass()]);
    if (!roles?.length) return true;
    const request = context.switchToHttp().getRequest<AuthRequest>();
    if (!request.user || !roles.includes(request.user.role)) throw new ForbiddenException('Your account role cannot perform this action.');
    return true;
  }
}

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthRequest>().user);
export function requireRole(user: AuthUser | undefined, allowed: Role[]) { if (!user || !allowed.includes(user.role)) throw new ForbiddenException('Your account role cannot perform this action.'); }
