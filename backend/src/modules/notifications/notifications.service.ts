import { Injectable, Logger } from '@nestjs/common';
import { env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { QueueService } from '../queue/queue.service';

/** Delivers queued emails (notifications queue) and builds daily digests. */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('Notifications');
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly queues: QueueService,
  ) {}

  async sendAlertEmail(notificationId: string) {
    const n = await this.prisma.notification.findUnique({ where: { id: notificationId }, include: { user: true } });
    if (!n || n.status !== 'PENDING') return;
    try {
      const r = await this.mail.send({
        to: n.user.email,
        subject: n.title,
        lines: [n.body, 'You get this email because alerts are on for your workspace. Change this in Settings → Notifications.'],
        action: n.link ? { label: 'View in Price Monitor', url: `${env().APP_URL}${n.link}` } : undefined,
      });
      await this.prisma.notification.update({ where: { id: n.id }, data: { status: 'SENT', sentAt: new Date(), providerMessageId: r.id } });
    } catch (e) {
      await this.prisma.notification.update({ where: { id: n.id }, data: { error: (e as Error).message.slice(0, 500) } });
      throw e; // let BullMQ retry
    }
  }

  /**
   * Digest: every minute, find workspaces whose digest time (in their timezone) is now and send one email per user
   * with all pending email notifications.
   */
  async queueDigests() {
    const settings = await this.prisma.alertSetting.findMany({ where: { userId: null, productId: null, type: null, emailMode: 'DIGEST' }, include: { organization: true } });
    let queued = 0;
    for (const s of settings) {
      const local = new Intl.DateTimeFormat('en-GB', { timeZone: s.organization.timezone || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
      if (local !== s.digestTime) continue;
      await this.queues.add('notifications', 'digest', { kind: 'digest', organizationId: s.organizationId }, { jobId: `digest:${s.organizationId}:${new Date().toISOString().slice(0, 10)}` });
      queued++;
    }
    return queued;
  }

  async sendDigest(organizationId: string) {
    const pending = await this.prisma.notification.findMany({ where: { organizationId, channel: 'EMAIL', status: 'PENDING' }, include: { user: true }, orderBy: { createdAt: 'asc' } });
    const byUser = new Map<string, typeof pending>();
    for (const n of pending) byUser.set(n.userId, [...(byUser.get(n.userId) ?? []), n]);
    for (const list of byUser.values()) {
      const user = list[0]!.user;
      const lines = [`Here is what changed in the last day (${list.length} alert${list.length === 1 ? '' : 's'}):`, ...list.slice(0, 50).map((n) => `• ${n.body}`)];
      if (list.length > 50) lines.push(`…and ${list.length - 50} more.`);
      await this.mail.send({ to: user.email, subject: `Your Price Monitor digest — ${list.length} alert${list.length === 1 ? '' : 's'}`, lines, action: { label: 'Open alerts', url: `${env().APP_URL}/app/alerts` } });
      await this.prisma.notification.updateMany({ where: { id: { in: list.map((n) => n.id) } }, data: { status: 'SENT', sentAt: new Date() } });
    }
  }
}
