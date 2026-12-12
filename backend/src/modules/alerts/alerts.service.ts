import { Injectable, Logger } from '@nestjs/common';
import type { AlertType } from '@prisma/client';
import { changePct, num, round2 } from '../../common/money';
import { NotFound } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';
import { AlertEvaluateJob, NotificationJob, QueueService } from '../queue/queue.service';

export const ALERT_TYPES: AlertType[] = ['PRICE_INCREASE', 'PRICE_DECREASE', 'OUT_OF_STOCK', 'BACK_IN_STOCK', 'BELOW_TARGET', 'MONITORING_FAILURE'];

export interface AlertRuleIn {
  type: AlertType;
  inApp: boolean;
  email: boolean;
}
export interface OverrideIn {
  productId: string;
  threshold: number;
  thresholdType: 'PERCENT' | 'AMOUNT';
  muted: boolean;
}
export interface SettingsIn {
  rules: AlertRuleIn[];
  overrides?: OverrideIn[];
  threshold?: number;
  thresholdType?: 'PERCENT' | 'AMOUNT';
  emailMode?: 'INSTANT' | 'DIGEST';
  digestTime?: string;
}

/**
 * Storage layout in alert_settings:
 *  - workspace defaults: productId null, type null  -> threshold, emailMode, digestTime
 *  - per-type channels:  productId null, type set   -> inApp, email
 *  - product override:   productId set,  type null  -> threshold, muted
 */
@Injectable()
export class AlertsService {
  private readonly logger = new Logger('Alerts');
  constructor(
    private readonly prisma: PrismaService,
    private readonly queues: QueueService,
  ) {}

  /* ---------------------------------------------------------------- list / read */

  async list(organizationId: string, q: { page: number; limit: number; type?: string; unread?: boolean; productId?: string }) {
    const where = {
      organizationId,
      ...(q.type ? { type: q.type as AlertType } : {}),
      ...(q.unread ? { isRead: false } : {}),
      ...(q.productId ? { productId: q.productId } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.alert.findMany({ where, include: { product: { select: { name: true } }, competitor: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.limit, take: q.limit }),
      this.prisma.alert.count({ where }),
    ]);
    return {
      total,
      items: rows.map((a) => ({
        id: a.id, type: a.type, productId: a.productId, competitorId: a.competitorId ?? undefined, competitorProductId: a.competitorProductId ?? undefined,
        oldValue: num(a.oldValue) ?? undefined, newValue: num(a.newValue) ?? undefined, changePercent: num(a.changePercent) ?? undefined,
        message: a.message, isRead: a.isRead, createdAt: a.createdAt, productName: a.product.name, competitorName: a.competitor?.name,
      })),
    };
  }

  unreadCount(organizationId: string) {
    return this.prisma.alert.count({ where: { organizationId, isRead: false } });
  }

  async markRead(organizationId: string, id: string, isRead: boolean) {
    const r = await this.prisma.alert.updateMany({ where: { id, organizationId }, data: { isRead, readAt: isRead ? new Date() : null } });
    if (!r.count) throw NotFound('Alert');
    return { ok: true };
  }

  async markAllRead(organizationId: string) {
    await this.prisma.alert.updateMany({ where: { organizationId, isRead: false }, data: { isRead: true, readAt: new Date() } });
    return { ok: true };
  }

  /* ---------------------------------------------------------------- settings */

  async settings(organizationId: string) {
    const rows = await this.prisma.alertSetting.findMany({ where: { organizationId, userId: null }, include: { product: { select: { name: true } } } });
    const defaults = rows.find((r) => !r.productId && !r.type);
    const rules = ALERT_TYPES.map((type) => {
      const r = rows.find((x) => !x.productId && x.type === type);
      return { type, inApp: r?.inApp ?? true, email: r?.email ?? type !== 'BACK_IN_STOCK' };
    });
    return {
      rules,
      threshold: num(defaults?.thresholdType === 'AMOUNT' ? defaults.thresholdAmount : defaults?.thresholdPercent) ?? 1,
      thresholdType: defaults?.thresholdType ?? 'PERCENT',
      emailMode: defaults?.emailMode ?? 'INSTANT',
      digestTime: defaults?.digestTime ?? '08:00',
      overrides: rows
        .filter((r) => r.productId && !r.type)
        .map((r) => ({ productId: r.productId!, productName: r.product?.name ?? '', threshold: num(r.thresholdType === 'AMOUNT' ? r.thresholdAmount : r.thresholdPercent) ?? 0, thresholdType: r.thresholdType, muted: r.muted })),
    };
  }

  async saveSettings(organizationId: string, s: SettingsIn) {
    const current = await this.settings(organizationId);
    const threshold = s.threshold ?? current.threshold;
    const thresholdType = s.thresholdType ?? current.thresholdType;
    const productIds = (s.overrides ?? []).map((o) => o.productId);
    if (productIds.length) {
      const owned = await this.prisma.product.count({ where: { id: { in: productIds }, organizationId } });
      if (owned !== new Set(productIds).size) throw NotFound('Product');
    }
    await this.prisma.$transaction([
      this.prisma.alertSetting.deleteMany({ where: { organizationId, userId: null, ...(s.overrides ? {} : { productId: null }) } }),
      this.prisma.alertSetting.create({
        data: {
          organizationId, thresholdType, emailMode: s.emailMode ?? current.emailMode, digestTime: s.digestTime ?? current.digestTime,
          thresholdPercent: thresholdType === 'PERCENT' ? threshold : null, thresholdAmount: thresholdType === 'AMOUNT' ? threshold : null,
        },
      }),
      this.prisma.alertSetting.createMany({ data: s.rules.filter((r) => ALERT_TYPES.includes(r.type)).map((r) => ({ organizationId, type: r.type, inApp: r.inApp, email: r.email })) }),
      ...(s.overrides
        ? [this.prisma.alertSetting.createMany({
            data: s.overrides.map((o) => ({
              organizationId, productId: o.productId, thresholdType: o.thresholdType, muted: o.muted,
              thresholdPercent: o.thresholdType === 'PERCENT' ? o.threshold : null, thresholdAmount: o.thresholdType === 'AMOUNT' ? o.threshold : null,
            })),
          })]
        : []),
    ]);
    return { ok: true };
  }

  /* ---------------------------------------------------------------- evaluation (worker) */

  /** alert-evaluate job: decide which alerts a change produces, store them and fan out notifications. */
  async evaluate(job: AlertEvaluateJob) {
    const cp = await this.prisma.competitorProduct.findUnique({ where: { id: job.competitorProductId }, include: { product: true, competitor: true } });
    if (!cp) return { created: 0 };
    const cfg = await this.settings(cp.organizationId);
    const override = cfg.overrides.find((o) => o.productId === cp.productId);
    if (override?.muted) return { created: 0 };
    const threshold = override ? { value: override.threshold, type: override.thresholdType } : { value: cfg.threshold, type: cfg.thresholdType };

    const p = cp.product.name;
    const c = cp.competitor.name;
    const cur = cp.currency;
    const fmt = (n: number | null) => (n === null ? '—' : `${cur} ${n.toFixed(2)}`);
    const out: { type: AlertType; message: string; oldValue?: number | null; newValue?: number | null; changePercent?: number | null }[] = [];

    if (job.failed) {
      out.push({ type: 'MONITORING_FAILURE', message: `We could not read the price of ${p} on ${c} after several attempts. ${cp.lastErrorMessage ?? ''}`.trim() });
    } else {
      const { previousPrice: a, newPrice: b } = job;
      const pct = changePct(a, b);
      if (a !== null && b !== null && a !== b) {
        const diff = Math.abs(b - a);
        const passes = threshold.type === 'AMOUNT' ? diff >= threshold.value : Math.abs(pct ?? 0) >= threshold.value;
        if (passes) {
          const up = b > a;
          out.push({
            type: up ? 'PRICE_INCREASE' : 'PRICE_DECREASE',
            message: `${c} ${up ? 'raised' : 'dropped'} the price of ${p} from ${fmt(a)} to ${fmt(b)} (${pct !== null && pct > 0 ? '+' : ''}${pct ?? 0}%).`,
            oldValue: a, newValue: b, changePercent: pct,
          });
        }
        const own = num(cp.product.sellingPrice)!;
        const target = num(cp.product.targetPrice);
        const line = target ?? own;
        if (a >= line && b < line) {
          out.push({ type: 'BELOW_TARGET', message: `${c} now sells ${p} for ${fmt(b)}, below your ${target !== null ? 'target' : 'price'} of ${fmt(line)}.`, oldValue: a, newValue: b, changePercent: pct });
        }
      }
      if (job.previousAvailability !== 'OUT_OF_STOCK' && job.newAvailability === 'OUT_OF_STOCK') out.push({ type: 'OUT_OF_STOCK', message: `${p} is out of stock on ${c}.` });
      if (job.previousAvailability === 'OUT_OF_STOCK' && job.newAvailability === 'IN_STOCK') out.push({ type: 'BACK_IN_STOCK', message: `${p} is back in stock on ${c} at ${fmt(job.newPrice)}.` });
    }

    let created = 0;
    for (const a of out) {
      const rule = cfg.rules.find((r) => r.type === a.type)!;
      if (!rule.inApp && !rule.email) continue;
      const alert = await this.prisma.alert.create({
        data: {
          organizationId: cp.organizationId, productId: cp.productId, competitorId: cp.competitorId, competitorProductId: cp.id, type: a.type, message: a.message,
          oldValue: a.oldValue ?? null, newValue: a.newValue ?? null, changePercent: a.changePercent !== undefined && a.changePercent !== null ? round2(a.changePercent) : null,
          isRead: !rule.inApp,
        },
      });
      created++;
      await this.fanOut(alert.id, cp.organizationId, a.type, a.message, rule, cfg.emailMode, cp.productId);
    }
    return { created };
  }

  private async fanOut(alertId: string, organizationId: string, type: AlertType, message: string, rule: { inApp: boolean; email: boolean }, emailMode: 'INSTANT' | 'DIGEST', productId: string) {
    const members = await this.prisma.organizationMember.findMany({ where: { organizationId, joinedAt: { not: null }, userId: { not: null } }, include: { user: true } });
    const title = TITLES[type];
    const link = `/app/products/${productId}`;
    for (const m of members) {
      const prefs = (m.user!.preferences ?? {}) as { emailAlerts?: boolean };
      if (rule.inApp) await this.prisma.notification.create({ data: { userId: m.userId!, organizationId, alertId, channel: 'IN_APP', title, body: message, link, status: 'SENT', sentAt: new Date() } });
      if (rule.email && prefs.emailAlerts !== false && m.user!.status === 'ACTIVE') {
        const n = await this.prisma.notification.create({ data: { userId: m.userId!, organizationId, alertId, channel: 'EMAIL', title, body: message, link, status: 'PENDING' } });
        if (emailMode === 'INSTANT') {
          const job: NotificationJob = { kind: 'alert-email', notificationId: n.id };
          await this.queues.add('notifications', 'alert-email', job, { attempts: 5, backoff: { type: 'exponential', delay: 60_000 } });
        }
      }
    }
  }
}

const TITLES: Record<AlertType, string> = {
  PRICE_INCREASE: 'Competitor price increased',
  PRICE_DECREASE: 'Competitor price dropped',
  OUT_OF_STOCK: 'Competitor out of stock',
  BACK_IN_STOCK: 'Competitor back in stock',
  BELOW_TARGET: 'Competitor below your price',
  MONITORING_FAILURE: 'Price check failing',
};
