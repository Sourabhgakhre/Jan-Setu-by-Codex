import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser, SessionAuthGuard } from './auth.guard';
import type { AuthUser } from './auth.service';
import { DashboardService } from './dashboard.service';
@Controller('dashboard')
@UseGuards(SessionAuthGuard)
export class DashboardController {
  constructor(private readonly service: DashboardService) {}
  @Get() summary(@CurrentUser() user: AuthUser) { return this.service.summary(user); }
}
