import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { Roles, RolesGuard, SessionAuthGuard, type AuthRequest } from './auth.guard';
import { CurrentUser } from './auth.guard';
import type { AuthUser } from './auth.service';
import { PrismaService } from './prisma.service';
import { ChallengesService } from './challenges.service';
import { SolutionsService } from './solutions.service';
import { UpdateUserRoleDto } from './admin.dto';

@Controller('admin')
@UseGuards(SessionAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly prisma: PrismaService, private readonly challenges: ChallengesService, private readonly solutions: SolutionsService) {}
  @Get('stats') stats() { return this.challenges.stats(); }
  @Get('users') async users() { try { return await this.prisma.user.findMany({ select: { id: true, name: true, email: true, role: true, profile: { select: { location: true, organization: true } }, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 100 }); } catch { return []; } }
  @Patch('users/:id/role') async updateRole(@Param('id') id: string, @Body() body: UpdateUserRoleDto, @CurrentUser() actor: AuthUser) {
    return this.prisma.$transaction(async tx => {
      const user = await tx.user.update({ where: { id }, data: { role: body.role } });
      await tx.auditLog.create({ data: { actorId: actor.id, action: 'USER_ROLE_UPDATED', entityType: 'User', entityId: user.id, reason: `Role changed to ${body.role}` } });
      return { id: user.id, name: user.name, role: user.role };
    });
  }
  @Get('audit-logs') async auditLogs() { try { return await this.prisma.auditLog.findMany({ include: { actor: { select: { id: true, name: true, role: true } } }, orderBy: { createdAt: 'desc' }, take: 100 }); } catch { return [...this.challenges.getDemoAudit(), ...this.solutions.getDemoAudit()].sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100); } }
}
