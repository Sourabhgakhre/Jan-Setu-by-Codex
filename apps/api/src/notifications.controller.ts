import { Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, SessionAuthGuard } from './auth.guard';
import type { AuthUser } from './auth.service';
import { NotificationsService } from './notifications.service';
@Controller('notifications')
@UseGuards(SessionAuthGuard)
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}
  @Get() list(@CurrentUser() user: AuthUser, @Query('page') page='1', @Query('limit') limit='20') { return this.service.list(user.id,Number(page)||1,Number(limit)||20); }
  @Patch(':id/read') read(@Param('id') id: string, @CurrentUser() user: AuthUser) { return this.service.markRead(id,user.id); }
}
