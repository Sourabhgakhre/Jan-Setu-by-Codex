import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const connectionString = process.env.DATABASE_URL ?? 'postgresql://jansetu:j_local_dev@localhost:5432/jansetu?schema=public';
    super({ adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 2000 }) });
  }
  async onModuleDestroy() { await this.$disconnect(); }
}
