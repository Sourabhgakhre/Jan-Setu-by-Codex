import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';
@Injectable()
export class NotificationsService {
  private readonly local: { id: string; userId: string; title: string; body: string; createdAt: Date; readAt: Date | null }[] = [];
  constructor(private readonly prisma: PrismaService) {}
  async notify(userId: string, title: string, body: string) { try { return await this.prisma.notification.create({ data: { userId, title, body } }); } catch { const item = { id: `demo-notice-${Date.now()}`, userId, title, body, createdAt: new Date(), readAt: null }; this.local.unshift(item); return item; } }
  async list(userId: string, page = 1, limit = 20) {
    const safePage = Math.max(1, page); const safeLimit = Math.max(1, Math.min(50, limit));
    try { const where = { userId }; const [data,total,unread] = await Promise.all([this.prisma.notification.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (safePage-1)*safeLimit, take: safeLimit }),this.prisma.notification.count({where}),this.prisma.notification.count({where:{userId,readAt:null}})]); return { data, unread, pagination:{page:safePage,limit:safeLimit,total,pages:Math.ceil(total/safeLimit)} }; }
    catch { const rows=this.local.filter(x=>x.userId===userId);return {data:rows.slice((safePage-1)*safeLimit,safePage*safeLimit),unread:rows.filter(x=>!x.readAt).length,pagination:{page:safePage,limit:safeLimit,total:rows.length,pages:Math.ceil(rows.length/safeLimit)}}; }
  }
  async markRead(id: string, userId: string) { try { const result = await this.prisma.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } }); return { read: result.count > 0 }; } catch { const row=this.local.find(x=>x.id===id&&x.userId===userId);if(!row)return {read:false};row.readAt=new Date();return {read:true}; } }
}
