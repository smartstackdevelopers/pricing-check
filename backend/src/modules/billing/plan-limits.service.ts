import { Injectable } from '@nestjs/common';
import { AppError } from '../../common/errors';
import { PrismaService } from '../../prisma/prisma.service';

export interface Limits {
  planName: string;
  productLimit: number | null;
  urlLimit: number | null;
  checkIntervalMinutes: number;
  historyDays: number | null;
}

/** Plan limits for a workspace: the plan's values, overridden by organization.customLimits (Enterprise). */
@Injectable()
export class PlanLimitsService {
  constructor(private readonly prisma: PrismaService) {}

  async limits(organizationId: string): Promise<Limits> {
    const [org, sub] = await Promise.all([
      this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { customLimits: true } }),
      this.prisma.subscription.findFirst({ where: { organizationId }, orderBy: { createdAt: 'desc' }, include: { plan: true } }),
    ]);
    const custom = (org.customLimits ?? {}) as Partial<Limits>;
    const plan = sub?.plan;
    return {
      planName: plan?.name ?? 'No plan',
      productLimit: custom.productLimit !== undefined ? custom.productLimit : plan?.productLimit ?? 0,
      urlLimit: custom.urlLimit !== undefined ? custom.urlLimit : plan?.competitorUrlLimit ?? 0,
      checkIntervalMinutes: custom.checkIntervalMinutes ?? plan?.checkIntervalMinutes ?? 1440,
      historyDays: custom.historyDays !== undefined ? custom.historyDays : plan?.historyRetentionDays ?? 90,
    };
  }

  async usage(organizationId: string) {
    const [products, urls, limits] = await Promise.all([
      this.prisma.product.count({ where: { organizationId, deletedAt: null, status: { not: 'ARCHIVED' } } }),
      this.prisma.competitorProduct.count({ where: { organizationId } }),
      this.limits(organizationId),
    ]);
    return { products, productLimit: limits.productLimit, urls, urlLimit: limits.urlLimit, plan: limits.planName };
  }

  async assertProducts(organizationId: string, extra = 1) {
    const u = await this.usage(organizationId);
    if (u.productLimit !== null && u.products + extra > u.productLimit) {
      throw new AppError('PLAN_LIMIT_REACHED', `Your ${u.plan} plan allows ${u.productLimit} products.`, 403, { used: u.products, limit: u.productLimit });
    }
  }

  async assertUrls(organizationId: string, extra = 1) {
    const u = await this.usage(organizationId);
    if (u.urlLimit !== null && u.urls + extra > u.urlLimit) {
      throw new AppError('PLAN_LIMIT_REACHED', `Your ${u.plan} plan allows ${u.urlLimit} competitor URLs.`, 403, { used: u.urls, limit: u.urlLimit });
    }
  }
}
