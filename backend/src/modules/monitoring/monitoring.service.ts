import { Injectable, Logger } from '@nestjs/common';
import type { Availability, CompetitorProduct, JobTrigger, Prisma } from '@prisma/client';
import { changePct, num, round2 } from '../../common/money';
import { PrismaService } from '../../prisma/prisma.service';
import { PlanLimitsService } from '../billing/plan-limits.service';
import { AlertEvaluateJob, PriceCheckJob, QueueService } from '../queue/queue.service';
import { SettingsService } from '../settings/settings.service';
import { extract, Extracted } from './extractor';
import { FetchError, safeFetch } from './fetcher';
import { robotsAllowed } from './robots';

/** A >70% move is not trusted until a second check confirms it (spec §14 validation). */
const SUSPECT_CHANGE = 70;
const SUSPECT_RECHECK_MS = 10 * 60_000;
const RETRYABLE = new Set(['TIMEOUT', 'NETWORK', 'HTTP_ERROR', 'BLOCKED_403']);
export const PRICE_CHECK_ATTEMPTS = 3;

export type CheckErrorCode = 'TIMEOUT' | 'BLOCKED_403' | 'NOT_FOUND_404' | 'PRICE_NOT_FOUND' | 'PARSE_ERROR' | 'INVALID_PRICE' | 'ROBOTS_DISALLOWED' | 'URL_NOT_ALLOWED' | 'HTTP_ERROR' | 'NETWORK' | 'TOO_LARGE' | 'TOO_MANY_REDIRECTS';

export class CheckError extends Error {
  constructor(public readonly code: CheckErrorCode, message: string, public readonly httpStatus?: number) {
    super(message);
  }
  get retryable() {
    return RETRYABLE.has(this.code);
  }
}

@Injectable()
export class MonitoringService {
  private readonly logger = new Logger('Monitoring');

  constructor(
    private readonly prisma: PrismaService,
    private readonly queues: QueueService,
    private readonly settings: SettingsService,
    private readonly limits: PlanLimitsService,
  ) {}

  /* ---------------------------------------------------------------- fetch + extract (shared by preview and worker) */

  async fetchAndExtract(url: string, domain: string, fallbackCurrency: string): Promise<Extracted & { httpStatus: number; ms: number }> {
    const s = await this.settings.get();
    if (s.respectRobots && !(await robotsAllowed(url, s.userAgent))) throw new CheckError('ROBOTS_DISALLOWED', "The site's robots.txt does not allow automated checks of this page.");
    const site = await this.prisma.supportedSite.findUnique({ where: { domain } });
    let page;
    try {
      page = await safeFetch(url, s.userAgent);
    } catch (e) {
      if (e instanceof FetchError) throw new CheckError(e.code === 'TOO_LARGE' || e.code === 'TOO_MANY_REDIRECTS' ? 'PARSE_ERROR' : (e.code as CheckErrorCode), e.message, e.httpStatus);
      throw e;
    }
    const rule = site && site.status === 'ACTIVE' && site.strategy === 'RULE' ? site : null;
    const found = extract(page.html, rule, fallbackCurrency);
    if (!found) {
      const hint = site?.requiresJs ? ' This site renders prices with JavaScript; ask support to enable browser checks.' : '';
      throw new CheckError('PRICE_NOT_FOUND', `No price was found on the page.${hint}`, page.status);
    }
    if (!(found.price > 0) || found.price > 10_000_000) throw new CheckError('INVALID_PRICE', 'The price on the page does not look valid.', page.status);
    return { ...found, httpStatus: page.status, ms: page.ms };
  }

  /* ---------------------------------------------------------------- queueing */

  /** Queue a check now (manual "Check now", onboarding, staff retry). */
  async enqueue(cp: Pick<CompetitorProduct, 'id' | 'organizationId'>, trigger: JobTrigger, delayMs = 0) {
    const job = await this.prisma.monitoringJob.create({ data: { organizationId: cp.organizationId, competitorProductId: cp.id, trigger, scheduledFor: new Date(Date.now() + delayMs) } });
    const data: PriceCheckJob = { competitorProductId: cp.id, monitoringJobId: job.id, trigger };
    const q = await this.queues.add('price-check', 'check', data, {
      jobId: `cp:${cp.id}:${trigger === 'SCHEDULED' ? Math.floor(Date.now() / 60_000) : job.id}`,
      attempts: PRICE_CHECK_ATTEMPTS,
      backoff: { type: 'exponential', delay: 30_000 },
      delay: delayMs,
      priority: trigger === 'MANUAL' || trigger === 'ONBOARDING' ? 1 : 5,
    });
    await this.prisma.monitoringJob.update({ where: { id: job.id }, data: { queueJobId: q.id } });
    return job;
  }

  /**
   * Scheduler tick (every minute): claim due URLs with FOR UPDATE SKIP LOCKED so several schedulers
   * never pick the same row, push nextCheckAt forward immediately, then enqueue.
   */
  async scheduleDue(batch = 500) {
    const due = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string; organizationId: string }[]>`
        SELECT cp.id, cp."organizationId"
        FROM competitor_products cp
        JOIN products p ON p.id = cp."productId"
        JOIN competitors c ON c.id = cp."competitorId"
        JOIN organizations o ON o.id = cp."organizationId"
        WHERE cp."nextCheckAt" <= now()
          AND cp."monitoringStatus" IN ('PENDING', 'ACTIVE', 'FAILING')
          AND p.status = 'ACTIVE' AND p."deletedAt" IS NULL
          AND c.status = 'ACTIVE'
          AND o.status = 'ACTIVE' AND o."monitoringPaused" = false
        ORDER BY cp."nextCheckAt" ASC
        LIMIT ${batch}
        FOR UPDATE OF cp SKIP LOCKED`;
      if (rows.length) {
        // Provisional push so the next tick does not pick them again; the check sets the real value.
        await tx.competitorProduct.updateMany({ where: { id: { in: rows.map((r) => r.id) } }, data: { nextCheckAt: new Date(Date.now() + 30 * 60_000) } });
      }
      return rows;
    });
    for (const r of due) await this.enqueue(r, 'SCHEDULED').catch((e: Error) => this.logger.warn(`enqueue ${r.id}: ${e.message}`));
    return due.length;
  }

  private async nextCheckAt(organizationId: string) {
    const minutes = (await this.limits.limits(organizationId)).checkIntervalMinutes;
    const jitter = (Math.random() * 0.1 - 0.05) * minutes; // ±5% spreads load
    return new Date(Date.now() + (minutes + jitter) * 60_000);
  }

  /* ---------------------------------------------------------------- the check itself (worker) */

  /**
   * Runs one price check. Returns normally when the result is final (success or recorded failure);
   * throws a retryable CheckError when BullMQ should retry.
   */
  async runCheck(data: PriceCheckJob, attempt: number) {
    const cp = await this.prisma.competitorProduct.findUnique({ where: { id: data.competitorProductId }, include: { product: true, organization: true, competitor: true } });
    const started = new Date();
    await this.prisma.monitoringJob.update({ where: { id: data.monitoringJobId }, data: { status: 'RUNNING', startedAt: started, attempts: attempt } }).catch(() => undefined);
    if (!cp || cp.monitoringStatus === 'PAUSED' || cp.monitoringStatus === 'UNSUPPORTED') {
      await this.finishJob(data.monitoringJobId, started, 'SUCCESS');
      return { skipped: true };
    }

    try {
      const r = await this.fetchAndExtract(cp.url, cp.domain, cp.product.currency);
      return await this.recordSuccess(cp, r, data.monitoringJobId, started);
    } catch (e) {
      const err = e instanceof CheckError ? e : new CheckError('PARSE_ERROR', (e as Error).message);
      if (err.retryable && attempt < PRICE_CHECK_ATTEMPTS) {
        await this.prisma.monitoringJob.update({ where: { id: data.monitoringJobId }, data: { status: 'QUEUED', errorCode: err.code, errorMessage: err.message } }).catch(() => undefined);
        throw err;
      }
      await this.recordFailure(cp, err, data.monitoringJobId, started);
      return { ok: false, code: err.code };
    }
  }

  private async finishJob(id: string, started: Date, status: 'SUCCESS' | 'FAILED', err?: CheckError) {
    await this.prisma.monitoringJob
      .update({ where: { id }, data: { status, finishedAt: new Date(), durationMs: Date.now() - started.getTime(), errorCode: err?.code ?? null, errorMessage: err?.message ?? null } })
      .catch(() => undefined);
  }

  private async recordSuccess(cp: CompetitorProduct & { product: { id: string } }, r: Extracted & { httpStatus: number; ms: number }, jobId: string, started: Date) {
    const prev = num(cp.currentPrice);
    const pct = changePct(prev, r.price);
    const now = new Date();

    // Suspect jump: keep the old price, re-check soon; accept only if the second check agrees.
    if (prev !== null && pct !== null && Math.abs(pct) > SUSPECT_CHANGE) {
      const suspect = num(cp.suspectPrice);
      if (suspect === null || Math.abs(suspect - r.price) > 0.01) {
        await this.prisma.$transaction([
          this.prisma.priceCheck.create({ data: { competitorProductId: cp.id, monitoringJobId: jobId, status: 'SUCCESS', price: r.price, currency: r.currency, availability: r.availability, extractionMethod: r.method, httpStatus: r.httpStatus, responseMs: r.ms, errorCode: 'SUSPECT' } }),
          this.prisma.competitorProduct.update({ where: { id: cp.id }, data: { suspectPrice: r.price, lastCheckedAt: now, nextCheckAt: new Date(Date.now() + SUSPECT_RECHECK_MS) } }),
        ]);
        await this.finishJob(jobId, started, 'SUCCESS');
        this.logger.log(`suspect price ${prev} -> ${r.price} on ${cp.id}, re-checking`);
        return { ok: true, suspect: true };
      }
    }

    const priceChanged = prev === null || Math.abs(prev - r.price) >= 0.005;
    const availabilityChanged = cp.availability !== r.availability;
    const startOfDay = new Date(now);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const snapshotToday = await this.prisma.priceHistory.findFirst({ where: { competitorProductId: cp.id, recordedAt: { gte: startOfDay } }, select: { id: true } });

    const ops: Prisma.PrismaPromise<unknown>[] = [
      this.prisma.priceCheck.create({ data: { competitorProductId: cp.id, monitoringJobId: jobId, status: 'SUCCESS', price: r.price, currency: r.currency, availability: r.availability, extractionMethod: r.method, httpStatus: r.httpStatus, responseMs: r.ms } }),
      this.prisma.competitorProduct.update({
        where: { id: cp.id },
        data: {
          previousPrice: priceChanged ? cp.currentPrice : undefined,
          currentPrice: r.price,
          currency: r.currency,
          availability: r.availability,
          extractionMethod: r.method,
          consecutiveFailures: 0,
          lastErrorCode: null,
          lastErrorMessage: null,
          suspectPrice: null,
          lastCheckedAt: now,
          lastSuccessAt: now,
          nextCheckAt: await this.nextCheckAt(cp.organizationId),
        },
      }),
    ];
    // History only on change, plus one snapshot per day (keeps the table small).
    if (priceChanged || availabilityChanged || !snapshotToday) {
      ops.push(
        this.prisma.priceHistory.create({
          data: {
            organizationId: cp.organizationId, productId: cp.productId, competitorProductId: cp.id, source: 'COMPETITOR',
            price: r.price, previousPrice: prev, changeAmount: prev !== null ? round2(r.price - prev) : null, changePercent: pct,
            currency: r.currency, availability: r.availability, recordedAt: now,
          },
        }),
      );
    }
    await this.prisma.$transaction(ops);
    // A pause set by the customer during the check wins.
    await this.prisma.competitorProduct.updateMany({ where: { id: cp.id, monitoringStatus: { in: ['PENDING', 'FAILING', 'ACTIVE'] } }, data: { monitoringStatus: 'ACTIVE' } });
    await this.finishJob(jobId, started, 'SUCCESS');

    if (prev !== null && (priceChanged || availabilityChanged)) {
      const job: AlertEvaluateJob = { competitorProductId: cp.id, previousPrice: prev, newPrice: r.price, previousAvailability: cp.availability, newAvailability: r.availability };
      await this.queues.add('alert-evaluate', 'evaluate', job, { attempts: 3, backoff: { type: 'exponential', delay: 5000 } });
    }
    return { ok: true, price: r.price, changed: priceChanged };
  }

  private async recordFailure(cp: CompetitorProduct, err: CheckError, jobId: string, started: Date) {
    const s = await this.settings.get();
    // Atomic increment: concurrent checks of the same URL must each count.
    const [, updated] = await this.prisma.$transaction([
      this.prisma.priceCheck.create({ data: { competitorProductId: cp.id, monitoringJobId: jobId, status: 'FAILED', httpStatus: err.httpStatus, errorCode: err.code, responseMs: Date.now() - started.getTime() } }),
      this.prisma.competitorProduct.update({
        where: { id: cp.id },
        data: { consecutiveFailures: { increment: 1 }, lastErrorCode: err.code, lastErrorMessage: err.message, lastCheckedAt: new Date(), nextCheckAt: await this.nextCheckAt(cp.organizationId) },
      }),
    ]);
    const failures = updated.consecutiveFailures;
    // Only escalate the status; never overwrite a pause the customer set while the check was running.
    const next = err.code === 'URL_NOT_ALLOWED' ? 'UNSUPPORTED' : failures >= s.failureThreshold ? 'FAILING' : null;
    if (next) await this.prisma.competitorProduct.updateMany({ where: { id: cp.id, monitoringStatus: { notIn: ['PAUSED', 'UNSUPPORTED'] } }, data: { monitoringStatus: next } });
    await this.finishJob(jobId, started, 'FAILED', err);
    // Tell the customer once, when the URL crosses the failure threshold.
    if (failures === s.failureThreshold) {
      const job: AlertEvaluateJob = { competitorProductId: cp.id, previousPrice: num(cp.currentPrice), newPrice: num(cp.currentPrice), previousAvailability: cp.availability, newAvailability: cp.availability as Availability, failed: true };
      await this.queues.add('alert-evaluate', 'evaluate', job, { attempts: 3 });
    }
  }
}
