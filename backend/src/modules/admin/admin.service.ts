import { Injectable } from '@nestjs/common';
import type { Plan, Prisma, Subscription, SupportedSite } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomToken } from '../../common/crypto';
import { AppError, Conflict, Forbidden, NotFound } from '../../common/errors';
import { num, round2 } from '../../common/money';
import { assertPublicUrl, domainOf } from '../../common/url-safety';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { BillingService, planView } from '../billing/billing.service';
import { productRow } from '../catalog/views';
import { MailService } from '../mail/mail.service';
import { CheckError, MonitoringService } from '../monitoring/monitoring.service';
import { QUEUES, QueueService } from '../queue/queue.service';
import { PlatformSettings, SettingsService } from '../settings/settings.service';

type SubWithPlan = Subscription & { plan: Plan };

/** Monthly recurring revenue of one subscription (yearly / 12, coupon applied). */
function mrrOf(s: SubWithPlan | null | undefined, couponPct = 0) {
  if (!s || (s.status !== 'ACTIVE' && s.status !== 'PAST_DUE')) return 0;
  const base = s.billingCycle === 'YEARLY' ? (num(s.plan.priceYearly) ?? 0) / 12 : num(s.plan.priceMonthly) ?? 0;
  return round2(base * (1 - couponPct / 100));
}

export interface CouponDef {
  code: string;
  percentOff: number;
  duration: 'once' | 'repeating' | 'forever';
  months?: number;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queues: QueueService,
    private readonly settings: SettingsService,
    private readonly billing: BillingService,
    private readonly monitoring: MonitoringService,
    private readonly mail: MailService,
    private readonly auth: AuthService,
  ) {}

  private latestSubs() {
    return this.prisma.subscription.findMany({ orderBy: { createdAt: 'desc' }, distinct: ['organizationId'], include: { plan: true } });
  }

  private async couponPct(code?: string | null) {
    if (!code) return 0;
    return (await this.coupons()).find((c) => c.code === code)?.percentOff ?? 0;
  }

  /* ---------------------------------------------------------------- overview */

  async overview() {
    const day = new Date(Date.now() - 864e5);
    const month = new Date(Date.now() - 30 * 864e5);
    const [subs, customers, urls, checks, failedJobs, canceled30, orgs, tickets, failing, queues, payments] = await Promise.all([
      this.latestSubs(),
      this.prisma.organization.count({ where: { status: { not: 'DELETED' } } }),
      this.prisma.competitorProduct.count(),
      this.prisma.priceCheck.groupBy({ by: ['status'], where: { checkedAt: { gte: day } }, _count: true }),
      this.prisma.monitoringJob.count({ where: { status: 'FAILED', createdAt: { gte: day } } }),
      this.prisma.subscription.count({ where: { status: 'CANCELED', canceledAt: { gte: month } } }),
      this.organizations(6),
      this.prisma.supportTicket.count({ where: { status: 'OPEN' } }),
      this.prisma.competitorProduct.groupBy({ by: ['domain', 'lastErrorCode'], where: { monitoringStatus: 'FAILING' }, _count: true, orderBy: { _count: { domain: 'desc' } }, take: 20 }),
      this.queueStats(),
      this.prisma.payment.findMany({ where: { status: 'PAID', createdAt: { gte: new Date(Date.now() - 366 * 864e5) } }, select: { amount: true, createdAt: true } }),
    ]);
    const coupons = await this.coupons();
    const pct = (code?: string | null) => coupons.find((c) => c.code === code)?.percentOff ?? 0;
    const active = subs.filter((s) => s.status === 'ACTIVE' || s.status === 'PAST_DUE');
    const ok = checks.find((c) => c.status === 'SUCCESS')?._count ?? 0;
    const bad = checks.find((c) => c.status === 'FAILED')?._count ?? 0;

    const allSubs = await this.prisma.subscription.findMany({ select: { createdAt: true, canceledAt: true, status: true } });
    const revenue = Array.from({ length: 12 }, (_, i) => {
      const start = new Date();
      start.setUTCDate(1);
      start.setUTCHours(0, 0, 0, 0);
      start.setUTCMonth(start.getUTCMonth() - (11 - i));
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 1);
      const inMonth = (d: Date | null) => !!d && d >= start && d < end;
      return {
        month: start.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
        mrr: round2(payments.filter((p) => inMonth(p.createdAt)).reduce((a, p) => a + num(p.amount)!, 0)),
        newSubs: allSubs.filter((s) => inMonth(s.createdAt)).length,
        churned: allSubs.filter((s) => inMonth(s.canceledAt)).length,
      };
    });
    const domains = new Map<string, { domain: string; failures: number; error: string }>();
    for (const f of failing) {
      const d = domains.get(f.domain);
      if (!d) domains.set(f.domain, { domain: f.domain, failures: f._count, error: f.lastErrorCode ?? '—' });
      else d.failures += f._count;
    }
    return {
      mrr: round2(active.reduce((a, s) => a + mrrOf(s, pct(s.couponCode)), 0)),
      activeSubs: active.length,
      trialing: subs.filter((s) => s.status === 'TRIALING').length,
      customers,
      monitoredUrls: urls,
      successRate: ok + bad ? round2((ok / (ok + bad)) * 100) : 100,
      failedJobs24h: failedJobs,
      churn: active.length + canceled30 ? round2((canceled30 / (active.length + canceled30)) * 100) : 0,
      revenue,
      queues,
      recentSignups: orgs,
      failingDomains: [...domains.values()].sort((a, b) => b.failures - a.failures).slice(0, 5),
      openTickets: tickets,
    };
  }

  async queueStats() {
    return Promise.all(
      QUEUES.map(async (name) => {
        try {
          const c = await this.queues.queue(name).getJobCounts('waiting', 'active', 'failed', 'delayed', 'prioritized');
          const waiting = (c.waiting ?? 0) + (c.prioritized ?? 0) + (c.delayed ?? 0);
          return { name, waiting, active: c.active ?? 0, failed: c.failed ?? 0, status: (c.failed ?? 0) > 50 ? 'degraded' : 'healthy' };
        } catch {
          return { name, waiting: 0, active: 0, failed: 0, status: 'down' };
        }
      }),
    );
  }

  /* ---------------------------------------------------------------- users */

  async users(search?: string) {
    const users = await this.prisma.user.findMany({
      where: { deletedAt: null, ...(search ? { OR: [{ email: { contains: search, mode: 'insensitive' } }, { fullName: { contains: search, mode: 'insensitive' } }] } : {}) },
      include: { memberships: { include: { organization: true }, take: 1 } },
      orderBy: { createdAt: 'desc' },
      take: 1000,
    });
    return users.map((u) => ({
      id: u.id, name: u.fullName, email: u.email, role: u.platformRole, organization: u.memberships[0]?.organization.name ?? '—', organizationId: u.memberships[0]?.organizationId,
      status: u.status, verified: !!u.emailVerifiedAt, mfaEnabled: !!u.mfaEnabledAt, lastLogin: u.lastLoginAt ?? '', createdAt: u.createdAt,
    }));
  }

  async user(id: string) {
    const list = await this.users();
    const user = list.find((u) => u.id === id);
    if (!user) throw NotFound('User');
    const [logs, sessions] = await Promise.all([
      this.logs({ actorUserId: id }, 10),
      this.prisma.refreshToken.findMany({ where: { userId: id, revokedAt: null, expiresAt: { gt: new Date() } }, orderBy: { lastUsedAt: 'desc' }, distinct: ['familyId'] }),
    ]);
    return { user, logs, sessions: sessions.map((s) => ({ id: s.familyId, device: s.userAgent ?? 'Unknown device', location: '—', ip: s.ipAddress ?? '—', lastActive: s.lastUsedAt, current: false })) };
  }

  async setUserStatus(actorId: string, id: string, status: 'ACTIVE' | 'SUSPENDED') {
    if (actorId === id) throw Forbidden('You cannot change your own status.');
    const u = await this.prisma.user.findUnique({ where: { id } });
    if (!u) throw NotFound('User');
    if (u.platformRole === 'SUPER_ADMIN' && status === 'SUSPENDED') throw Forbidden('Super Admin accounts cannot be suspended.');
    await this.prisma.user.update({ where: { id }, data: { status } });
    if (status === 'SUSPENDED') await this.prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    return { ok: true };
  }

  /** Staff accounts get a reset link to choose their own password; 2FA is enforced at first login. */
  async createStaff(input: { name: string; email: string; role: 'SUPPORT_ADMIN' | 'SUPER_ADMIN' }) {
    if (await this.prisma.user.findUnique({ where: { email: input.email } })) throw Conflict('EMAIL_TAKEN', 'An account with this email already exists.');
    const u = await this.prisma.user.create({
      data: { email: input.email, fullName: input.name, platformRole: input.role, status: 'ACTIVE', emailVerifiedAt: new Date(), passwordHash: await argon2.hash(randomToken(32)) },
    });
    await this.auth.forgotPassword(u.email);
    return { ok: true, id: u.id };
  }

  async userAction(id: string, action: 'resend-verification' | 'reset-password' | 'revoke-sessions' | 'reset-2fa') {
    const u = await this.prisma.user.findUnique({ where: { id } });
    if (!u) throw NotFound('User');
    if (action === 'resend-verification') await this.auth.sendVerification(u);
    if (action === 'reset-password') await this.auth.forgotPassword(u.email);
    if (action === 'revoke-sessions') await this.prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (action === 'reset-2fa') await this.prisma.user.update({ where: { id }, data: { mfaSecret: null, mfaEnabledAt: null, mfaRecoveryHashes: [] } });
    return { ok: true };
  }

  /** GDPR erasure: personal data removed, invoices keep an anonymised organization reference. */
  async deleteUser(actorId: string, id: string) {
    const u = await this.prisma.user.findUnique({ where: { id }, include: { ownedOrgs: true } });
    if (!u || u.deletedAt) throw NotFound('User');
    if (u.platformRole === 'SUPER_ADMIN') throw Forbidden('Super Admin accounts cannot be deleted.');
    if (actorId === id) throw Forbidden('You cannot delete yourself.');
    await this.prisma.$transaction(async (tx) => {
      for (const org of u.ownedOrgs) {
        const other = await tx.organizationMember.findFirst({ where: { organizationId: org.id, role: 'OWNER', joinedAt: { not: null }, NOT: { userId: id } } });
        if (other?.userId) await tx.organization.update({ where: { id: org.id }, data: { ownerId: other.userId } });
        else {
          await tx.competitorProduct.deleteMany({ where: { organizationId: org.id } });
          await tx.organization.update({ where: { id: org.id }, data: { status: 'DELETED', name: `Deleted workspace ${org.id.slice(0, 8)}` } });
        }
      }
      await tx.organizationMember.deleteMany({ where: { userId: id } });
      await tx.refreshToken.deleteMany({ where: { userId: id } });
      await tx.userToken.deleteMany({ where: { userId: id } });
      await tx.notification.deleteMany({ where: { userId: id } });
      await tx.user.update({
        where: { id },
        data: { email: `deleted-${id}@deleted.invalid`, fullName: 'Deleted user', avatarUrl: null, passwordHash: '!', mfaSecret: null, mfaRecoveryHashes: [], preferences: {}, status: 'SUSPENDED', deletedAt: new Date() },
      });
    });
    return { ok: true };
  }

  /* ---------------------------------------------------------------- organizations */

  async organizations(take?: number) {
    const orgs = await this.prisma.organization.findMany({
      where: { status: { not: 'DELETED' } },
      include: {
        owner: true,
        subscriptions: { orderBy: { createdAt: 'desc' }, take: 1, include: { plan: true } },
        _count: { select: { products: { where: { deletedAt: null, status: { not: 'ARCHIVED' } } }, competitorProducts: true, members: { where: { joinedAt: { not: null } } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: take ?? 2000,
    });
    const coupons = await this.coupons();
    return orgs.map((o) => {
      const s = o.subscriptions[0];
      const custom = (o.customLimits ?? {}) as { productLimit?: number };
      return {
        id: o.id, name: o.name, slug: o.slug, owner: o.owner.fullName, ownerEmail: o.owner.email, plan: s?.plan.name ?? '—',
        status: o.status === 'SUSPENDED' ? 'SUSPENDED' : s?.status === 'TRIALING' ? 'TRIALING' : 'ACTIVE',
        subscriptionStatus: s?.status, products: o._count.products, productLimit: custom.productLimit ?? s?.plan.productLimit ?? 0, urls: o._count.competitorProducts,
        members: o._count.members, mrr: mrrOf(s, coupons.find((c) => c.code === s?.couponCode)?.percentOff), createdAt: o.createdAt, notes: o.notes ?? undefined,
        monitoringPaused: o.monitoringPaused, customLimits: o.customLimits,
      };
    });
  }

  async organization(id: string) {
    const org = (await this.organizations()).find((o) => o.id === id);
    if (!org) throw NotFound('Organization');
    const [members, payments, subscription, logs, products] = await Promise.all([
      this.prisma.organizationMember.findMany({ where: { organizationId: id }, include: { user: true } }),
      this.payments({ organizationId: id }),
      this.subscriptions(id),
      this.logs({ organizationId: id }, 10),
      this.prisma.product.findMany({ where: { organizationId: id, deletedAt: null }, include: { competitorProducts: true }, orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);
    return {
      org,
      members: members.map((m) => ({ id: m.user?.id ?? m.id, name: m.user?.fullName ?? '', email: m.user?.email ?? m.invitedEmail, role: m.user?.platformRole ?? 'CUSTOMER', workspaceRole: m.role, organization: org.name, status: m.joinedAt ? m.user?.status : 'PENDING', verified: !!m.user?.emailVerifiedAt, lastLogin: m.user?.lastLoginAt ?? '', createdAt: m.createdAt })),
      payments,
      subscription: subscription[0],
      logs,
      products: products.map((p) => productRow(p, p.competitorProducts)),
    };
  }

  async updateOrganization(id: string, input: { name?: string; notes?: string; status?: 'ACTIVE' | 'SUSPENDED'; customLimits?: Prisma.InputJsonValue | null; monitoringPaused?: boolean }) {
    const o = await this.prisma.organization.findUnique({ where: { id } });
    if (!o || o.status === 'DELETED') throw NotFound('Organization');
    await this.prisma.organization.update({
      where: { id },
      data: { name: input.name, notes: input.notes, status: input.status, monitoringPaused: input.monitoringPaused, customLimits: input.customLimits === null ? undefined : input.customLimits },
    });
    if (input.customLimits === null) await this.prisma.$executeRaw`UPDATE organizations SET "customLimits" = NULL WHERE id = ${id}::uuid`;
    return { ok: true };
  }

  /* ---------------------------------------------------------------- subscriptions & coupons */

  async subscriptions(organizationId?: string) {
    const subs = organizationId
      ? await this.prisma.subscription.findMany({ where: { organizationId }, include: { plan: true, organization: true }, orderBy: { createdAt: 'desc' }, take: 1 })
      : await this.prisma.subscription.findMany({ orderBy: { createdAt: 'desc' }, distinct: ['organizationId'], include: { plan: true, organization: true } });
    const coupons = await this.coupons();
    return subs.map((s) => ({
      id: s.id, organization: s.organization.name, organizationId: s.organizationId, plan: s.plan.name, planId: s.planId, cycle: s.billingCycle, status: s.status,
      periodEnd: s.currentPeriodEnd, trialEndsAt: s.trialEndsAt, cancelAtPeriodEnd: s.cancelAtPeriodEnd, mrr: mrrOf(s, coupons.find((c) => c.code === s.couponCode)?.percentOff),
      coupon: s.couponCode ?? undefined, stripeSubscriptionId: s.stripeSubscriptionId,
    }));
  }

  async coupons(): Promise<CouponDef[]> {
    if (this.billing.stripe) {
      const list = await this.billing.stripe.coupons.list({ limit: 100 });
      return list.data.filter((c) => c.valid && c.percent_off).map((c) => ({ code: c.id, percentOff: c.percent_off!, duration: c.duration, months: c.duration_in_months ?? undefined }));
    }
    const row = await this.prisma.platformSetting.findUnique({ where: { key: 'coupons' } });
    return (row?.value as unknown as CouponDef[]) ?? [];
  }

  async applyCoupon(id: string, code: string) {
    const s = await this.prisma.subscription.findUnique({ where: { id } });
    if (!s) throw NotFound('Subscription');
    const c = (await this.coupons()).find((x) => x.code === code.trim().toUpperCase() || x.code === code.trim());
    if (!c) throw new AppError('INVALID_COUPON', `No active coupon “${code}”.`);
    if (s.couponCode) throw Conflict('COUPON_EXISTS', `${s.couponCode} is already applied. Remove it first.`);
    if (this.billing.stripe && s.stripeSubscriptionId) await this.billing.stripe.subscriptions.update(s.stripeSubscriptionId, { discounts: [{ coupon: c.code }] });
    await this.prisma.subscription.update({ where: { id }, data: { couponCode: c.code } });
    return (await this.subscriptions(s.organizationId))[0];
  }

  async removeCoupon(id: string) {
    const s = await this.prisma.subscription.findUnique({ where: { id } });
    if (!s) throw NotFound('Subscription');
    if (this.billing.stripe && s.stripeSubscriptionId) await this.billing.stripe.subscriptions.update(s.stripeSubscriptionId, { discounts: [] });
    await this.prisma.subscription.update({ where: { id }, data: { couponCode: null } });
    return { ok: true };
  }

  async cancelSubscription(id: string, when: 'now' | 'period_end') {
    const s = await this.prisma.subscription.findUnique({ where: { id } });
    if (!s) throw NotFound('Subscription');
    if (this.billing.stripe && s.stripeSubscriptionId) {
      if (when === 'now') await this.billing.stripe.subscriptions.cancel(s.stripeSubscriptionId);
      else await this.billing.stripe.subscriptions.update(s.stripeSubscriptionId, { cancel_at_period_end: true });
    }
    await this.prisma.subscription.update({
      where: { id },
      data: when === 'now' ? { status: 'CANCELED', cancelAtPeriodEnd: false, canceledAt: new Date(), currentPeriodEnd: new Date() } : { cancelAtPeriodEnd: true },
    });
    return { ok: true };
  }

  /** Staff adjustments: extend a trial, change plan or period end without payment (goodwill). */
  async updateSubscription(id: string, input: { planId?: string; status?: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED'; trialEndsAt?: string; periodEnd?: string; cycle?: 'MONTHLY' | 'YEARLY' }) {
    const s = await this.prisma.subscription.findUnique({ where: { id } });
    if (!s) throw NotFound('Subscription');
    if (input.planId && !(await this.prisma.plan.findUnique({ where: { id: input.planId } }))) throw NotFound('Plan');
    await this.prisma.subscription.update({
      where: { id },
      data: {
        planId: input.planId, status: input.status, billingCycle: input.cycle,
        trialEndsAt: input.trialEndsAt ? new Date(input.trialEndsAt) : undefined,
        currentPeriodEnd: input.periodEnd ? new Date(input.periodEnd) : input.trialEndsAt && s.status === 'TRIALING' ? new Date(input.trialEndsAt) : undefined,
      },
    });
    return { ok: true };
  }

  /* ---------------------------------------------------------------- plans */

  async plans() {
    const [plans, counts] = await Promise.all([
      this.prisma.plan.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.subscription.groupBy({ by: ['planId'], where: { status: { in: ['ACTIVE', 'TRIALING', 'PAST_DUE'] } }, _count: true }),
    ]);
    return plans.map((p) => planView(p, counts.find((c) => c.planId === p.id)?._count ?? 0));
  }

  async reorderPlans(ids: string[]) {
    await this.prisma.$transaction(ids.map((id, i) => this.prisma.plan.update({ where: { id }, data: { sortOrder: i } })));
    return { ok: true };
  }

  async setPlanArchived(id: string, archived: boolean) {
    await this.prisma.plan.update({ where: { id }, data: { isActive: !archived } });
    return { ok: true };
  }

  async savePlan(p: {
    id?: string; name: string; slug: string; description?: string; priceMonthly: number | null; priceYearly: number | null; productLimit: number | null;
    urlLimit: number | null; checkIntervalHours: number; historyDays: number | null; features: string[]; popular?: boolean; isActive: boolean; isPublic: boolean; trialDays: number;
    stripePriceMonthlyId?: string; stripePriceYearlyId?: string;
  }) {
    const data = {
      name: p.name, slug: p.slug, description: p.description ?? '', priceMonthly: p.priceMonthly, priceYearly: p.priceYearly, productLimit: p.productLimit,
      competitorUrlLimit: p.urlLimit, checkIntervalMinutes: Math.round(p.checkIntervalHours * 60), historyRetentionDays: p.historyDays, features: p.features,
      popular: !!p.popular, isActive: p.isActive, isPublic: p.isPublic, trialDays: p.trialDays, stripePriceMonthlyId: p.stripePriceMonthlyId, stripePriceYearlyId: p.stripePriceYearlyId,
    };
    const dup = await this.prisma.plan.findFirst({ where: { slug: p.slug, NOT: p.id ? { id: p.id } : undefined } });
    if (dup) throw Conflict('DUPLICATE', 'Another plan already uses this slug.');
    if (p.popular) await this.prisma.plan.updateMany({ where: { NOT: p.id ? { id: p.id } : undefined }, data: { popular: false } });
    const saved = p.id
      ? await this.prisma.plan.update({ where: { id: p.id }, data })
      : await this.prisma.plan.create({ data: { ...data, sortOrder: await this.prisma.plan.count() } });
    return planView(saved);
  }

  /* ---------------------------------------------------------------- payments */

  async payments(where: Prisma.PaymentWhereInput = {}) {
    const rows = await this.prisma.payment.findMany({ where, include: { organization: true, subscription: { include: { plan: true } } }, orderBy: { createdAt: 'desc' }, take: 2000 });
    return rows.map((p) => ({
      id: p.id, invoiceNumber: p.invoiceNumber, organization: p.organization.name, organizationId: p.organizationId, plan: p.subscription?.plan.name ?? '—', amount: num(p.amount)!, currency: p.currency,
      status: p.status, method: p.method ?? '—', date: p.paidAt ?? p.createdAt, refundedAmount: num(p.refundedAmount), invoiceUrl: p.hostedInvoiceUrl,
    }));
  }

  async refund(id: string) {
    const p = await this.prisma.payment.findUnique({ where: { id } });
    if (!p) throw NotFound('Payment');
    if (p.status !== 'PAID') throw new AppError('NOT_REFUNDABLE', 'Only paid invoices can be refunded.');
    if (this.billing.stripe && p.stripePaymentIntentId) await this.billing.stripe.refunds.create({ payment_intent: p.stripePaymentIntentId });
    await this.prisma.payment.update({ where: { id }, data: { status: 'REFUNDED', refundedAmount: p.amount } });
    return { ok: true };
  }

  /* ---------------------------------------------------------------- monitoring */

  async monitoringStats() {
    const since = new Date(Date.now() - 14 * 864e5);
    since.setUTCHours(0, 0, 0, 0);
    const [daily, domains, methods] = await Promise.all([
      this.prisma.$queryRaw<{ day: Date; ok: bigint; failed: bigint }[]>`
        SELECT date_trunc('day', "checkedAt") AS day,
               count(*) FILTER (WHERE status = 'SUCCESS') AS ok,
               count(*) FILTER (WHERE status = 'FAILED') AS failed
        FROM price_checks WHERE "checkedAt" >= ${since} GROUP BY 1 ORDER BY 1`,
      this.prisma.$queryRaw<{ domain: string; urls: bigint; checks: bigint; ok: bigint; avg_ms: number | null; main_error: string | null }[]>`
        SELECT cp.domain,
               count(DISTINCT cp.id) AS urls,
               count(pc.id) AS checks,
               count(pc.id) FILTER (WHERE pc.status = 'SUCCESS') AS ok,
               avg(pc."responseMs") AS avg_ms,
               mode() WITHIN GROUP (ORDER BY pc."errorCode") FILTER (WHERE pc."errorCode" IS NOT NULL AND pc."errorCode" <> 'SUSPECT') AS main_error
        FROM competitor_products cp
        LEFT JOIN price_checks pc ON pc."competitorProductId" = cp.id AND pc."checkedAt" >= now() - interval '7 days'
        GROUP BY cp.domain ORDER BY urls DESC LIMIT 50`,
      this.prisma.priceCheck.groupBy({ by: ['extractionMethod'], where: { status: 'SUCCESS', checkedAt: { gte: new Date(Date.now() - 7 * 864e5) } }, _count: true }),
    ]);
    const total = methods.reduce((a, m) => a + m._count, 0) || 1;
    const label: Record<string, [string, string]> = { JSON_LD: ['JSON-LD', '#4F46E5'], RULE: ['Site rule', '#0D9488'], META: ['Meta tags', '#EA580C'], BROWSER: ['Browser', '#7C3AED'], HTML: ['HTML', '#64748B'] };
    return {
      series: daily.map((d) => {
        const ok = Number(d.ok);
        const failed = Number(d.failed);
        return { day: d.day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }), checks: ok + failed, success: ok + failed ? Math.round((ok / (ok + failed)) * 1000) / 10 : 100, failed };
      }),
      domains: domains.map((d) => ({
        domain: d.domain, urls: Number(d.urls), checks: Number(d.checks),
        success: Number(d.checks) ? Math.round((Number(d.ok) / Number(d.checks)) * 1000) / 10 : 100,
        avgMs: d.avg_ms ? Math.round(d.avg_ms) : null, mainError: d.main_error ?? '—',
      })),
      methods: methods.filter((m) => m.extractionMethod).map((m) => ({ name: label[m.extractionMethod!]![0], value: Math.round((m._count / total) * 100), color: label[m.extractionMethod!]![1] })),
      queues: await this.queueStats(),
    };
  }

  /** Recent price-check jobs from BullMQ, joined with URL and workspace for context. */
  async jobs(status?: string) {
    const q = this.queues.queue('price-check');
    const types = (status ? [status] : ['waiting', 'active', 'failed', 'delayed', 'completed', 'prioritized']) as ('waiting' | 'active' | 'failed' | 'delayed' | 'completed' | 'prioritized')[];
    const jobs = await q.getJobs(types, 0, 199);
    const cpIds = [...new Set(jobs.map((j) => (j.data as { competitorProductId: string }).competitorProductId))];
    const cps = await this.prisma.competitorProduct.findMany({ where: { id: { in: cpIds } }, include: { organization: true } });
    const byId = new Map(cps.map((c) => [c.id, c]));
    const out = await Promise.all(
      jobs.filter(Boolean).map(async (j) => {
        const cp = byId.get((j.data as { competitorProductId: string }).competitorProductId);
        const state = await j.getState();
        return {
          id: j.id!, queue: 'price-check', url: cp?.url ?? '(deleted)', domain: cp?.domain ?? '—', organization: cp?.organization.name ?? '—',
          attempts: j.attemptsMade, maxAttempts: j.opts.attempts ?? 1, status: state === 'prioritized' || state === 'waiting-children' ? 'waiting' : state,
          durationMs: j.finishedOn && j.processedOn ? j.finishedOn - j.processedOn : null, createdAt: new Date(j.timestamp), error: j.failedReason || undefined,
          method: (j.returnvalue as { method?: string } | null)?.method,
        };
      }),
    );
    return out.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async jobAction(ids: string[], action: 'retry' | 'remove') {
    const q = this.queues.queue('price-check');
    let done = 0;
    for (const id of ids) {
      const j = await q.getJob(id);
      if (!j) continue;
      if (action === 'remove') await j.remove().catch(() => undefined);
      else if (await j.isFailed()) await j.retry();
      done++;
    }
    return { ok: true, done };
  }

  async failedUrls() {
    const rows = await this.prisma.competitorProduct.findMany({
      where: { OR: [{ monitoringStatus: { in: ['FAILING', 'UNSUPPORTED'] } }, { consecutiveFailures: { gt: 0 } }] },
      include: { organization: true },
      orderBy: { consecutiveFailures: 'desc' },
      take: 1000,
    });
    const retrying = new Set((await this.prisma.monitoringJob.findMany({ where: { competitorProductId: { in: rows.map((r) => r.id) }, trigger: 'RETRY', status: { in: ['QUEUED', 'RUNNING'] } }, select: { competitorProductId: true } })).map((j) => j.competitorProductId));
    return rows.map((r) => ({
      id: r.id, url: r.url, domain: r.domain, organization: r.organization.name, failures: r.consecutiveFailures, errorCode: r.lastErrorCode ?? 'PARSE_ERROR', errorMessage: r.lastErrorMessage,
      lastAttempt: r.lastCheckedAt ?? r.updatedAt, status: retrying.has(r.id) ? 'RETRYING' : r.monitoringStatus === 'UNSUPPORTED' ? 'UNSUPPORTED' : 'FAILING',
    }));
  }

  async failedUrlAction(ids: string[], action: 'retry' | 'unsupported') {
    const cps = await this.prisma.competitorProduct.findMany({ where: { id: { in: ids } } });
    for (const cp of cps) {
      if (action === 'retry') {
        await this.prisma.competitorProduct.update({ where: { id: cp.id }, data: { monitoringStatus: 'ACTIVE' } });
        await this.monitoring.enqueue(cp, 'RETRY');
      } else await this.prisma.competitorProduct.update({ where: { id: cp.id }, data: { monitoringStatus: 'UNSUPPORTED' } });
    }
    return { ok: true };
  }

  /* ---------------------------------------------------------------- supported sites */

  private siteFields = (s: Pick<SupportedSite, 'strategy' | 'priceSelector' | 'currencySelector' | 'availabilitySelector' | 'requiresJs' | 'requestsPerMinute'>) => ({
    strategy: s.strategy, priceSelector: s.priceSelector, currencySelector: s.currencySelector, availabilitySelector: s.availabilitySelector, requiresJs: s.requiresJs, rpm: s.requestsPerMinute,
  });

  async sites() {
    const [sites, stats] = await Promise.all([
      this.prisma.supportedSite.findMany({ orderBy: { domain: 'asc' } }),
      this.prisma.$queryRaw<{ domain: string; urls: bigint; checks: bigint; ok: bigint }[]>`
        SELECT cp.domain, count(DISTINCT cp.id) AS urls, count(pc.id) AS checks, count(pc.id) FILTER (WHERE pc.status = 'SUCCESS') AS ok
        FROM competitor_products cp
        LEFT JOIN price_checks pc ON pc."competitorProductId" = cp.id AND pc."checkedAt" >= now() - interval '7 days'
        GROUP BY cp.domain`,
    ]);
    return sites.map((s) => {
      const st = stats.find((x) => x.domain === s.domain);
      const checks = Number(st?.checks ?? 0);
      return {
        id: s.id, domain: s.domain, name: s.name, ...this.siteFields(s), status: s.status, version: s.version, notes: s.notes,
        urls: Number(st?.urls ?? 0), successRate: checks ? Math.round((Number(st!.ok) / checks) * 1000) / 10 : 100,
      };
    });
  }

  /** Saving a changed rule keeps the previous rule as a version so it can be rolled back. */
  async saveSite(
    actorName: string,
    s: { id?: string; domain: string; name: string; strategy: 'AUTO' | 'RULE' | 'BROWSER'; priceSelector: string; currencySelector: string; availabilitySelector: string; requiresJs: boolean; rpm: number; status: 'ACTIVE' | 'DISABLED'; notes?: string },
  ) {
    const domain = s.domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
    const data = { domain, name: s.name, strategy: s.strategy, priceSelector: s.priceSelector, currencySelector: s.currencySelector, availabilitySelector: s.availabilitySelector, requiresJs: s.requiresJs, requestsPerMinute: s.rpm, status: s.status, notes: s.notes };
    if (!s.id) {
      if (await this.prisma.supportedSite.findUnique({ where: { domain } })) throw Conflict('DUPLICATE', 'This domain already has a rule.');
      return this.prisma.supportedSite.create({ data });
    }
    const prev = await this.prisma.supportedSite.findUnique({ where: { id: s.id } });
    if (!prev) throw NotFound('Site');
    const changed = JSON.stringify(this.siteFields(prev)) !== JSON.stringify(this.siteFields({ ...data }));
    return this.prisma.$transaction(async (tx) => {
      if (changed) await tx.siteRuleVersion.create({ data: { siteId: prev.id, version: prev.version, rule: this.siteFields(prev), savedBy: actorName } });
      return tx.supportedSite.update({ where: { id: s.id }, data: { ...data, version: changed ? prev.version + 1 : prev.version } });
    });
  }

  async siteVersions(id: string) {
    const rows = await this.prisma.siteRuleVersion.findMany({ where: { siteId: id }, orderBy: { version: 'desc' } });
    return rows.map((r) => ({ version: r.version, savedAt: r.savedAt, savedBy: r.savedBy, rule: r.rule }));
  }

  async deleteSite(id: string) {
    await this.prisma.supportedSite.delete({ where: { id } });
    return { ok: true };
  }

  /** Live test of the current rules against a URL (no data is stored). */
  async testRule(url: string) {
    const u = await assertPublicUrl(url);
    const started = Date.now();
    try {
      const r = await this.monitoring.fetchAndExtract(u.toString(), domainOf(u.toString()), 'USD');
      return { price: r.price, currency: r.currency, availability: r.availability, method: r.method, ms: Date.now() - started };
    } catch (e) {
      if (e instanceof CheckError) throw new AppError(e.code, e.message, 422);
      throw e;
    }
  }

  /* ---------------------------------------------------------------- activity logs */

  async logs(where: Prisma.ActivityLogWhereInput = {}, take = 500) {
    const rows = await this.prisma.activityLog.findMany({ where, include: { actor: true, organization: true }, orderBy: { createdAt: 'desc' }, take });
    return rows.map((l) => ({
      id: l.id, actor: l.actor?.fullName ?? (l.actorType === 'SYSTEM' ? 'System' : '—'), actorType: l.actorType, organization: l.organization?.name ?? '—',
      action: l.action, entity: l.entityType, entityId: l.entityId ?? '', ip: l.ipAddress ?? '—', createdAt: l.createdAt, metadata: l.metadata,
    }));
  }

  /* ---------------------------------------------------------------- support tickets */

  private ticketView = (t: Prisma.SupportTicketGetPayload<{ include: { organization: true; assignedTo: true; messages: true } }>) => ({
    id: t.id, number: `TCK-${t.number}`, subject: t.subject, name: t.name, email: t.email, organization: t.organization?.name ?? t.company ?? undefined, topic: t.topic,
    priority: t.priority, status: t.status, assignee: t.assignedTo?.fullName, assigneeId: t.assignedToId, createdAt: t.createdAt, updatedAt: t.updatedAt,
    messages: t.messages.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).map((m) => ({ id: m.id, author: m.authorName, fromStaff: m.fromStaff, internal: m.isInternal, body: m.body, at: m.createdAt })),
  });

  async tickets(status?: string) {
    const rows = await this.prisma.supportTicket.findMany({ where: status ? { status: status as 'OPEN' } : {}, include: { organization: true, assignedTo: true, messages: true }, orderBy: { updatedAt: 'desc' }, take: 1000 });
    return rows.map(this.ticketView);
  }

  async ticket(id: string) {
    const t = await this.prisma.supportTicket.findUnique({ where: { id }, include: { organization: true, assignedTo: true, messages: true } });
    if (!t) throw NotFound('Ticket');
    return this.ticketView(t);
  }

  async reply(id: string, staff: { id: string; name: string }, body: string, internal: boolean) {
    const t = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!t) throw NotFound('Ticket');
    await this.prisma.ticketMessage.create({ data: { ticketId: id, authorId: staff.id, authorName: staff.name, fromStaff: true, isInternal: internal, body } });
    await this.prisma.supportTicket.update({ where: { id }, data: { status: !internal && t.status === 'OPEN' ? 'IN_PROGRESS' : undefined, updatedAt: new Date() } });
    if (!internal) {
      await this.mail.send({ to: t.email, subject: `Re: ${t.subject} [TCK-${t.number}]`, lines: [`Hi ${t.name},`, body, `— ${staff.name}, Price Monitor support`] });
    }
    return this.ticket(id);
  }

  async updateTicket(id: string, input: { status?: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'; priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'; assigneeId?: string | null }) {
    if (input.assigneeId) {
      const a = await this.prisma.user.findUnique({ where: { id: input.assigneeId } });
      if (!a || a.platformRole === 'CUSTOMER') throw new AppError('INVALID_ASSIGNEE', 'Tickets can only be assigned to staff.');
    }
    await this.prisma.supportTicket.update({ where: { id }, data: { status: input.status, priority: input.priority, assignedToId: input.assigneeId } });
    return { ok: true };
  }

  /* ---------------------------------------------------------------- platform settings */

  settingsGet() {
    return this.settings.get();
  }

  settingsSave(s: Partial<PlatformSettings>, userId: string) {
    return this.settings.save(s, userId);
  }
}
