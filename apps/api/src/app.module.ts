import { Module } from '@nestjs/common';
import { ChallengesController } from './challenges.controller';
import { ChallengesService } from './challenges.service';
import { HealthController } from './health.controller';
import { RolesGuard, SessionAuthGuard } from './auth.guard';
import { SolutionsController } from './solutions.controller';
import { SolutionsService } from './solutions.service';
import { PrismaService } from './prisma.service';
import { AdminController } from './admin.controller';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({ controllers: [HealthController, AuthController, ChallengesController, SolutionsController, AdminController, NotificationsController, DashboardController], providers: [ChallengesService, SolutionsService, SessionAuthGuard, RolesGuard, PrismaService, AuthService, NotificationsService, DashboardService] })
export class AppModule {}
