import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import type { Challenge, ChallengeStatus, Role } from '@jansetu/shared';
import type { Prisma } from '@prisma/client';
import { PrismaService } from './prisma.service';
import type { CreateChallengeDto, ReviewDto } from './challenges.dto';
import { NotificationsService } from './notifications.service';

const seed: Challenge[] = [
  { id: 'water-01', slug: 'reliable-water-supply-in-laxmi-nagar', title: 'Reliable water supply in Laxmi Nagar', summary: 'Residents report unpredictable water timings and limited notice of service interruptions.', description: 'Households across Laxmi Nagar receive water at inconsistent hours. Families need a predictable schedule and advance notice when maintenance affects service. A community level information and coordination approach may help reduce wasted time and improve access.', category: 'WATER_SANITATION', location: 'Laxmi Nagar, Delhi', status: 'PUBLISHED', createdAt: '2026-11-04', solutionsCount: 3, impact: 'Open for community solutions' },
  { id: 'walk-02', slug: 'safer-school-crossing-in-indiranagar', title: 'A safer school crossing in Indiranagar', summary: 'Families need a safer, more accessible crossing near a busy school entrance.', description: 'Traffic speeds increase during school arrival and departure. The current crossing has faded markings and little space for families waiting to cross. The community is seeking practical improvements that make the route safer for children, older residents, and people with disabilities.', category: 'MOBILITY', location: 'Indiranagar, Bengaluru', status: 'PUBLISHED', createdAt: '2026-10-18', solutionsCount: 5, impact: 'Community walk audit completed' },
  { id: 'park-03', slug: 'revive-the-community-park-in-kothrud', title: 'Revive the community park in Kothrud', summary: 'A neighborhood park needs better lighting, accessible paths, and regular upkeep.', description: 'Residents would like to make the community park more welcoming throughout the day. Uneven paths limit access, lighting is inconsistent, and there is no easy way to report maintenance needs. Proposals should consider inclusive access and sustainable upkeep.', category: 'PUBLIC_SPACES', location: 'Kothrud, Pune', status: 'PUBLISHED', createdAt: '2026-09-29', solutionsCount: 2, impact: 'Ideas being reviewed by the community' },
  { id: 'waste-04', slug: 'improve-waste-segregation-in-alwarpet', title: 'Improve waste segregation in Alwarpet', summary: 'Make household waste sorting easier and collection information clearer.', description: 'Residents want more consistent guidance about sorting waste and collection schedules. The challenge is to make participation practical across different household needs and create a clear feedback loop with local services.', category: 'WASTE', location: 'Alwarpet, Chennai', status: 'PUBLISHED', createdAt: '2026-09-12', solutionsCount: 1 },
  { id: 'access-13', slug: 'clear-wayfinding-at-a-community-health-centre', title: 'Clearer wayfinding at a community health centre', summary: 'Visitors need simple signs to find the right service desk without sharing personal details.', description: 'First-time visitors can find it difficult to navigate a busy community health centre. Residents are seeking clear, multilingual signs and an accessible route between the entrance and service desks.', category: 'ACCESSIBILITY', location: 'Mysuru, Karnataka', status: 'SUBMITTED', createdAt: '2026-12-08', solutionsCount: 0 },
];
const allowed: Record<ChallengeStatus, ChallengeStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW'], UNDER_REVIEW: ['CHANGES_REQUESTED', 'DECLINED', 'APPROVED'], CHANGES_REQUESTED: ['SUBMITTED', 'UNDER_REVIEW'], DECLINED: [], APPROVED: ['PUBLISHED'], PUBLISHED: ['SOLUTION_SUBMITTED', 'CLOSED'], SOLUTION_SUBMITTED: ['UNDER_EVALUATION'], UNDER_EVALUATION: ['SOLUTION_SELECTED', 'CHANGES_REQUESTED', 'DECLINED'], SOLUTION_SELECTED: ['IMPLEMENTING'], IMPLEMENTING: ['OUTCOME_PUBLISHED'], OUTCOME_PUBLISHED: ['CLOSED'], CLOSED: [], DRAFT: ['SUBMITTED'],
};
const publicStatuses = ['PUBLISHED', 'SOLUTION_SUBMITTED', 'UNDER_EVALUATION', 'SOLUTION_SELECTED', 'IMPLEMENTING', 'OUTCOME_PUBLISHED', 'CLOSED'] as const;

@Injectable()
export class ChallengesService {
  private readonly logger = new Logger(ChallengesService.name);
  private readonly items = [...seed];
  private readonly owners = new Map<string, string>([['access-13', 'demo-citizen']]);
  private readonly demoAudit: { id: string; action: string; entityType: string; entityId: string; actor: string; reason?: string; createdAt: string }[] = [];
  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsService) {}

  private map(record: { id: string; slug: string; title: string; summary: string; description: string; category: { slug: string }; location: string; status: string; createdAt: Date; impact: string | null; _count?: { solutions: number } }): Challenge {
    return { id: record.id, slug: record.slug, title: record.title, summary: record.summary, description: record.description, category: record.category.slug as Challenge['category'], location: record.location, status: record.status as ChallengeStatus, createdAt: record.createdAt.toISOString(), solutionsCount: record._count?.solutions ?? 0, ...(record.impact ? { impact: record.impact } : {}) };
  }
  private async demoAuthor(tx: Prisma.TransactionClient, id: string, name: string, role: Role) {
    const safeId = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || `demo-${role.toLowerCase()}`;
    const existing = await tx.user.findUnique({ where: { id: safeId } });
    if (existing) return existing;
    return tx.user.upsert({ where: { email: `${safeId}@demo.jansetu.local` }, update: { name }, create: { id: safeId, name, email: `${safeId}@demo.jansetu.local`, role, passwordHash: '!session-managed' } });
  }
  private recordDemoAudit(action: string, entityType: string, entityId: string, actor: string, reason?: string) { this.demoAudit.unshift({ id: `memory-audit-${Date.now()}`, action, entityType, entityId, actor, ...(reason ? { reason } : {}), createdAt: new Date().toISOString() }); this.demoAudit.splice(100); }
  getDemoAudit() { return this.demoAudit; }
  async categories() { try { return await this.prisma.challengeCategory.findMany({ orderBy: { name: 'asc' } }); } catch { return Object.entries((await import('@jansetu/shared')).CATEGORY_LABELS).map(([slug, name]) => ({ id: slug, slug, name, description: null })); } }
  async list(q = '', category = '', location = '', status = '', page = 1, limit = 12) {
    const safePage = Math.max(1, page); const safeLimit = Math.max(1, Math.min(50, limit));
    if (status && !publicStatuses.includes(status as (typeof publicStatuses)[number])) throw new BadRequestException('That status is not public.');
    try {
      const where = { status: status ? status as ChallengeStatus : { in: [...publicStatuses] }, ...(category ? { category: { slug: category } } : {}), ...(location ? { location: { contains: location, mode: 'insensitive' as const } } : {}), ...(q.trim() ? { OR: [{ title: { contains: q.trim(), mode: 'insensitive' as const } }, { summary: { contains: q.trim(), mode: 'insensitive' as const } }, { location: { contains: q.trim(), mode: 'insensitive' as const } }] } : {}) };
      const [records, total] = await Promise.all([this.prisma.challenge.findMany({ where, include: { category: { select: { slug: true } }, _count: { select: { solutions: true } } }, orderBy: { createdAt: 'desc' }, skip: (safePage - 1) * safeLimit, take: safeLimit }), this.prisma.challenge.count({ where })]);
      return { data: records.map(x => this.map(x)), pagination: { page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) } };
    } catch (error) { this.logger.warn('PostgreSQL unavailable; serving clearly labeled in-memory demo challenges.'); void error; const normalized = q.trim().toLowerCase(); const filtered = this.items.filter(x => publicStatuses.includes(x.status as (typeof publicStatuses)[number])).filter(x => !category || x.category === category).filter(x => !status || x.status === status).filter(x => !location || x.location.toLowerCase().includes(location.toLowerCase())).filter(x => !normalized || `${x.title} ${x.summary} ${x.location}`.toLowerCase().includes(normalized)); return { data: filtered.slice((safePage - 1) * safeLimit, safePage * safeLimit), pagination: { page: safePage, limit: safeLimit, total: filtered.length, pages: Math.ceil(filtered.length / safeLimit) } }; }
  }
  async get(id: string): Promise<Challenge> {
    try { const record = await this.prisma.challenge.findFirst({ where: { OR: [{ id }, { slug: id }], status: { in: [...publicStatuses] } }, include: { category: { select: { slug: true } }, _count: { select: { solutions: true } } } }); if (record) return this.map(record); }
    catch { /* local demo fallback */ }
    const item = this.items.find(x => (x.id === id || x.slug === id) && publicStatuses.includes(x.status as (typeof publicStatuses)[number])); if (!item) throw new NotFoundException('Published challenge not found'); return item;
  }
  async create(input: CreateChallengeDto, author: { id: string; name: string; role: Role }): Promise<Challenge> {
    const slug = input.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    try {
      const result = await this.prisma.$transaction(async tx => {
        const user = await this.demoAuthor(tx, author.id, author.name, author.role);
        const category = await tx.challengeCategory.findUniqueOrThrow({ where: { slug: input.category } });
        const challenge = await tx.challenge.create({ data: { title: input.title, summary: input.summary, description: input.description, location: input.location, slug: `${slug}-${Date.now().toString(36)}`, status: 'DRAFT', authorId: user.id, categoryId: category.id }, include: { category: { select: { slug: true } }, _count: { select: { solutions: true } } } });
        await tx.challengeActivity.create({ data: { challengeId: challenge.id, actorId: user.id, action: 'CHALLENGE_CREATED', toStatus: 'DRAFT' } });
        await tx.auditLog.create({ data: { actorId: user.id, action: 'CHALLENGE_CREATED', entityType: 'Challenge', entityId: challenge.id } }); return challenge;
      }); return this.map(result);
    } catch { const item: Challenge = { ...input, id: `demo-${Date.now()}`, slug: `${slug}-${Date.now().toString(36)}`, status: 'DRAFT', createdAt: new Date().toISOString(), solutionsCount: 0, demoMode: true }; this.owners.set(item.id, author.id); this.items.unshift(item); this.recordDemoAudit('CHALLENGE_CREATED', 'Challenge', item.id, author.name); return item; }
  }
  async myChallenges(authorId: string, page = 1, limit = 20) {
    const safePage = Math.max(1, page); const safeLimit = Math.min(50, Math.max(1, limit));
    try { const where = { authorId }; const [records, total] = await Promise.all([this.prisma.challenge.findMany({ where, include: { category: { select: { slug: true } }, _count: { select: { solutions: true } } }, orderBy: { updatedAt: 'desc' }, skip: (safePage - 1) * safeLimit, take: safeLimit }), this.prisma.challenge.count({ where })]); return { data: records.map(x => this.map(x)), pagination: { page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) } }; }
    catch { const filtered = this.items.filter(x => this.owners.get(x.id) === authorId); return { data: filtered.slice((safePage - 1) * safeLimit, safePage * safeLimit), pagination: { page: safePage, limit: safeLimit, total: filtered.length, pages: Math.ceil(filtered.length / safeLimit) } }; }
  }
  async updateDraft(id: string, input: CreateChallengeDto, author: { id: string; name: string; role: Role }) {
    try { return await this.prisma.$transaction(async tx => {
      const current = await tx.challenge.findUnique({ where: { id } }); if (!current) throw new NotFoundException('Challenge not found');
      if (current.authorId !== author.id) throw new BadRequestException('Only the challenge author can edit this submission.');
      if (!['DRAFT', 'CHANGES_REQUESTED'].includes(current.status)) throw new BadRequestException('Only draft or changes-requested challenges can be edited.');
      const category = await tx.challengeCategory.findUniqueOrThrow({ where: { slug: input.category } });
      const updated = await tx.challenge.update({ where: { id }, data: { title: input.title, summary: input.summary, description: input.description, location: input.location, categoryId: category.id }, include: { category: { select: { slug: true } }, _count: { select: { solutions: true } } } });
      await tx.challengeActivity.create({ data: { challengeId: id, actorId: author.id, action: 'DRAFT_EDITED', fromStatus: current.status, toStatus: current.status } });
      await tx.auditLog.create({ data: { actorId: author.id, action: 'CHALLENGE_DRAFT_EDITED', entityType: 'Challenge', entityId: id } }); return this.map(updated);
    }); } catch (error) { if (error instanceof NotFoundException || error instanceof BadRequestException) throw error; const item = this.items.find(x => x.id === id); if (!item || this.owners.get(id) !== author.id) throw new NotFoundException('Challenge not found'); if (!['DRAFT', 'CHANGES_REQUESTED'].includes(item.status)) throw new BadRequestException('Only draft or changes-requested challenges can be edited.'); Object.assign(item, input); this.recordDemoAudit('CHALLENGE_DRAFT_EDITED', 'Challenge', id, author.name); return { ...item, demoMode: true }; }
  }
  async submit(id: string, author: { id: string; name: string; role: Role }) {
    try { return await this.prisma.$transaction(async tx => {
      const current = await tx.challenge.findUnique({ where: { id } }); if (!current) throw new NotFoundException('Challenge not found');
      if (current.authorId !== author.id) throw new BadRequestException('Only the challenge author can submit this challenge.');
      if (!['DRAFT', 'CHANGES_REQUESTED'].includes(current.status)) throw new BadRequestException('This challenge cannot be submitted from its current stage.');
      const updated = await tx.challenge.update({ where: { id }, data: { status: 'SUBMITTED' }, include: { category: { select: { slug: true } }, _count: { select: { solutions: true } } } });
      await tx.challengeActivity.create({ data: { challengeId: id, actorId: author.id, action: 'CHALLENGE_SUBMITTED', fromStatus: current.status, toStatus: 'SUBMITTED' } });
      await tx.auditLog.create({ data: { actorId: author.id, action: 'CHALLENGE_SUBMITTED', entityType: 'Challenge', entityId: id } });
      await tx.notification.create({ data: { userId: author.id, title: 'Challenge submitted', body: 'Your challenge has entered the human review queue.' } }); return this.map(updated);
    }); } catch (error) { if (error instanceof NotFoundException || error instanceof BadRequestException) throw error; const item = this.items.find(x => x.id === id); if (!item || this.owners.get(id) !== author.id) throw new NotFoundException('Challenge not found'); if (!['DRAFT', 'CHANGES_REQUESTED'].includes(item.status)) throw new BadRequestException('This challenge cannot be submitted from its current stage.'); item.status = 'SUBMITTED'; this.recordDemoAudit('CHALLENGE_SUBMITTED', 'Challenge', id, author.name); void this.notifications.notify(author.id,'Challenge submitted','Your challenge entered the human review queue.'); return { ...item, demoMode: true }; }
  }
  async transition(id: string, decision: ReviewDto['decision'], reason: string, reviewer: { id: string; name: string; role: Role }, privateNotes?: string): Promise<Challenge> {
    const next = decision as ChallengeStatus;
    try {
      const result = await this.prisma.$transaction(async tx => {
        const current = await tx.challenge.findFirst({ where: { OR: [{ id }, { slug: id }] } });
        if (!current) throw new NotFoundException('Challenge not found');
        let currentStatus = current.status as ChallengeStatus;
        if (currentStatus === 'SUBMITTED') { await tx.challenge.update({ where: { id: current.id }, data: { status: 'UNDER_REVIEW' } }); currentStatus = 'UNDER_REVIEW'; }
        if (!allowed[currentStatus].includes(next)) throw new BadRequestException(`Invalid lifecycle transition from ${currentStatus} to ${next}`);
        const user = await this.demoAuthor(tx, reviewer.id, reviewer.name, reviewer.role);
        const updated = await tx.challenge.update({ where: { id: current.id }, data: { status: next, ...(next === 'PUBLISHED' ? { publishedAt: new Date() } : {}) }, include: { category: { select: { slug: true } }, _count: { select: { solutions: true } } } });
        await tx.review.create({ data: { decision, reason, privateNotes, reviewerId: user.id, challengeId: current.id } });
        await tx.challengeActivity.create({ data: { challengeId: current.id, actorId: user.id, action: `CHALLENGE_${decision}`, fromStatus: currentStatus, toStatus: next, reason, isPublic: next === 'PUBLISHED' } });
        await tx.auditLog.create({ data: { actorId: user.id, action: `CHALLENGE_${decision}`, entityType: 'Challenge', entityId: current.id, reason } });
        await tx.notification.create({ data: { userId: current.authorId, title: 'Challenge reviewed', body: `A reviewer marked your challenge ${decision.toLowerCase().replace('_', ' ')}. Reason: ${reason.slice(0, 300)}` } });
        return updated;
      }); return this.map(result);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      const item = this.items.find(x => x.id === id || x.slug === id); if (!item) throw new NotFoundException('Challenge not found'); const base = item.status === 'SUBMITTED' ? 'UNDER_REVIEW' : item.status; if (!allowed[base].includes(next)) throw new BadRequestException(`Invalid lifecycle transition from ${base} to ${next}`); item.status = next; this.recordDemoAudit(`CHALLENGE_${decision}`, 'Challenge', id, reviewer.name, reason); const owner=this.owners.get(id);if(owner)void this.notifications.notify(owner,'Challenge reviewed',`A reviewer marked your challenge ${decision.toLowerCase().replace('_',' ')}. Reason: ${reason.slice(0,250)}`); return { ...item, demoMode: true };
    }
  }
  async transitionStatus(id: string, status: ChallengeStatus, reason: string, actor: { id: string; name: string; role: Role }, outcome?: string) {
    try { return await this.prisma.$transaction(async tx => {
      const current = await tx.challenge.findFirst({ where: { OR: [{ id }, { slug: id }] } }); if (!current) throw new NotFoundException('Challenge not found');
      if (!allowed[current.status].includes(status)) throw new BadRequestException(`Invalid lifecycle transition from ${current.status} to ${status}`);
      if (status === 'OUTCOME_PUBLISHED' && !outcome?.trim()) throw new BadRequestException('An outcome update is required before publishing.');
      const user = await this.demoAuthor(tx, actor.id, actor.name, actor.role);
      const updated = await tx.challenge.update({ where: { id: current.id }, data: { status, ...(status === 'PUBLISHED' ? { publishedAt: new Date() } : {}), ...(status === 'CLOSED' ? { closedAt: new Date() } : {}), ...(status === 'OUTCOME_PUBLISHED' ? { outcome } : {}) }, include: { category: { select: { slug: true } }, _count: { select: { solutions: true } } } });
      await tx.challengeActivity.create({ data: { challengeId: current.id, actorId: user.id, action: `STATUS_${status}`, fromStatus: current.status, toStatus: status, reason, isPublic: ['PUBLISHED','IMPLEMENTING','OUTCOME_PUBLISHED','CLOSED'].includes(status) } });
      await tx.auditLog.create({ data: { actorId: user.id, action: `CHALLENGE_STATUS_${status}`, entityType: 'Challenge', entityId: current.id, reason } });
      await tx.notification.create({ data: { userId: current.authorId, title: 'Challenge progress updated', body: `${status.replaceAll('_',' ')}: ${reason.slice(0, 250)}` } }); return this.map(updated);
    }); } catch (error) { if (error instanceof NotFoundException || error instanceof BadRequestException) throw error; const item = this.items.find(x => x.id === id || x.slug === id); if (!item) throw new NotFoundException('Challenge not found'); if (!allowed[item.status].includes(status)) throw new BadRequestException(`Invalid lifecycle transition from ${item.status} to ${status}`); item.status = status; if (status === 'OUTCOME_PUBLISHED' && outcome) item.impact = outcome; this.recordDemoAudit(`CHALLENGE_STATUS_${status}`, 'Challenge', id, actor.name, reason);const owner=this.owners.get(id);if(owner)void this.notifications.notify(owner,'Challenge progress updated',`${status.replaceAll('_',' ')}: ${reason.slice(0,250)}`);return { ...item, demoMode: true }; }
  }
  async getReviewQueue(): Promise<Challenge[]> {
    try { const records = await this.prisma.challenge.findMany({ where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'] } }, include: { category: { select: { slug: true } }, _count: { select: { solutions: true } } }, orderBy: { createdAt: 'asc' } }); return records.map(x => this.map(x)); }
    catch { return this.items.filter(x => ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'].includes(x.status)); }
  }
  syncDemoStatus(id: string, status: ChallengeStatus) { const item = this.items.find(x => x.id === id || x.slug === id); if (item) item.status = status; }
  async activity(id: string) { try { const challenge = await this.prisma.challenge.findFirst({ where: { OR: [{ id }, { slug: id }], status: { in: [...publicStatuses] } }, select: { id: true } }); if (!challenge) throw new NotFoundException('Published challenge not found'); return this.prisma.challengeActivity.findMany({ where: { challengeId: challenge.id, isPublic: true }, select: { action: true, fromStatus: true, toStatus: true, reason: true, createdAt: true }, orderBy: { createdAt: 'asc' } }); } catch { return []; } }
  async reviewHistory(id: string, viewer: { id: string; role: Role }) {
    const challenge = await this.prisma.challenge.findFirst({ where: { OR: [{ id }, { slug: id }] }, select: { id: true, authorId: true } }).catch(() => null);
    if (challenge && challenge.authorId !== viewer.id && !['OFFICIAL','ADMIN'].includes(viewer.role)) throw new BadRequestException('Review history is private to the contributor and authorized reviewers.');
    if (!challenge) return this.demoAudit.filter(x => x.entityId === id).map(x => ({ action:x.action,reason:x.reason,createdAt:x.createdAt }));
    return this.prisma.review.findMany({ where: { challengeId: challenge.id }, include: { reviewer: { select: { name: true, role: true } } }, orderBy: { createdAt: 'asc' } }).then(rows=>rows.map(({privateNotes,...row})=>({...row,privateNotes:['OFFICIAL','ADMIN'].includes(viewer.role)?privateNotes:undefined})));
  }
  async stats() {
    try { const [published, openForSolutions, solutions, communities] = await Promise.all([this.prisma.challenge.count({ where: { status: { in: [...publicStatuses] } } }), this.prisma.challenge.count({ where: { status: 'PUBLISHED' } }), this.prisma.solution.count(), this.prisma.challenge.findMany({ where: { status: { in: [...publicStatuses] } }, select: { location: true } })]); return { published, openForSolutions, solutions, communities: new Set(communities.map(x => x.location.split(',').at(-1)?.trim())).size }; }
    catch { return { published: this.items.filter(x => publicStatuses.includes(x.status as (typeof publicStatuses)[number])).length, openForSolutions: this.items.filter(x => x.status === 'PUBLISHED').length, solutions: this.items.reduce((sum, x) => sum + x.solutionsCount, 0), communities: new Set(this.items.map(x => x.location.split(',').at(-1)?.trim())).size }; }
  }
}
