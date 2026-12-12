import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ChallengesService } from './challenges.service';
import { ChallengeStatusDto, CreateChallengeDto, ReviewDto } from './challenges.dto';
import { CurrentUser, Roles, RolesGuard, SessionAuthGuard, type AuthRequest } from './auth.guard';

@Controller('challenges')
export class ChallengesController {
  constructor(private readonly service: ChallengesService) {}
  @Get('public') list(@Query('q') q = '', @Query('category') category = '', @Query('location') location = '', @Query('status') status = '', @Query('page') page = '1', @Query('limit') limit = '12') { return this.service.list(q, category, location, status, Number(page) || 1, Number(limit) || 12); }
  @Get('categories') categories() { return this.service.categories(); }
  @Get('stats') stats() { return this.service.stats(); }
  @Get('mine') @UseGuards(SessionAuthGuard) mine(@CurrentUser() user: NonNullable<AuthRequest['user']>, @Query('page') page = '1', @Query('limit') limit = '20') { return this.service.myChallenges(user.id, Number(page) || 1, Number(limit) || 20); }
  @Get('review-queue') @UseGuards(SessionAuthGuard, RolesGuard) @Roles('OFFICIAL', 'ADMIN') queue() { return this.service.getReviewQueue(); }
  @Get(':id/activity') activity(@Param('id') id: string) { return this.service.activity(id); }
  @Get(':id/reviews') @UseGuards(SessionAuthGuard) reviews(@Param('id') id: string, @CurrentUser() user: NonNullable<AuthRequest['user']>) { return this.service.reviewHistory(id,user); }
  @Get(':id') get(@Param('id') id: string) { return this.service.get(id); }
  @Post() @UseGuards(SessionAuthGuard, RolesGuard) @Roles('CITIZEN', 'INNOVATOR', 'ADMIN') create(@Body() body: CreateChallengeDto, @CurrentUser() user: NonNullable<AuthRequest['user']>) { return this.service.create(body, user); }
  @Patch(':id') @UseGuards(SessionAuthGuard) update(@Param('id') id: string, @Body() body: CreateChallengeDto, @CurrentUser() user: NonNullable<AuthRequest['user']>) { return this.service.updateDraft(id, body, user); }
  @Post(':id/submit') @UseGuards(SessionAuthGuard, RolesGuard) @Roles('CITIZEN', 'INNOVATOR', 'ADMIN') submit(@Param('id') id: string, @CurrentUser() user: NonNullable<AuthRequest['user']>) { return this.service.submit(id, user); }
  @Post(':id/review') @UseGuards(SessionAuthGuard, RolesGuard) @Roles('OFFICIAL', 'ADMIN') review(@Param('id') id: string, @Body() body: ReviewDto, @CurrentUser() user: NonNullable<AuthRequest['user']>) { return this.service.transition(id, body.decision, body.reason, user, body.privateNotes); }
  @Post(':id/status') @UseGuards(SessionAuthGuard, RolesGuard) @Roles('OFFICIAL', 'ADMIN') status(@Param('id') id: string, @Body() body: ChallengeStatusDto, @CurrentUser() user: NonNullable<AuthRequest['user']>) { return this.service.transitionStatus(id, body.status, body.reason, user, body.outcome); }
}
