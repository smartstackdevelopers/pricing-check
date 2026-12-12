import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { DelayedError, Job, Worker } from 'bullmq';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { AlertsService } from '../modules/alerts/alerts.service';
import { MonitoringService } from '../modules/monitoring/monitoring.service';
import { NotificationsService } from '../modules/notifications/notifications.service';
import { AlertEvaluateJob, NotificationJob, PriceCheckJob, QueueService, redisConnection, ReportJob } from '../modules/queue/queue.service';
import { ReportsService } from '../modules/reports/reports.service';
import { SettingsService } from '../modules/settings/settings.service';

/**
 * BullMQ consumers (spec §14). Runs in the worker process (src/worker.ts), or inside the API when RUN_WORKERS_IN_API=true.
 */
@Injectable()
export class WorkersService implements OnApplicationShutdown {
  private readonly logger = new Logger('Workers');
  private readonly workers: Worker[] = [];
  private readonly redis = redisConnection();

  constructor(
    private readonly prisma: PrismaService,
    private readonly queues: QueueService,
    private readonly settings: SettingsService,
    private readonly monitoring: MonitoringService,
    private readonly alerts: AlertsService,
    private readonly reports: ReportsService,
    private readonly notifications: NotificationsService,
  ) {}

  async start() {
    const concurrency = (await this.settings.get()).workerConcurrency || env().WORKER_CONCURRENCY;
    this.add('price-check', (job, token) => this.priceCheck(job as Job<PriceCheckJob>, token), concurrency);
    this.add('alert-evaluate', (job) => this.alerts.evaluate((job as Job<AlertEvaluateJob>).data), 5);
    this.add('notifications', (job) => this.notify(job as Job<NotificationJob>), 5);
    this.add('reports', (job) => this.reports.build((job as Job<ReportJob>).data.reportId), 2);
    this.add('maintenance', (job) => this.maintenance(job.name), 1);

    // Repeatable maintenance jobs (idempotent: same key replaces the old schedule).
    const m = this.queues.queue('maintenance');
    await m.upsertJobScheduler('tick', { every: 60_000 }, { name: 'tick' });
    await m.upsertJobScheduler('nightly', { pattern: '0 3 * * *', tz: 'UTC' }, { name: 'nightly' });
    this.logger.log(`workers started (price-check concurrency ${concurrency})`);
  }

  private add(name: string, fn: (job: Job, token?: string) => Promise<unknown>, concurrency: number) {
    const w = new Worker(name, fn, { connection: redisConnection(), concurrency });
    w.on('failed', (job, err) => {
      if (!(err instanceof DelayedError)) this.logger.warn(`${name} job ${job?.id} failed (attempt ${job?.attemptsMade}): ${err.message}`);
    });
    w.on('error', (err) => this.logger.error(`${name} worker error: ${err.message}`));
    this.workers.push(w);
  }

  /** Per-domain politeness: at most N requests per minute per domain (site rule or platform default). */
  private async priceCheck(job: Job<PriceCheckJob>, token?: string) {
    const cp = await this.prisma.competitorProduct.findUnique({ where: { id: job.data.competitorProductId }, select: { domain: true } });
    if (cp) {
      const site = await this.prisma.supportedSite.findUnique({ where: { domain: cp.domain }, select: { requestsPerMinute: true } });
      const rpm = site?.requestsPerMinute ?? (await this.settings.get()).domainRpm;
      const minute = Math.floor(Date.now() / 60_000);
      const key = `rl:${cp.domain}:${minute}`;
      const n = await this.redis.incr(key);
      if (n === 1) await this.redis.expire(key, 120);
      if (n > rpm) {
        await job.moveToDelayed((minute + 1) * 60_000 + Math.floor(Math.random() * 20_000), token);
        throw new DelayedError();
      }
    }
    return this.monitoring.runCheck(job.data, job.attemptsMade + 1);
  }

  private async notify(job: Job<NotificationJob>) {
    if (job.data.kind === 'alert-email' && job.data.notificationId) return this.notifications.sendAlertEmail(job.data.notificationId);
    if (job.data.kind === 'digest' && job.data.organizationId) return this.notifications.sendDigest(job.data.organizationId);
  }

  private async maintenance(name: string) {
    if (name === 'tick') {
      const [scheduled, reports, digests] = await Promise.all([this.monitoring.scheduleDue(), this.reports.runDueSchedules(), this.notifications.queueDigests()]);
      if (scheduled || reports || digests) this.logger.log(`tick: ${scheduled} checks, ${reports} reports, ${digests} digests queued`);
      return { scheduled, reports, digests };
    }
    if (name === 'nightly') return this.nightly();
  }

  /** Nightly clean-up: expired reports, old raw checks, history past plan retention, expired tokens. */
  private async nightly() {
    const purgedReports = await this.reports.purgeExpired();
    const checks = await this.prisma.priceCheck.deleteMany({ where: { checkedAt: { lt: new Date(Date.now() - 90 * 864e5) } } });
    const jobs = await this.prisma.monitoringJob.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 30 * 864e5) } } });
    const history = await this.prisma.$executeRaw`
      DELETE FROM price_history ph
      USING organizations o
      LEFT JOIN LATERAL (
        SELECT p."historyRetentionDays" AS days FROM subscriptions s JOIN plans p ON p.id = s."planId"
        WHERE s."organizationId" = o.id ORDER BY s."createdAt" DESC LIMIT 1
      ) r ON true
      WHERE ph."organizationId" = o.id
        AND COALESCE((o."customLimits"->>'historyDays')::int, r.days) IS NOT NULL
        AND ph."recordedAt" < now() - make_interval(days => COALESCE((o."customLimits"->>'historyDays')::int, r.days))`;
    const tokens = await this.prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 864e5) } } });
    await this.prisma.userToken.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 864e5) } } });
    const r = { purgedReports, checks: checks.count, jobs: jobs.count, history, tokens: tokens.count };
    this.logger.log(`nightly: ${JSON.stringify(r)}`);
    return r;
  }

  async onApplicationShutdown() {
    await Promise.all(this.workers.map((w) => w.close()));
    this.redis.disconnect();
  }
}
