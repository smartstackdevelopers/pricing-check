import { Global, Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { JobsOptions, Queue } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../../config/env';

/** Queue names (spec §14). */
export const QUEUES = ['price-check', 'alert-evaluate', 'notifications', 'reports', 'maintenance'] as const;
export type QueueName = (typeof QUEUES)[number];

export interface PriceCheckJob {
  competitorProductId: string;
  monitoringJobId: string;
  trigger: 'SCHEDULED' | 'MANUAL' | 'RETRY' | 'ONBOARDING';
}
export interface AlertEvaluateJob {
  competitorProductId: string;
  previousPrice: number | null;
  newPrice: number | null;
  previousAvailability: string;
  newAvailability: string;
  failed?: boolean;
}
export interface NotificationJob {
  kind: 'alert-email' | 'digest' | 'report-ready' | 'generic';
  notificationId?: string;
  organizationId?: string;
  userId?: string;
  reportId?: string;
}
export interface ReportJob {
  reportId: string;
}

export function redisConnection() {
  return new IORedis(env().REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: false });
}

/** Producer side of all BullMQ queues. Consumers live in the worker process (src/worker.ts). */
@Injectable()
export class QueueService implements OnModuleDestroy {
  readonly connection = redisConnection();
  private readonly queues = new Map<QueueName, Queue>();

  queue(name: QueueName) {
    let q = this.queues.get(name);
    if (!q) {
      q = new Queue(name, {
        connection: this.connection,
        defaultJobOptions: { removeOnComplete: { age: 86400, count: 5000 }, removeOnFail: { age: 7 * 86400 } },
      });
      this.queues.set(name, q);
    }
    return q;
  }

  add<T extends object>(name: QueueName, jobName: string, data: T, opts?: JobsOptions) {
    return this.queue(name).add(jobName, data, opts);
  }

  async onModuleDestroy() {
    await Promise.all([...this.queues.values()].map((q) => q.close()));
    this.connection.disconnect();
  }
}

@Global()
@Module({ providers: [QueueService], exports: [QueueService] })
export class QueueModule {}
