import { Injectable, Logger } from '@nestjs/common';
import type { BillingCycle, Plan, Subscription } from '@prisma/client';
import Stripe from 'stripe';
import { AppError, NotFound } from '../../common/errors';
import { num } from '../../common/money';
import { hasAccess } from '../../common/subscription';
import { env } from '../../config/env';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { SettingsService } from '../settings/settings.service';

export const planView = (p: Plan, subscribers = 0) => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  description: p.description,
  priceMonthly: num(p.priceMonthly),
  priceYearly: num(p.priceYearly),
  productLimit: p.productLimit,
  urlLimit: p.competitorUrlLimit,
  checkIntervalHours: Math.round((p.checkIntervalMinutes / 60) * 100) / 100,
  historyDays: p.historyRetentionDays,
  features: p.features as string[],
  popular: p.popular,
  isActive: p.isActive,
  isPublic: p.isPublic,
  trialDays: p.trialDays,
  sortOrder: p.sortOrder,
  stripePriceMonthlyId: p.stripePriceMonthlyId,
  stripePriceYearlyId: p.stripePriceYearlyId,
  subscribers,
});

export const subscriptionView = (s: Subscription) => ({
  id: s.id,
  planId: s.planId,
  status: s.status,
  cycle: s.billingCycle,
  currentPeriodStart: s.currentPeriodStart,
  currentPeriodEnd: s.currentPeriodEnd,
  trialEndsAt: s.trialEndsAt ?? undefined,
  cancelAtPeriodEnd: s.cancelAtPeriodEnd,
  paymentMethod: s.paymentMethod ?? '',
  coupon: s.couponCode ?? undefined,
});

const addCycle = (from: Date, cycle: BillingCycle) => {
  const d = new Date(from);
  if (cycle === 'YEARLY') d.setUTCFullYear(d.getUTCFullYear() + 1);
  else d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
};

/**
 * Billing. With STRIPE_SECRET_KEY set, plan changes go through Stripe Checkout / subscription updates and the
 * webhook is the source of truth. Without it (local development) changes apply directly so the app is usable.
 */
@Injectable()
export class BillingService {
  private readonly logger = new Logger('Billing');
  readonly stripe = env().STRIPE_SECRET_KEY ? new Stripe(env().STRIPE_SECRET_KEY) : null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly settings: SettingsService,
  ) {}

  async plans(publicOnly: boolean) {
    const plans = await this.prisma.plan.findMany({ where: publicOnly ? { isActive: true, isPublic: true } : { isActive: true }, orderBy: { sortOrder: 'asc' } });
    return plans.map((p) => planView(p));
  }

  current(organizationId: string) {
    return this.prisma.subscription.findFirst({ where: { organizationId }, orderBy: { createdAt: 'desc' }, include: { plan: true } });
  }

  async subscription(organizationId: string) {
    const s = await this.current(organizationId);
    if (!s) throw NotFound('Subscription');
    const grace = (await this.settings.get()).gracePeriodDays;
    return { subscription: subscriptionView(s), plan: planView(s.plan), hasAccess: hasAccess(s, grace), stripeEnabled: !!this.stripe };
  }

  async payments(organizationId: string) {
    const rows = await this.prisma.payment.findMany({ where: { organizationId }, include: { subscription: { include: { plan: true } }, organization: true }, orderBy: { createdAt: 'desc' } });
    return rows.map((p) => ({
      id: p.id, invoiceNumber: p.invoiceNumber, organization: p.organization.name, plan: p.subscription?.plan.name ?? '—', amount: num(p.amount)!, currency: p.currency,
      status: p.status, method: p.method ?? '—', date: p.paidAt ?? p.createdAt, invoiceUrl: p.hostedInvoiceUrl, pdfUrl: p.invoicePdfUrl,
    }));
  }

  /**
   * Upgrade/downgrade. Downgrades are blocked while usage is above the new plan's limits (spec rule).
   * Returns { url } when the customer must finish payment in Stripe Checkout.
   */
  async changePlan(organizationId: string, planId: string, cycle: BillingCycle) {
    const [target, sub, products, urls] = await Promise.all([
      this.prisma.plan.findFirst({ where: { id: planId, isActive: true } }),
      this.current(organizationId),
      this.prisma.product.count({ where: { organizationId, deletedAt: null, status: { not: 'ARCHIVED' } } }),
      this.prisma.competitorProduct.count({ where: { organizationId } }),
    ]);
    if (!target) throw NotFound('Plan');
    if (target.priceMonthly === null) throw new AppError('CONTACT_SALES', 'This plan is arranged with our sales team. Please contact us.');
    if (target.productLimit !== null && products > target.productLimit) {
      throw new AppError('DOWNGRADE_BLOCKED', `You track ${products} products but ${target.name} allows ${target.productLimit}. Remove ${products - target.productLimit} products first.`);
    }
    if (target.competitorUrlLimit !== null && urls > target.competitorUrlLimit) {
      throw new AppError('DOWNGRADE_BLOCKED', `You track ${urls} competitor URLs but ${target.name} allows ${target.competitorUrlLimit}. Remove ${urls - target.competitorUrlLimit} URLs first.`);
    }

    if (this.stripe) {
      const priceId = cycle === 'YEARLY' ? target.stripePriceYearlyId : target.stripePriceMonthlyId;
      if (!priceId) throw new AppError('PLAN_NOT_SYNCED', 'This plan is not connected to Stripe yet. Please contact support.', 503);
      if (sub?.stripeSubscriptionId && sub.status !== 'CANCELED') {
        const remote = await this.stripe.subscriptions.retrieve(sub.stripeSubscriptionId);
        await this.stripe.subscriptions.update(sub.stripeSubscriptionId, {
          items: [{ id: remote.items.data[0]!.id, price: priceId }],
          proration_behavior: 'create_prorations',
          cancel_at_period_end: false,
        });
        return { ok: true }; // webhook updates the row
      }
      const customer = await this.customerId(organizationId);
      const session = await this.stripe.checkout.sessions.create({
        mode: 'subscription',
        customer,
        line_items: [{ price: priceId, quantity: 1 }],
        success_url: `${env().APP_URL}/app/billing?checkout=success`,
        cancel_url: `${env().APP_URL}/app/billing?checkout=cancel`,
        subscription_data: { metadata: { organizationId, planId } },
        metadata: { organizationId, planId },
        allow_promotion_codes: true,
      });
      return { ok: true, url: session.url };
    }

    // Development mode: apply directly.
    const grace = (await this.settings.get()).gracePeriodDays;
    const wasInactive = !sub || !hasAccess(sub, grace) || sub.status === 'TRIALING';
    const now = new Date();
    if (sub) {
      await this.prisma.subscription.update({
        where: { id: sub.id },
        data: {
          planId, billingCycle: cycle, status: 'ACTIVE', cancelAtPeriodEnd: false, trialEndsAt: null, canceledAt: null,
          ...(wasInactive ? { currentPeriodStart: now, currentPeriodEnd: addCycle(now, cycle) } : {}),
          paymentMethod: sub.paymentMethod ?? 'Test card •••• 4242',
        },
      });
    } else {
      await this.prisma.subscription.create({ data: { organizationId, planId, billingCycle: cycle, status: 'ACTIVE', currentPeriodEnd: addCycle(now, cycle), paymentMethod: 'Test card •••• 4242' } });
    }
    if (wasInactive) {
      const s = (await this.current(organizationId))!;
      const amount = num(cycle === 'YEARLY' ? target.priceYearly : target.priceMonthly)!;
      await this.prisma.payment.create({ data: { organizationId, subscriptionId: s.id, amount, status: 'PAID', invoiceNumber: await this.invoiceNumber(), method: s.paymentMethod, paidAt: now } });
    }
    return { ok: true };
  }

  async cancel(organizationId: string) {
    const sub = await this.current(organizationId);
    if (!sub) throw NotFound('Subscription');
    if (this.stripe && sub.stripeSubscriptionId) await this.stripe.subscriptions.update(sub.stripeSubscriptionId, { cancel_at_period_end: true });
    await this.prisma.subscription.update({ where: { id: sub.id }, data: { cancelAtPeriodEnd: true } });
    return { ok: true };
  }

  async resume(organizationId: string) {
    const sub = await this.current(organizationId);
    if (!sub) throw NotFound('Subscription');
    if (this.stripe && sub.stripeSubscriptionId) await this.stripe.subscriptions.update(sub.stripeSubscriptionId, { cancel_at_period_end: false });
    await this.prisma.subscription.update({ where: { id: sub.id }, data: { cancelAtPeriodEnd: false } });
    return { ok: true };
  }

  async portal(organizationId: string) {
    if (!this.stripe) throw new AppError('STRIPE_DISABLED', 'Online billing is not configured on this server.', 503);
    const session = await this.stripe.billingPortal.sessions.create({ customer: await this.customerId(organizationId), return_url: `${env().APP_URL}/app/billing` });
    return { url: session.url };
  }

  async retryPayment(organizationId: string, paymentId: string) {
    const p = await this.prisma.payment.findFirst({ where: { id: paymentId, organizationId } });
    if (!p || p.status !== 'FAILED') throw new AppError('NOT_RETRYABLE', 'This invoice cannot be retried.');
    if (this.stripe && p.stripeInvoiceId) {
      try {
        await this.stripe.invoices.pay(p.stripeInvoiceId);
      } catch (e) {
        throw new AppError('CARD_DECLINED', (e as Error).message || 'Your card was declined. Update your payment method and try again.', 402);
      }
      return { ok: true };
    }
    const updated = await this.prisma.payment.update({ where: { id: p.id }, data: { status: 'PAID', paidAt: new Date() } });
    if (p.subscriptionId) await this.prisma.subscription.updateMany({ where: { id: p.subscriptionId, status: 'PAST_DUE' }, data: { status: 'ACTIVE' } });
    return { ...updated, amount: num(updated.amount) };
  }

  private async customerId(organizationId: string) {
    const org = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, include: { owner: true } });
    if (org.stripeCustomerId) return org.stripeCustomerId;
    const c = await this.stripe!.customers.create({ name: org.name, email: org.owner.email, metadata: { organizationId } });
    await this.prisma.organization.update({ where: { id: org.id }, data: { stripeCustomerId: c.id } });
    return c.id;
  }

  async invoiceNumber() {
    const n = await this.prisma.payment.count();
    return `PM-${new Date().getUTCFullYear()}-${String(n + 1).padStart(5, '0')}`;
  }

  /* ---------------------------------------------------------------- webhook */

  /** Stripe webhook: verified signature, idempotent via stripe_events. */
  async webhook(rawBody: Buffer, signature: string | undefined) {
    if (!this.stripe || !env().STRIPE_WEBHOOK_SECRET) throw new AppError('STRIPE_DISABLED', 'Stripe is not configured.', 503);
    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature ?? '', env().STRIPE_WEBHOOK_SECRET);
    } catch {
      throw new AppError('INVALID_SIGNATURE', 'Invalid webhook signature.', 400);
    }
    const seen = await this.prisma.stripeEvent.findUnique({ where: { eventId: event.id } });
    if (seen) return { received: true, duplicate: true };

    switch (event.type) {
      case 'checkout.session.completed':
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const obj = event.data.object as Stripe.Checkout.Session | Stripe.Subscription;
        const subId = 'subscription' in obj && typeof obj.subscription === 'string' ? obj.subscription : obj.object === 'subscription' ? obj.id : null;
        if (subId) await this.syncSubscription(await this.stripe.subscriptions.retrieve(subId, { expand: ['default_payment_method'] }));
        break;
      }
      case 'invoice.paid':
      case 'invoice.payment_failed':
        await this.syncInvoice(event.data.object as Stripe.Invoice, event.type === 'invoice.paid');
        break;
      case 'charge.refunded': {
        const ch = event.data.object as Stripe.Charge;
        if (ch.payment_intent) {
          await this.prisma.payment.updateMany({
            where: { stripePaymentIntentId: String(ch.payment_intent) },
            data: { status: ch.amount_refunded >= ch.amount ? 'REFUNDED' : 'PAID', refundedAmount: ch.amount_refunded / 100 },
          });
        }
        break;
      }
      default:
        break;
    }
    await this.prisma.stripeEvent.create({ data: { eventId: event.id, type: event.type } });
    return { received: true };
  }

  private async syncSubscription(s: Stripe.Subscription) {
    const organizationId = s.metadata.organizationId ?? (await this.prisma.organization.findFirst({ where: { stripeCustomerId: String(s.customer) } }))?.id;
    if (!organizationId) return this.logger.warn(`subscription ${s.id} has no organization`);
    const item = s.items.data[0]!;
    const priceId = item.price.id;
    const plan = await this.prisma.plan.findFirst({ where: { OR: [{ stripePriceMonthlyId: priceId }, { stripePriceYearlyId: priceId }] } });
    if (!plan) return this.logger.warn(`price ${priceId} has no plan`);
    const status = ({ trialing: 'TRIALING', active: 'ACTIVE', past_due: 'PAST_DUE', unpaid: 'PAST_DUE', canceled: 'CANCELED', incomplete: 'INCOMPLETE', incomplete_expired: 'CANCELED', paused: 'PAST_DUE' } as const)[s.status];
    const pm = s.default_payment_method as Stripe.PaymentMethod | null;
    const sub = s as unknown as { current_period_start?: number; current_period_end?: number };
    const start = sub.current_period_start ?? (item as unknown as { current_period_start: number }).current_period_start;
    const end = sub.current_period_end ?? (item as unknown as { current_period_end: number }).current_period_end;
    const data = {
      organizationId, planId: plan.id, status, billingCycle: (item.price.recurring?.interval === 'year' ? 'YEARLY' : 'MONTHLY') as BillingCycle,
      currentPeriodStart: new Date(start * 1000), currentPeriodEnd: new Date(end * 1000), cancelAtPeriodEnd: s.cancel_at_period_end,
      trialEndsAt: s.trial_end ? new Date(s.trial_end * 1000) : null, canceledAt: s.canceled_at ? new Date(s.canceled_at * 1000) : null,
      paymentMethod: pm?.card ? `${pm.card.brand.toUpperCase()} •••• ${pm.card.last4}` : undefined,
      couponCode: (s as unknown as { discount?: { coupon?: { id: string } } }).discount?.coupon?.id ?? null,
    };
    const existing = await this.prisma.subscription.findFirst({ where: { OR: [{ stripeSubscriptionId: s.id }, { organizationId, stripeSubscriptionId: null }] }, orderBy: { createdAt: 'desc' } });
    if (existing) await this.prisma.subscription.update({ where: { id: existing.id }, data: { ...data, stripeSubscriptionId: s.id } });
    else await this.prisma.subscription.create({ data: { ...data, stripeSubscriptionId: s.id } });
  }

  private async syncInvoice(inv: Stripe.Invoice, paid: boolean) {
    const org = await this.prisma.organization.findFirst({ where: { stripeCustomerId: String(inv.customer) }, include: { owner: true } });
    if (!org) return;
    const invAny = inv as unknown as { subscription?: string | null; payment_intent?: string | null; parent?: { subscription_details?: { subscription?: string } } };
    const stripeSubId = invAny.subscription ?? invAny.parent?.subscription_details?.subscription ?? null;
    const sub = stripeSubId ? await this.prisma.subscription.findUnique({ where: { stripeSubscriptionId: String(stripeSubId) } }) : null;
    const data = {
      organizationId: org.id, subscriptionId: sub?.id ?? null, amount: (paid ? inv.amount_paid : inv.amount_due) / 100, currency: inv.currency.toUpperCase(),
      status: paid ? ('PAID' as const) : ('FAILED' as const), invoiceNumber: inv.number ?? inv.id!, hostedInvoiceUrl: inv.hosted_invoice_url, invoicePdfUrl: inv.invoice_pdf,
      stripePaymentIntentId: invAny.payment_intent ? String(invAny.payment_intent) : null, paidAt: paid ? new Date() : null, method: sub?.paymentMethod,
    };
    await this.prisma.payment.upsert({ where: { stripeInvoiceId: inv.id! }, create: { ...data, stripeInvoiceId: inv.id! }, update: data });
    if (!paid) {
      if (sub) await this.prisma.subscription.update({ where: { id: sub.id }, data: { status: 'PAST_DUE' } });
      await this.mail.send({
        to: org.owner.email,
        subject: 'Your Price Monitor payment failed',
        lines: [`We could not charge your card for ${org.name}.`, 'Monitoring keeps running during the grace period. Please update your payment method to avoid interruption.'],
        action: { label: 'Update payment method', url: `${env().APP_URL}/app/billing` },
      });
    }
  }
}
