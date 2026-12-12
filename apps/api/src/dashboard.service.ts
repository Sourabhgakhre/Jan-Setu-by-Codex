import { Injectable } from '@nestjs/common';
import type { AuthUser } from './auth.service';
import { PrismaService } from './prisma.service';
import { ChallengesService } from './challenges.service';
import { SolutionsService } from './solutions.service';
@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService, private readonly challenges: ChallengesService, private readonly solutions: SolutionsService) {}
  async summary(user: AuthUser) {
    try {
      const [challengeCount, solutionCount, selectedCount, pendingChallenges, pendingSolutions, userCount, audit] = await Promise.all([
        this.prisma.challenge.count({ where: { authorId: user.id } }),
        this.prisma.solution.count({ where: { authorId: user.id } }),
        this.prisma.solution.count({ where: { authorId: user.id, status: 'SELECTED' } }),
        ['OFFICIAL','ADMIN'].includes(user.role) ? this.prisma.challenge.findMany({ where: { status: { in: ['SUBMITTED','UNDER_REVIEW','APPROVED'] } }, include: { category: { select: { slug: true } } }, orderBy: { createdAt: 'asc' }, take: 10 }) : Promise.resolve([]),
        ['OFFICIAL','ADMIN'].includes(user.role) ? this.prisma.solution.findMany({ where: { status: { in: ['SUBMITTED','UNDER_EVALUATION'] } }, include: { author: { select: { name: true } }, challenge: { select: { title: true } } }, orderBy: { submittedAt: 'asc' }, take: 10 }) : Promise.resolve([]),
        user.role === 'ADMIN' ? this.prisma.user.count() : Promise.resolve(0),
        this.prisma.auditLog.findMany({ where: user.role === 'ADMIN' ? {} : { actorId: user.id }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, action: true, entityType: true, entityId: true, reason: true, createdAt: true } }),
      ]);
      return { role: user.role, metrics: { challenges: challengeCount, solutions: solutionCount, selectedSolutions: selectedCount, pendingReviews: pendingChallenges.length + pendingSolutions.length, users: userCount }, pendingChallenges, pendingSolutions, recentActivity: audit };
    } catch {
      const reviewer = ['OFFICIAL','ADMIN'].includes(user.role);
      const [pendingChallenges, pendingSolutions] = reviewer ? await Promise.all([this.challenges.getReviewQueue(), this.solutions.queue()]) : [[], []];
      const recentActivity = [...this.challenges.getDemoAudit(), ...this.solutions.getDemoAudit()].sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0,10);
      return { role: user.role, metrics: { challenges: 0, solutions: 0, selectedSolutions: 0, pendingReviews: pendingChallenges.length + pendingSolutions.length, users: 0 }, pendingChallenges, pendingSolutions, recentActivity };
    }
  }
}
