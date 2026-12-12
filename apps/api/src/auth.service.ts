import { ConflictException, Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type { Role } from '@jansetu/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { hashPassword, verifyPassword } from './password.util';

export interface AuthUser { id: string; name: string; email: string; role: Role; profile: { bio: string | null; location: string | null; organization: string | null; website: string | null } | null }
const DEMO_PASSWORD = 'JanSetuDemo!2026';
const DEMO_ACCOUNTS = [
  { id: 'demo-citizen', name: 'Aarav Sharma', email: 'citizen@demo.jansetu.local', role: 'CITIZEN' as Role, location: 'Delhi' },
  { id: 'demo-innovator', name: 'Mira Iyer', email: 'innovator@demo.jansetu.local', role: 'INNOVATOR' as Role, location: 'Bengaluru' },
  { id: 'demo-official', name: 'Demo Reviewer', email: 'official@demo.jansetu.local', role: 'OFFICIAL' as Role, location: 'Pune' },
  { id: 'demo-admin', name: 'Demo Administrator', email: 'admin@demo.jansetu.local', role: 'ADMIN' as Role, location: 'Chennai' },
];
interface MemoryUser extends AuthUser { passwordHash: string }
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly usersByEmail = new Map<string, MemoryUser>();
  private readonly sessions = new Map<string, { user: AuthUser; expiresAt: number }>();
  private readonly initialized: Promise<void>;
  private readonly sessionDays = 7;
  private readonly allowLocalDemo = process.env.NODE_ENV !== 'production' && process.env.DEMO_AUTH_ENABLED !== 'false';
  constructor(private readonly prisma: PrismaService) {
    this.initialized = Promise.all(DEMO_ACCOUNTS.map(async account => this.usersByEmail.set(account.email, { ...account, profile: { bio: 'Fictional JanSetu demonstration account.', location: account.location, organization: null, website: null }, passwordHash: hashPassword(DEMO_PASSWORD) }))).then(() => undefined);
  }
  demoAccounts() { return this.allowLocalDemo ? DEMO_ACCOUNTS.map(({ name, email, role }) => ({ name, email, role, password: DEMO_PASSWORD, label: 'Fictional demo account; not verified identity' })) : []; }
  private tokenHash(token: string) { return createHash('sha256').update(token).digest('hex'); }
  private async issueSession(user: AuthUser) {
    const token = randomBytes(32).toString('base64url'); const tokenHash = this.tokenHash(token); const expiresAt = new Date(Date.now() + this.sessionDays * 86400000);
    this.sessions.set(tokenHash, { user, expiresAt: expiresAt.getTime() });
    try { await this.prisma.session.create({ data: { tokenHash, userId: user.id, expiresAt } }); }
    catch { if (!this.allowLocalDemo) throw new ServiceUnavailableException('Session storage is unavailable.'); this.logger.warn('Using an in-memory demo session; it will expire after seven days or API restart.'); }
    return { token, user };
  }
  async register(input: { name: string; email: string; password: string; role: 'CITIZEN' | 'INNOVATOR' }) {
    await this.initialized; const email = input.email.trim().toLowerCase(); const passwordHash = hashPassword(input.password);
    try {
      const user = await this.prisma.$transaction(async tx => {
        const created = await tx.user.create({ data: { name: input.name.trim(), email, passwordHash, role: input.role, profile: { create: {} } }, include: { profile: true } });
        await tx.auditLog.create({ data: { actorId: created.id, action: 'ACCOUNT_REGISTERED', entityType: 'User', entityId: created.id } });
        return created;
      });
      const result = await this.issueSession(user); return result;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('An account with this email already exists.');
      if (this.usersByEmail.has(email)) throw new ConflictException('An account with this email already exists.');
      if (!this.allowLocalDemo) throw new ServiceUnavailableException('Account storage is unavailable.');
      const user: MemoryUser = { id: `local-${randomBytes(12).toString('hex')}`, name: input.name.trim(), email, role: input.role, profile: null, passwordHash };
      this.usersByEmail.set(email, user); this.logger.warn('Registration is in local demo memory; it will not survive an API restart.');
      return this.issueSession(user);
    }
  }
  async login(input: { email: string; password: string }) {
    await this.initialized; const email = input.email.trim().toLowerCase();
    try {
      const user = await this.prisma.user.findUnique({ where: { email }, include: { profile: true } });
      if (user && verifyPassword(input.password, user.passwordHash)) return this.issueSession(user);
    } catch { if (!this.allowLocalDemo) throw new ServiceUnavailableException('Authentication service is unavailable.'); }
    const memory = this.usersByEmail.get(email);
    if (memory && verifyPassword(input.password, memory.passwordHash)) return this.issueSession(memory);
    throw new UnauthorizedException('Email or password is incorrect.');
  }
  async authenticate(token?: string): Promise<AuthUser | null> {
    if (!token) return null; const tokenHash = this.tokenHash(token);
    try {
      const row = await this.prisma.session.findUnique({ where: { tokenHash }, include: { user: { include: { profile: true } } } });
      if (row) { if (row.expiresAt.getTime() <= Date.now()) { await this.prisma.session.delete({ where: { id: row.id } }).catch(() => undefined); return null; } return row.user; }
    } catch { if (!this.allowLocalDemo) return null; }
    const memory = this.sessions.get(tokenHash); if (!memory) return null; if (memory.expiresAt <= Date.now()) { this.sessions.delete(tokenHash); return null; } return memory.user;
  }
  async logout(token?: string) {
    if (!token) return; const tokenHash = this.tokenHash(token); this.sessions.delete(tokenHash);
    try { await this.prisma.session.deleteMany({ where: { tokenHash } }); } catch { /* session was only in memory */ }
  }
  async updateProfile(userId: string, input: { name?: string; bio?: string; location?: string; organization?: string; website?: string }) {
    const { name, ...profile } = input;
    try {
      return await this.prisma.$transaction(async tx => {
        const user = await tx.user.update({ where: { id: userId }, data: name ? { name } : {}, include: { profile: true } });
        const savedProfile = await tx.userProfile.upsert({ where: { userId }, create: { userId, ...profile }, update: profile });
        return { id: user.id, email: user.email, role: user.role, name: user.name, profile: savedProfile };
      });
    } catch {
      if (!this.allowLocalDemo) throw new ServiceUnavailableException('Profile storage is unavailable.');
      const memory = [...this.usersByEmail.values()].find(x => x.id === userId);
      if (memory) {
        if (name) memory.name = name;
        memory.profile = { bio: profile.bio ?? memory.profile?.bio ?? null, location: profile.location ?? memory.profile?.location ?? null, organization: profile.organization ?? memory.profile?.organization ?? null, website: profile.website ?? memory.profile?.website ?? null };
        return { id: memory.id, email: memory.email, role: memory.role, name: memory.name, profile: memory.profile };
      }
      throw new ServiceUnavailableException('Profile storage is unavailable.');
    }
  }
}
