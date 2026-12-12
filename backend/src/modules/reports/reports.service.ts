import { Injectable, Logger } from '@nestjs/common';
import type { Frequency, Report, ReportFormat, ReportType } from '@prisma/client';
import { AppError, NotFound } from '../../common/errors';
import { num } from '../../common/money';
import { Column, Row, toCsv, toXlsx } from '../../common/tabular';
import { env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { PlanLimitsService } from '../billing/plan-limits.service';
import { MailService } from '../mail/mail.service';
import { QueueService, ReportJob } from '../queue/queue.service';
import { StorageService } from '../storage/storage.service';
import { productRow } from '../catalog/views';

export const REPORT_TTL_DAYS = 30;
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export interface ScheduleIn {
  id?: string;
  name: string;
  type: ReportType;
  format: ReportFormat;
  frequency: Frequency;
  day: string;
  time: string;
  recipients: string[];
  active: boolean;
}

@Injectable()
export class ReportsService {
  private readonly logger = new Logger('Reports');
  constructor(
    private readonly prisma: PrismaService,
    private readonly queues: QueueService,
    private readonly storage: StorageService,
    private readonly mail: MailService,
    private readonly limits: PlanLimitsService,
  ) {}

  private view = (r: Report) => ({
    id: r.id, name: r.name, type: r.type, format: r.format, status: r.status, rows: r.rowCount, createdBy: r.createdByName,
    createdAt: r.createdAt, expiresAt: r.expiresAt, error: r.error ?? undefined, filters: r.filters,
  });

  async list(organizationId: string) {
    const rows = await this.prisma.report.findMany({ where: { organizationId }, orderBy: { createdAt: 'desc' }, take: 200 });
    return rows.map(this.view);
  }

  async generate(organizationId: string, user: { id: string; name: string } | null, input: { name: string; type: ReportType; format: ReportFormat; filters?: object }, scheduleId?: string) {
    const running = await this.prisma.report.count({ where: { organizationId, status: { in: ['QUEUED', 'PROCESSING'] } } });
    if (running >= 5) throw new AppError('TOO_MANY_REPORTS', 'Several reports are still being prepared. Try again when they finish.', 429);
    const r = await this.prisma.report.create({
      data: {
        organizationId, createdById: user?.id, createdByName: user?.name ?? 'Schedule', scheduleId, name: input.name, type: input.type, format: input.format,
        filters: (input.filters ?? {}) as object, expiresAt: new Date(Date.now() + REPORT_TTL_DAYS * 864e5),
      },
    });
    const job: ReportJob = { reportId: r.id };
    await this.queues.add('reports', 'generate', job, { attempts: 2, backoff: { type: 'fixed', delay: 30_000 } });
    return this.view(r);
  }

  async regenerate(organizationId: string, id: string, user: { id: string; name: string }) {
    const r = await this.prisma.report.findFirst({ where: { id, organizationId } });
    if (!r) throw NotFound('Report');
    return this.generate(organizationId, user, { name: r.name, type: r.type, format: r.format, filters: r.filters as object });
  }

  async remove(organizationId: string, id: string) {
    const r = await this.prisma.report.findFirst({ where: { id, organizationId } });
    if (!r) throw NotFound('Report');
    if (r.fileKey) await this.storage.remove(r.fileKey);
    await this.prisma.report.delete({ where: { id } });
    return { ok: true };
  }

  async download(organizationId: string, id: string) {
    const r = await this.prisma.report.findFirst({ where: { id, organizationId } });
    if (!r) throw NotFound('Report');
    if (r.status !== 'READY' || !r.fileKey) throw new AppError('NOT_READY', 'This report is not ready yet.', 409);
    if (r.expiresAt < new Date()) throw new AppError('EXPIRED', 'This report has expired. Generate it again.', 410);
    const safeName = r.name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'report';
    return { buffer: await this.storage.get(r.fileKey), filename: `${safeName}.${r.format.toLowerCase()}`, format: r.format };
  }

  /* ---------------------------------------------------------------- building (worker) */

  async build(reportId: string) {
    const r = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!r) return;
    await this.prisma.report.update({ where: { id: r.id }, data: { status: 'PROCESSING' } });
    try {
      const sheet = await this.data(r.organizationId, r.type, r.filters as { days?: number });
      const file = r.format === 'XLSX' ? await toXlsx([{ name: sheet.title, columns: sheet.columns, rows: sheet.rows }], r.name) : toCsv(sheet.columns, sheet.rows);
      const key = `reports/${r.organizationId}/${r.id}.${r.format.toLowerCase()}`;
      await this.storage.put(key, file);
      await this.prisma.report.update({ where: { id: r.id }, data: { status: 'READY', fileKey: key, rowCount: sheet.rows.length, error: null } });
      if (r.scheduleId) await this.emailScheduled(r.id);
    } catch (e) {
      this.logger.error(`report ${r.id} failed: ${(e as Error).message}`);
      await this.prisma.report.update({ where: { id: r.id }, data: { status: 'FAILED', error: 'The report could not be generated. Please try again.' } });
      throw e;
    }
  }

  private async emailScheduled(reportId: string) {
    const r = await this.prisma.report.findUniqueOrThrow({ where: { id: reportId }, include: { schedule: true } });
    if (!r.schedule?.recipients.length || !r.fileKey) return;
    const file = await this.storage.get(r.fileKey);
    await this.mail.send({
      to: r.schedule.recipients,
      subject: `${r.name} — ${new Date().toISOString().slice(0, 10)}`,
      lines: [`Your scheduled report "${r.name}" is attached (${r.rowCount} rows).`, 'You can also download it from Reports in Price Monitor for 30 days.'],
      action: { label: 'Open reports', url: `${env().APP_URL}/app/reports` },
      attachments: [{ filename: `${r.name.replace(/[^\w\- ]+/g, '')}.${r.format.toLowerCase()}`, content: file }],
    });
  }

  private async data(organizationId: string, type: ReportType, filters: { days?: number }): Promise<{ title: string; columns: Column[]; rows: Row[] }> {
    const retention = (await this.limits.limits(organizationId)).historyDays;
    const days = Math.min(filters.days ?? 30, retention ?? 730);
    const since = new Date(Date.now() - days * 864e5);

    if (type === 'COMPARISON') {
      const [products, competitors] = await Promise.all([
        this.prisma.product.findMany({ where: { organizationId, deletedAt: null, status: { not: 'ARCHIVED' } }, include: { competitorProducts: true }, orderBy: { name: 'asc' } }),
        this.prisma.competitor.findMany({ where: { organizationId }, orderBy: { name: 'asc' } }),
      ]);
      const columns: Column[] = [
        { key: 'name', header: 'Product', width: 36 }, { key: 'sku', header: 'SKU' }, { key: 'category', header: 'Category' },
        { key: 'sellingPrice', header: 'My price', numFmt: '#,##0.00' }, { key: 'lowest', header: 'Lowest', numFmt: '#,##0.00' },
        { key: 'highest', header: 'Highest', numFmt: '#,##0.00' }, { key: 'position', header: 'Position' },
        ...competitors.map((c) => ({ key: `c_${c.id}`, header: c.name, numFmt: '#,##0.00' })),
      ];
      const rows = products.map((p) => {
        const r = productRow(p, p.competitorProducts);
        const row: Row = { name: r.name, sku: r.sku, category: r.category, sellingPrice: r.sellingPrice, lowest: r.lowest, highest: r.highest, position: r.position };
        for (const cp of p.competitorProducts) row[`c_${cp.competitorId}`] = num(cp.currentPrice);
        return row;
      });
      return { title: 'Comparison', columns, rows };
    }

    if (type === 'COMPETITOR') {
      const cps = await this.prisma.competitorProduct.findMany({ where: { organizationId }, include: { product: true, competitor: true }, orderBy: [{ competitor: { name: 'asc' } }] });
      return {
        title: 'Competitors',
        columns: [
          { key: 'competitor', header: 'Competitor', width: 22 }, { key: 'product', header: 'Product', width: 36 }, { key: 'sku', header: 'SKU' },
          { key: 'myPrice', header: 'My price', numFmt: '#,##0.00' }, { key: 'price', header: 'Their price', numFmt: '#,##0.00' },
          { key: 'gap', header: 'Gap %', numFmt: '0.0' }, { key: 'availability', header: 'Availability' }, { key: 'status', header: 'Monitoring' },
          { key: 'lastChecked', header: 'Last checked', width: 22 }, { key: 'url', header: 'URL', width: 50 },
        ],
        rows: cps.map((c) => {
          const price = num(c.currentPrice);
          const own = num(c.product.sellingPrice)!;
          return {
            competitor: c.competitor.name, product: c.product.name, sku: c.product.sku, myPrice: own, price,
            gap: price !== null ? Math.round(((price - own) / own) * 1000) / 10 : null, availability: c.availability, status: c.monitoringStatus,
            lastChecked: c.lastCheckedAt, url: c.url,
          };
        }),
      };
    }

    const history = await this.prisma.priceHistory.findMany({
      where: { organizationId, recordedAt: { gte: since }, ...(type === 'CHANGES' ? { source: 'COMPETITOR', previousPrice: { not: null }, changePercent: { not: 0 } } : {}) },
      include: { product: true, competitorProduct: { include: { competitor: true } } },
      orderBy: { recordedAt: 'desc' },
      take: 100_000,
    });
    return {
      title: type === 'CHANGES' ? 'Price changes' : 'Price history',
      columns: [
        { key: 'date', header: 'Date', width: 22 }, { key: 'product', header: 'Product', width: 36 }, { key: 'sku', header: 'SKU' },
        { key: 'source', header: 'Seller', width: 22 }, { key: 'previous', header: 'Previous', numFmt: '#,##0.00' }, { key: 'price', header: 'Price', numFmt: '#,##0.00' },
        { key: 'change', header: 'Change %', numFmt: '0.00' }, { key: 'currency', header: 'Currency' }, { key: 'availability', header: 'Availability' },
      ],
      rows: history.map((h) => ({
        date: h.recordedAt, product: h.product.name, sku: h.product.sku, source: h.competitorProduct?.competitor.name ?? 'My store',
        previous: num(h.previousPrice), price: num(h.price), change: num(h.changePercent), currency: h.currency, availability: h.availability,
      })),
    };
  }

  /* ---------------------------------------------------------------- schedules */

  private scheduleView = (s: { id: string; name: string; type: ReportType; frequency: Frequency; dayOfWeek: string; timeOfDay: string; recipients: string[]; format: ReportFormat; isActive: boolean; nextRunAt: Date }) => ({
    id: s.id, name: s.name, type: s.type, frequency: s.frequency, day: s.dayOfWeek, time: s.timeOfDay, recipients: s.recipients, format: s.format, active: s.isActive, nextRunAt: s.nextRunAt,
  });

  async schedules(organizationId: string) {
    const rows = await this.prisma.reportSchedule.findMany({ where: { organizationId }, orderBy: { createdAt: 'asc' } });
    return rows.map(this.scheduleView);
  }

  async saveSchedule(organizationId: string, userId: string, s: ScheduleIn) {
    const org = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
    const data = {
      name: s.name, type: s.type, format: s.format, frequency: s.frequency, dayOfWeek: s.day, timeOfDay: s.time, recipients: s.recipients, isActive: s.active,
      nextRunAt: nextRun(s.frequency, s.day, s.time, org.timezone),
    };
    if (s.id) {
      const existing = await this.prisma.reportSchedule.findFirst({ where: { id: s.id, organizationId } });
      if (!existing) throw NotFound('Schedule');
      return this.scheduleView(await this.prisma.reportSchedule.update({ where: { id: s.id }, data }));
    }
    if ((await this.prisma.reportSchedule.count({ where: { organizationId } })) >= 20) throw new AppError('SCHEDULE_LIMIT', 'You can have up to 20 report schedules.');
    return this.scheduleView(await this.prisma.reportSchedule.create({ data: { ...data, organizationId, createdById: userId } }));
  }

  async removeSchedule(organizationId: string, id: string) {
    const r = await this.prisma.reportSchedule.deleteMany({ where: { id, organizationId } });
    if (!r.count) throw NotFound('Schedule');
    return { ok: true };
  }

  /** Called every minute by the worker: run due schedules and move them to their next slot. */
  async runDueSchedules() {
    const due = await this.prisma.reportSchedule.findMany({ where: { isActive: true, nextRunAt: { lte: new Date() } }, include: { organization: true }, take: 100 });
    for (const s of due) {
      await this.prisma.reportSchedule.update({ where: { id: s.id }, data: { nextRunAt: nextRun(s.frequency, s.dayOfWeek, s.timeOfDay, s.organization.timezone, new Date(Date.now() + 60_000)) } });
      if (s.organization.status !== 'ACTIVE') continue;
      await this.generate(s.organizationId, null, { name: s.name, type: s.type, format: s.format, filters: s.filters as object }, s.id).catch((e: Error) => this.logger.warn(`schedule ${s.id}: ${e.message}`));
    }
    return due.length;
  }

  /** Nightly: delete files older than 30 days. */
  async purgeExpired() {
    const old = await this.prisma.report.findMany({ where: { expiresAt: { lt: new Date() } }, select: { id: true, fileKey: true } });
    for (const r of old) if (r.fileKey) await this.storage.remove(r.fileKey).catch(() => undefined);
    await this.prisma.report.deleteMany({ where: { id: { in: old.map((r) => r.id) } } });
    return old.length;
  }
}

/**
 * Next run in the workspace's timezone. day = MON..SUN for weekly, "1".."28" for monthly, ignored for daily.
 */
export function nextRun(frequency: Frequency, day: string, time: string, timeZone = 'UTC', from = new Date()) {
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  const offsetMin = tzOffsetMinutes(timeZone, from);
  // Work in "local wall clock as UTC" space, then convert back.
  const local = new Date(from.getTime() + offsetMin * 60_000);
  const cand = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), hh, mm));
  const advance = () => {
    if (frequency === 'DAILY') cand.setUTCDate(cand.getUTCDate() + 1);
    else if (frequency === 'WEEKLY') cand.setUTCDate(cand.getUTCDate() + 7);
    else cand.setUTCMonth(cand.getUTCMonth() + 1);
  };
  if (frequency === 'WEEKLY') {
    const target = Math.max(0, DAYS.indexOf(day.toUpperCase().slice(0, 3)));
    cand.setUTCDate(cand.getUTCDate() + ((target - cand.getUTCDay() + 7) % 7));
  } else if (frequency === 'MONTHLY') {
    cand.setUTCDate(Math.min(28, Math.max(1, Number(day) || 1)));
  }
  while (cand.getTime() <= local.getTime()) advance();
  return new Date(cand.getTime() - offsetMin * 60_000);
}

function tzOffsetMinutes(timeZone: string, at: Date) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(at);
    const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
    return Math.round((asUtc - Math.floor(at.getTime() / 60_000) * 60_000) / 60_000);
  } catch {
    return 0;
  }
}
