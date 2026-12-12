import { Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, NoOrg } from '../../common/decorators';
import { PrismaService } from '../../prisma/prisma.service';

/** In-app notification feed for the current user (bell menu). */
@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
@NoOrg()
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@CurrentUser() u: AuthUser) {
    return this.prisma.notification.findMany({
      where: { userId: u.id, channel: 'IN_APP' },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, title: true, body: true, link: true, status: true, createdAt: true, alertId: true },
    });
  }

  @Get('unread-count')
  unread(@CurrentUser() u: AuthUser) {
    return this.prisma.notification.count({ where: { userId: u.id, channel: 'IN_APP', status: { not: 'READ' } } });
  }

  @Patch(':id/read')
  async read(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    await this.prisma.notification.updateMany({ where: { id, userId: u.id }, data: { status: 'READ' } });
    return { ok: true };
  }

  @Post('read-all')
  async readAll(@CurrentUser() u: AuthUser) {
    await this.prisma.notification.updateMany({ where: { userId: u.id, channel: 'IN_APP', status: { not: 'READ' } }, data: { status: 'READ' } });
    return { ok: true };
  }
}
