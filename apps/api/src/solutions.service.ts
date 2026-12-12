import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Solution } from '@jansetu/shared';
import type { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';
import { ChallengesService } from './challenges.service';
import type { CreateSolutionDto } from './solutions.dto';
import type { AuthUser } from './auth.service';
import { NotificationsService } from './notifications.service';

@Injectable()
export class SolutionsService {
  private readonly logger = new Logger(SolutionsService.name);
  private readonly items: (Solution & { authorId: string })[] = [
    { id: 'demo-idea-pending', challengeId: 'waste-04', title: 'A multilingual sorting guide', summary: 'Pair a clear sorting guide with reliable collection reminders.', approach: 'Work with residents to test a concise multilingual guide and coordinate collection-day reminders with neighborhood volunteers.', submittedBy: 'Mira Iyer', submittedAt: '2026-12-09T09:00:00.000Z', status: 'SUBMITTED', demoMode: true, authorId: 'demo-innovator' },
    { id: 'demo-idea-selected', challengeId: 'drain-12', title: 'Neighborhood drain watch', summary: 'Coordinate a resident reporting rota with a visible maintenance schedule.', approach: 'Map recurring blockages with residents, share a simple reporting process, and post verified maintenance progress for the affected neighborhood.', submittedBy: 'Mira Iyer', submittedAt: '2026-11-18T09:00:00.000Z', status: 'SELECTED', demoMode: true, authorId: 'demo-innovator' },
  ];
  private readonly demoAudit: { id: string; action: string; entityType: string; entityId: string; actor: string; reason?: string; createdAt: string }[] = [];
  constructor(private readonly prisma: PrismaService, private readonly challenges: ChallengesService, private readonly notifications: NotificationsService) {}
  private audit(action: string, id: string, actor: string, reason?: string) { this.demoAudit.unshift({ id: `memory-audit-${Date.now()}`, action, entityType: 'Solution', entityId: id, actor, ...(reason ? { reason } : {}), createdAt: new Date().toISOString() }); this.demoAudit.splice(100); }
  getDemoAudit() { return this.demoAudit; }
  private async account(tx: Prisma.TransactionClient, author: Pick<AuthUser, 'id' | 'name' | 'role' | 'email'>) {
    const existing = await tx.user.findUnique({ where: { id: author.id } }); if (existing) return existing;
    return tx.user.create({ data: { id: author.id, name: author.name, email: author.email, role: author.role, passwordHash: '!session-managed' } });
  }
  private map(row: { id: string; challengeId: string; title: string; summary: string; approach?: string; status: string; createdAt: Date; submittedAt?: Date | null; author: { name: string } }): Solution {
    return { id: row.id, challengeId: row.challengeId, title: row.title, summary: row.summary, ...(row.approach ? { approach: row.approach } : {}), status: row.status, submittedAt: (row.submittedAt ?? row.createdAt).toISOString(), submittedBy: row.author.name };
  }
  async list(challengeId: string): Promise<Solution[]> {
    try { const rows = await this.prisma.solution.findMany({ where: { status: 'SELECTED', challenge: { OR: [{ id: challengeId }, { slug: challengeId }], status: { in: ['SOLUTION_SELECTED', 'IMPLEMENTING', 'OUTCOME_PUBLISHED', 'CLOSED'] } } }, include: { author: { select: { name: true } } }, orderBy: { submittedAt: 'desc' } }); return rows.map(x => this.map(x)); }
    catch { return this.items.filter(x => x.challengeId === challengeId && x.status === 'SELECTED').map(({ authorId: _authorId, ...item }) => item); }
  }
  async create(challengeId: string, author: AuthUser, input: CreateSolutionDto): Promise<Solution> {
    try {
      const row = await this.prisma.$transaction(async tx => {
        const challenge = await tx.challenge.findFirst({ where: { OR: [{ id: challengeId }, { slug: challengeId }], status: 'PUBLISHED' } });
        if (!challenge) throw new NotFoundException('Published challenge not found.');
        const user = await this.account(tx, author);
        const solution = await tx.solution.create({ data: { ...input, challengeId: challenge.id, authorId: user.id, status: 'DRAFT' }, include: { author: { select: { name: true } } } });
        await tx.auditLog.create({ data: { actorId: user.id, action: 'SOLUTION_DRAFT_CREATED', entityType: 'Solution', entityId: solution.id } });
        return solution;
      }); return this.map(row);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      const challenge = await this.challenges.get(challengeId);
      if (challenge.status !== 'PUBLISHED') throw new BadRequestException('This challenge is not accepting new ideas.');
      const solution: Solution & { authorId: string } = { id: `demo-solution-${Date.now()}`, challengeId: challenge.id, ...input, submittedBy: author.name, submittedAt: new Date().toISOString(), status: 'DRAFT', demoMode: true, authorId: author.id };
      this.items.unshift(solution); this.audit('SOLUTION_DRAFT_CREATED', solution.id, author.name); return solution;
    }
  }
  async update(id: string, author: AuthUser, input: CreateSolutionDto) {
    try { return await this.prisma.$transaction(async tx => { const current = await tx.solution.findUnique({ where: { id } }); if (!current) throw new NotFoundException('Solution not found.'); if (current.authorId !== author.id) throw new BadRequestException('Only the contributor can edit this idea.'); if (!['DRAFT', 'CHANGES_REQUESTED'].includes(current.status)) throw new BadRequestException('Only draft or changes-requested ideas can be edited.'); const row = await tx.solution.update({ where: { id }, data: input, include: { author: { select: { name: true } } } }); await tx.auditLog.create({ data: { actorId: author.id, action: 'SOLUTION_EDITED', entityType: 'Solution', entityId: id } }); return this.map(row); }); }
    catch (error) { if (error instanceof NotFoundException || error instanceof BadRequestException) throw error; const item = this.items.find(x => x.id === id); if (!item || item.authorId !== author.id) throw new NotFoundException('Solution not found.'); if (!['DRAFT', 'CHANGES_REQUESTED'].includes(item.status)) throw new BadRequestException('Only draft or changes-requested ideas can be edited.'); Object.assign(item, input); return item; }
  }
  async submit(id: string, author: AuthUser) {
    try { return await this.prisma.$transaction(async tx => { const current = await tx.solution.findUnique({ where: { id }, include: { challenge: true } }); if (!current) throw new NotFoundException('Solution not found.'); if (current.authorId !== author.id) throw new BadRequestException('Only the contributor can submit this idea.'); if (!['DRAFT', 'CHANGES_REQUESTED'].includes(current.status)) throw new BadRequestException('This idea cannot be submitted from its current stage.'); if (!['PUBLISHED', 'SOLUTION_SUBMITTED'].includes(current.challenge.status)) throw new BadRequestException('The challenge is no longer accepting ideas.'); const updated = await tx.solution.update({ where: { id }, data: { status: 'SUBMITTED', submittedAt: new Date() }, include: { author: { select: { name: true } } } }); if (current.challenge.status === 'PUBLISHED') await tx.challenge.update({ where: { id: current.challengeId }, data: { status: 'SOLUTION_SUBMITTED' } }); await tx.challengeActivity.create({ data: { challengeId: current.challengeId, actorId: author.id, action: 'SOLUTION_SUBMITTED', fromStatus: current.challenge.status, toStatus: current.challenge.status === 'PUBLISHED' ? 'SOLUTION_SUBMITTED' : current.challenge.status } }); await tx.auditLog.create({ data: { actorId: author.id, action: 'SOLUTION_SUBMITTED', entityType: 'Solution', entityId: id } }); return this.map(updated); }); }
    catch (error) { if (error instanceof NotFoundException || error instanceof BadRequestException) throw error; const item = this.items.find(x => x.id === id); if (!item || item.authorId !== author.id) throw new NotFoundException('Solution not found.'); if (!['DRAFT', 'CHANGES_REQUESTED'].includes(item.status)) throw new BadRequestException('This idea cannot be submitted from its current stage.'); item.status = 'SUBMITTED'; this.challenges.syncDemoStatus(item.challengeId, 'SOLUTION_SUBMITTED'); this.audit('SOLUTION_SUBMITTED', id, author.name); void this.notifications.notify(author.id,'Idea submitted','Your idea is waiting for human evaluation.'); return item; }
  }
  async get(id: string, viewer: AuthUser) {
    try { const row = await this.prisma.solution.findUnique({ where: { id }, include: { author: { select: { name: true } }, evaluations: { select: { decision: true, reason: true, createdAt: true } } } }); if (!row) throw new NotFoundException('Solution not found.'); if (row.authorId !== viewer.id && !['OFFICIAL', 'ADMIN'].includes(viewer.role)) throw new BadRequestException('You cannot view this private idea.'); return { ...this.map(row), approach: row.approach, evaluations: ['OFFICIAL','ADMIN'].includes(viewer.role) ? row.evaluations : undefined }; }
    catch (error) { if (error instanceof NotFoundException || error instanceof BadRequestException) throw error; const item = this.items.find(x => x.id === id); if (!item) throw new NotFoundException('Solution not found.'); if (item.authorId !== viewer.id && !['OFFICIAL','ADMIN'].includes(viewer.role)) throw new BadRequestException('You cannot view this private idea.'); const { authorId: _authorId, ...safe } = item; return safe; }
  }
  async review(id: string, status: 'SELECTED' | 'DECLINED' | 'CHANGES_REQUESTED', reason: string, reviewer: AuthUser) {
    try {
      return await this.prisma.$transaction(async tx => {
        const solution = await tx.solution.findUnique({ where: { id } }); if (!solution) throw new NotFoundException('Solution not found.');
        if (!['SUBMITTED', 'UNDER_EVALUATION'].includes(solution.status)) throw new BadRequestException('This idea already has a final review.');
        if (status === 'SELECTED' && await tx.solution.count({ where: { challengeId: solution.challengeId, status: 'SELECTED' } }) > 0) throw new BadRequestException('A solution has already been selected for this challenge.');
        const updated = await tx.solution.update({ where: { id }, data: { status } });
        const challenge = await tx.challenge.findUniqueOrThrow({ where: { id: solution.challengeId } });
        if (challenge.status === 'SOLUTION_SUBMITTED') await tx.challenge.update({ where: { id: challenge.id }, data: { status: 'UNDER_EVALUATION' } });
        if (status === 'SELECTED') await tx.challenge.update({ where: { id: challenge.id }, data: { status: 'SOLUTION_SELECTED' } });
        const evaluation = await tx.solutionEvaluation.create({ data: { decision: status, reason, evaluatorId: reviewer.id, solutionId: id } });
        await tx.auditLog.create({ data: { actorId: reviewer.id, action: `SOLUTION_${status}`, entityType: 'Solution', entityId: id, reason } });
        await tx.challengeActivity.create({ data: { challengeId: solution.challengeId, actorId: reviewer.id, action: `SOLUTION_${status}`, fromStatus: challenge.status, toStatus: status === 'SELECTED' ? 'SOLUTION_SELECTED' : 'UNDER_EVALUATION', reason, isPublic: status === 'SELECTED' } });
        await tx.notification.create({ data: { userId: solution.authorId, title: 'Idea evaluated', body: `An authorized reviewer marked your idea ${status.toLowerCase().replace('_',' ')}. Reason: ${reason.slice(0,250)}` } });
        return { ...updated, evaluation };
      });
    } catch (error) { if (error instanceof NotFoundException || error instanceof BadRequestException) throw error; const item = this.items.find(x => x.id === id); if (!item) throw new NotFoundException('Solution not found.'); if (!['SUBMITTED', 'UNDER_EVALUATION'].includes(item.status)) throw new BadRequestException('This idea already has a final review.'); if (status === 'SELECTED' && this.items.some(x => x.challengeId === item.challengeId && x.status === 'SELECTED')) throw new BadRequestException('A solution has already been selected for this challenge.'); item.status = status; this.challenges.syncDemoStatus(item.challengeId, status === 'SELECTED' ? 'SOLUTION_SELECTED' : 'UNDER_EVALUATION'); this.audit(`SOLUTION_${status}`, id, reviewer.name, reason);void this.notifications.notify(item.authorId,'Idea evaluated',`A reviewer marked your idea ${status.toLowerCase().replace('_',' ')}. Reason: ${reason.slice(0,250)}`);const { authorId: _authorId, ...safe } = item; return { ...safe, demoMode: true }; }
  }
  async queue() {
    try { const rows = await this.prisma.solution.findMany({ where: { status: { in: ['SUBMITTED', 'UNDER_EVALUATION'] } }, include: { author: { select: { name: true } }, challenge: { select: { title: true, location: true } } }, orderBy: { submittedAt: 'asc' } }); return rows.map(x => ({ ...this.map(x), approach: x.approach, challengeTitle: x.challenge.title, location: x.challenge.location })); }
    catch { return this.items.filter(x => x.status === 'SUBMITTED' || x.status === 'UNDER_EVALUATION').map(({ authorId: _authorId, ...item }) => item); }
  }
}
