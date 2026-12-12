import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentUser, Roles, RolesGuard, SessionAuthGuard } from './auth.guard';
import type { AuthUser } from './auth.service';
import { CreateSolutionDto, ReviewSolutionDto } from './solutions.dto';
import { SolutionsService } from './solutions.service';
@Controller()
export class SolutionsController {
  constructor(private readonly service: SolutionsService) {}
  @Get('challenges/:id/solutions') list(@Param('id') id: string) { return this.service.list(id); }
  @Get('solutions/review-queue') @UseGuards(SessionAuthGuard, RolesGuard) @Roles('OFFICIAL', 'ADMIN') queue() { return this.service.queue(); }
  @Get('solutions/:id') @UseGuards(SessionAuthGuard) get(@Param('id') id: string, @CurrentUser() user: AuthUser) { return this.service.get(id, user); }
  @Post('challenges/:id/solutions') @UseGuards(SessionAuthGuard, RolesGuard) @Roles('INNOVATOR', 'CITIZEN', 'ADMIN') create(@Param('id') id: string, @Body() body: CreateSolutionDto, @CurrentUser() user: AuthUser) { return this.service.create(id, user, body); }
  @Patch('solutions/:id') @UseGuards(SessionAuthGuard, RolesGuard) @Roles('INNOVATOR', 'CITIZEN', 'ADMIN') update(@Param('id') id: string, @Body() body: CreateSolutionDto, @CurrentUser() user: AuthUser) { return this.service.update(id, user, body); }
  @Post('solutions/:id/submit') @UseGuards(SessionAuthGuard, RolesGuard) @Roles('INNOVATOR', 'CITIZEN', 'ADMIN') submit(@Param('id') id: string, @CurrentUser() user: AuthUser) { return this.service.submit(id, user); }
  @Post('solutions/:id/review') @UseGuards(SessionAuthGuard, RolesGuard) @Roles('OFFICIAL', 'ADMIN') review(@Param('id') id: string, @Body() body: ReviewSolutionDto, @CurrentUser() user: AuthUser) { return this.service.review(id, body.status, body.reason, user); }
}
