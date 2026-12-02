/**
 * API service layer.
 * Every function mirrors an endpoint from the spec (section 12). Today they read/write the in-memory
 * mock database; to connect the NestJS backend, replace the body with `http.get('/products', { params })` etc.
 * Screens never touch mock data directly.
 */
import * as db from '@/mock/seed';
import type {
  Alert, AlertOverride, AlertSetting, ApiKey, Competitor, CompetitorProduct, Member, Organization, Plan, PlatformSettings, PlatformStatus, Product, Report,
  ReportSchedule, SiteRuleFields, Subscription, SupportedSite, Ticket,
} from '@/types';
import { changePct, delay, domainOf, isPrivateHost, isValidUrl, uid } from './utils';

export class ApiError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const ok = async <T,>(v: T, ms = 300) => {
  await delay(ms);
  return clone(v);
};

const currentPlan = () => db.plans.find((p) => p.id === db.subscription.planId)!;

/* ---------- derived helpers ---------- */
export interface ProductRow extends Product {
  competitorCount: number;
  lowest: number | null;
  highest: number | null;
  position: 'CHEAPEST' | 'MIDDLE' | 'MOST_EXPENSIVE' | 'NO_DATA';
  rank: number;
  of: number;
  lastChange: number | null;
  outOfStock: number;
}

function productRow(p: Product): ProductRow {
  const cps = db.competitorProducts.filter((c) => c.productId === p.id && c.currentPrice !== null);
  const inStock = cps.filter((c) => c.availability !== 'OUT_OF_STOCK');
  const prices = inStock.map((c) => c.currentPrice!) as number[];
  const lowest = prices.length ? Math.min(...prices) : null;
  const highest = prices.length ? Math.max(...prices) : null;
  const all = [...prices, p.sellingPrice].sort((a, b) => a - b);
  const rank = all.indexOf(p.sellingPrice) + 1;
  let position: ProductRow['position'] = 'NO_DATA';
  if (prices.length) position = rank === 1 ? 'CHEAPEST' : rank === all.length ? 'MOST_EXPENSIVE' : 'MIDDLE';
  const changes = cps.map((c) => changePct(c.previousPrice, c.currentPrice) ?? 0).filter((v) => v !== 0);
  return {
    ...p,
    competitorCount: db.competitorProducts.filter((c) => c.productId === p.id).length,
    lowest,
    highest,
    position,
    rank,
    of: all.length,
    lastChange: changes.length ? changes[0]! : null,
    outOfStock: cps.filter((c) => c.availability === 'OUT_OF_STOCK').length,
  };
}

function assertProductLimit(extra = 1) {
  const plan = currentPlan();
  const used = db.products.filter((p) => p.status !== 'ARCHIVED').length;
  if (plan.productLimit !== null && used + extra > plan.productLimit) {
    throw new ApiError('PLAN_LIMIT_REACHED', `Your ${plan.name} plan allows ${plan.productLimit} products.`);
  }
}

/* ================= AUTH ================= */
export const authApi = {
  async login(email: string, password: string) {
    await delay(600);
    if (!email || password.length < 6) throw new ApiError('INVALID_CREDENTIALS', 'Invalid email or password.');
    if (email.toLowerCase().includes('suspended')) throw new ApiError('ACCOUNT_SUSPENDED', 'This account has been suspended. Please contact support.');
    return { token: 'demo-access-token' };
  },
  async register(input: { name: string; email: string; company: string; password: string }) {
    await delay(700);
    if (input.email.toLowerCase().startsWith('taken')) throw new ApiError('EMAIL_TAKEN', 'An account with this email already exists.');
    return { ok: true };
  },
  forgotPassword: async (_email: string) => ok({ ok: true }, 600),
  resetPassword: async (token: string, _password: string) => {
    await delay(600);
    if (token === 'expired') throw new ApiError('TOKEN_EXPIRED', 'This reset link has expired.');
    return { ok: true };
  },
  verifyEmail: async (token: string) => {
    await delay(900);
    if (token === 'expired') throw new ApiError('TOKEN_EXPIRED', 'This verification link has expired.');
    return { ok: true };
  },
  resendVerification: async () => ok({ ok: true }, 500),

  /* Two-factor authentication (required for staff accounts) */
  mfaSetup: async (email: string) => {
    // Real API: POST /auth/2fa/setup → TOTP secret + otpauth URL (rendered as a QR code).
    const secret = Array.from({ length: 16 }, (_, i) => 'ABCDEFGHJKLMNPQRSTUVWXYZ234567'[(email.charCodeAt(i % email.length) * (i + 7)) % 30]).join('');
    return ok({ secret, otpauthUrl: `otpauth://totp/Smart%20Stack%20Developers:${encodeURIComponent(email)}?secret=${secret}&issuer=Smart%20Stack%20Developers` }, 400);
  },
  async verifyMfa(code: string, kind: 'totp' | 'recovery' = 'totp') {
    await delay(600);
    const valid = kind === 'totp' ? /^\d{6}$/.test(code) && code !== '000000' : /^[a-z0-9]{4}-[a-z0-9]{4}$/i.test(code);
    if (!valid) throw new ApiError('INVALID_CODE', kind === 'totp' ? 'That code is not valid. Check your authenticator app and try again.' : 'That recovery code is not valid.');
    return { ok: true };
  },
  recoveryCodes: () =>
    ok(Array.from({ length: 8 }, () => `${Math.random().toString(36).slice(2, 6)}-${Math.random().toString(36).slice(2, 6)}`), 300),
};

/* ================= PLATFORM STATUS ================= */
export const platformApi = {
  // Real API: GET /platform/status (public, cached) — never exposes secrets.
  status: () =>
    ok<PlatformStatus>({
      maintenanceMode: db.platformSettings.maintenanceMode,
      announcement: db.platformSettings.announcement,
      flags: db.platformSettings.flags,
    }, 120),
};

/* ================= PUBLIC ================= */
export const publicApi = {
  plans: () => ok(db.plans.filter((p) => p.isPublic && p.isActive)),
  contact: async (input: Record<string, string>) => {
    await delay(700);
    db.tickets.unshift({
      id: `TCK-${2100 + db.tickets.length}`, subject: `${input.topic}: message from ${input.name}`, name: input.name!, email: input.email!,
      organization: input.company || undefined, topic: (input.topic as Ticket['topic']) || 'Support', priority: 'MEDIUM', status: 'OPEN',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      messages: [{ id: uid('m'), author: input.name!, fromStaff: false, internal: false, body: input.message!, at: new Date().toISOString() }],
    });
    return { ok: true };
  },
  newsletter: (_email: string) => ok({ ok: true }, 500),
};

/* ================= DASHBOARD ================= */
export const dashboardApi = {
  async summary() {
    const rows = db.products.map(productRow);
    const cps = db.competitorProducts;
    const lastChecked = cps.map((c) => c.lastCheckedAt).filter(Boolean).sort().reverse()[0] ?? null;
    return ok({
      trackedProducts: db.products.filter((p) => p.status === 'ACTIVE').length,
      competitors: db.competitors.length,
      increases: cps.filter((c) => (changePct(c.previousPrice, c.currentPrice) ?? 0) > 0).length,
      decreases: cps.filter((c) => (changePct(c.previousPrice, c.currentPrice) ?? 0) < 0).length,
      outOfStock: cps.filter((c) => c.availability === 'OUT_OF_STOCK').length,
      failing: cps.filter((c) => c.monitoringStatus === 'FAILING').length,
      lastSuccessfulCheck: lastChecked,
      cheapest: rows.filter((r) => r.position === 'CHEAPEST').length,
      middle: rows.filter((r) => r.position === 'MIDDLE').length,
      expensive: rows.filter((r) => r.position === 'MOST_EXPENSIVE').length,
    });
  },
  async trends(days: number) {
    const all = db.products.slice(0, 12).map((p) => db.buildHistory(p.id, days));
    const out = all[0]!.map((row, i) => {
      let own = 0, comp = 0, low = 0, n = 0;
      all.forEach((series) => {
        const r = series[i]!;
        const compVals = Object.entries(r).filter(([k]) => k.startsWith('cmp_')).map(([, v]) => v as number);
        if (!compVals.length) return;
        own += r.own as number;
        comp += compVals.reduce((a, b) => a + b, 0) / compVals.length;
        low += Math.min(...compVals);
        n++;
      });
      return { date: row.date as string, myAvg: +(own / n).toFixed(2), compAvg: +(comp / n).toFixed(2), lowestAvg: +(low / n).toFixed(2) };
    });
    return ok(out);
  },
  async recentChanges(limit = 10) {
    const changed = db.competitorProducts
      .filter((c) => c.currentPrice !== null && c.previousPrice !== null && c.currentPrice !== c.previousPrice)
      .sort((a, b) => (b.lastCheckedAt ?? '').localeCompare(a.lastCheckedAt ?? ''))
      .slice(0, limit)
      .map((c) => ({
        ...c,
        product: db.products.find((p) => p.id === c.productId)!,
        competitor: db.competitors.find((x) => x.id === c.competitorId)!,
        change: changePct(c.previousPrice, c.currentPrice)!,
      }));
    return ok(changed);
  },
};

/* ================= PRODUCTS ================= */
export const productsApi = {
  list: () => ok(db.products.filter((p) => p.status !== 'ARCHIVED').map(productRow)),
  get: async (id: string) => {
    const p = db.products.find((x) => x.id === id);
    if (!p) {
      await delay(200);
      throw new ApiError('NOT_FOUND', 'Product not found');
    }
    return ok(productRow(p));
  },
  categories: () => ok([...new Set(db.products.map((p) => p.category))].sort()),
  usage: () => {
    const plan = currentPlan();
    return ok({
      products: db.products.filter((p) => p.status !== 'ARCHIVED').length,
      productLimit: plan.productLimit,
      urls: db.competitorProducts.length,
      urlLimit: plan.urlLimit,
      plan: plan.name,
    }, 150);
  },
  async create(input: Omit<Product, 'id' | 'createdAt'>) {
    await delay(500);
    assertProductLimit();
    if (input.sku && db.products.some((p) => p.sku.toLowerCase() === input.sku.toLowerCase())) throw new ApiError('DUPLICATE_SKU', 'A product with this SKU already exists.');
    const p: Product = { ...input, id: uid('prd'), createdAt: new Date().toISOString() };
    db.products.unshift(p);
    return clone(p);
  },
  async update(id: string, input: Partial<Product>) {
    await delay(500);
    const p = db.products.find((x) => x.id === id);
    if (!p) throw new ApiError('NOT_FOUND', 'Product not found');
    if (input.sku && db.products.some((x) => x.id !== id && x.sku.toLowerCase() === input.sku!.toLowerCase())) throw new ApiError('DUPLICATE_SKU', 'A product with this SKU already exists.');
    Object.assign(p, input);
    return clone(p);
  },
  async remove(ids: string[]) {
    await delay(400);
    ids.forEach((id) => {
      const i = db.products.findIndex((p) => p.id === id);
      if (i >= 0) db.products.splice(i, 1);
      for (let k = db.competitorProducts.length - 1; k >= 0; k--) if (db.competitorProducts[k]!.productId === id) db.competitorProducts.splice(k, 1);
    });
    return { ok: true };
  },
  async bulk(ids: string[], action: 'PAUSE' | 'RESUME' | 'CATEGORY', category?: string) {
    await delay(400);
    db.products.filter((p) => ids.includes(p.id)).forEach((p) => {
      if (action === 'PAUSE') p.status = 'PAUSED';
      if (action === 'RESUME') p.status = 'ACTIVE';
      if (action === 'CATEGORY' && category) p.category = category;
    });
    return { ok: true };
  },
  async import(rows: Omit<Product, 'id' | 'createdAt'>[]) {
    await delay(1200);
    assertProductLimit(rows.length);
    rows.forEach((r) => db.products.unshift({ ...r, id: uid('prd'), createdAt: new Date().toISOString() }));
    return { imported: rows.length };
  },
  history: (id: string, days: number) => ok(db.buildHistory(id, days), 350),
};

/* ================= COMPETITORS ================= */
/* ================= SHOPIFY IMPORT (feature flag: shopify) ================= */
export const shopifyApi = {
  // Real API: GET /integrations/shopify/connect → OAuth redirect; then GET /integrations/shopify/products.
  async connect(shop: string) {
    await delay(1200);
    const domain = shop.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) throw new ApiError('INVALID_SHOP', 'Enter your store address, e.g. mystore.myshopify.com');
    const existing = new Set(db.products.map((p) => p.sku));
    return { shop: domain, products: clone(db.shopifyCatalog).map((p) => ({ ...p, alreadyImported: existing.has(p.sku) })) };
  },
};

export interface CompetitorRow extends Competitor {
  urls: number;
  cheaperThanMe: number;
  pricierThanMe: number;
  avgGap: number | null;
  successRate: number;
}
function competitorRow(c: Competitor): CompetitorRow {
  const cps = db.competitorProducts.filter((x) => x.competitorId === c.id);
  const gaps: number[] = [];
  let cheaper = 0, pricier = 0;
  cps.forEach((cp) => {
    const p = db.products.find((x) => x.id === cp.productId);
    if (!p || cp.currentPrice === null) return;
    const g = ((cp.currentPrice - p.sellingPrice) / p.sellingPrice) * 100;
    gaps.push(g);
    if (g < 0) cheaper++;
    else if (g > 0) pricier++;
  });
  const failing = cps.filter((x) => x.monitoringStatus === 'FAILING').length;
  return {
    ...c,
    urls: cps.length,
    cheaperThanMe: cheaper,
    pricierThanMe: pricier,
    avgGap: gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : null,
    successRate: cps.length ? Math.round(((cps.length - failing) / cps.length) * 1000) / 10 : 100,
  };
}

export const competitorsApi = {
  list: () => ok(db.competitors.map(competitorRow)),
  get: async (id: string) => {
    const c = db.competitors.find((x) => x.id === id);
    if (!c) throw new ApiError('NOT_FOUND', 'Competitor not found');
    return ok(competitorRow(c));
  },
  async create(input: { name: string; websiteUrl: string; notes?: string }) {
    await delay(450);
    const domain = domainOf(input.websiteUrl);
    if (db.competitors.some((c) => c.domain === domain)) throw new ApiError('DUPLICATE', 'This competitor already exists.');
    const c: Competitor = { id: uid('cmp'), name: input.name, websiteUrl: input.websiteUrl, domain, notes: input.notes, status: 'ACTIVE', supported: db.supportedSites.some((s) => s.domain === domain && s.status === 'ACTIVE'), createdAt: new Date().toISOString() };
    db.competitors.push(c);
    return clone(c);
  },
  async update(id: string, input: Partial<Competitor>) {
    await delay(400);
    const c = db.competitors.find((x) => x.id === id)!;
    Object.assign(c, input, input.websiteUrl ? { domain: domainOf(input.websiteUrl) } : {});
    return clone(c);
  },
  async remove(id: string) {
    await delay(400);
    db.competitors.splice(db.competitors.findIndex((c) => c.id === id), 1);
    for (let k = db.competitorProducts.length - 1; k >= 0; k--) if (db.competitorProducts[k]!.competitorId === id) db.competitorProducts.splice(k, 1);
    return { ok: true };
  },
};

/* ================= COMPETITOR PRODUCTS (URLs) ================= */
export interface CompetitorProductRow extends CompetitorProduct {
  competitor: Competitor;
  product: Product;
  diff: number | null;
}
const cpRow = (cp: CompetitorProduct): CompetitorProductRow => {
  const product = db.products.find((p) => p.id === cp.productId)!;
  return {
    ...cp,
    competitor: db.competitors.find((c) => c.id === cp.competitorId)!,
    product,
    diff: cp.currentPrice !== null ? ((cp.currentPrice - product.sellingPrice) / product.sellingPrice) * 100 : null,
  };
};

export const competitorProductsApi = {
  forProduct: (productId: string) => ok(db.competitorProducts.filter((c) => c.productId === productId).map(cpRow)),
  forCompetitor: (competitorId: string) => ok(db.competitorProducts.filter((c) => c.competitorId === competitorId).map(cpRow)),
  async validateUrl(url: string, productId?: string) {
    await delay(900);
    if (!isValidUrl(url)) throw new ApiError('INVALID_URL', 'Enter a valid http(s) URL.');
    if (isPrivateHost(url)) throw new ApiError('URL_NOT_ALLOWED', 'Private or local addresses are not allowed.');
    if (productId && db.competitorProducts.some((c) => c.productId === productId && c.url === url)) throw new ApiError('DUPLICATE_URL', 'This URL is already tracked for this product.');
    const domain = domainOf(url);
    const site = db.supportedSites.find((s) => s.domain === domain && s.status === 'ACTIVE');
    const p = db.products.find((x) => x.id === productId);
    const base = p?.sellingPrice ?? 100;
    return { domain, supported: !!site, preview: { price: Math.round(base * (0.9 + (url.length % 20) / 100) * 100) / 100, currency: 'USD', availability: 'IN_STOCK' as const } };
  },
  async add(productId: string, input: { competitorId: string; url: string }) {
    await delay(500);
    const plan = currentPlan();
    if (plan.urlLimit !== null && db.competitorProducts.length >= plan.urlLimit) throw new ApiError('PLAN_LIMIT_REACHED', `Your ${plan.name} plan allows ${plan.urlLimit} competitor URLs.`);
    const cp: CompetitorProduct = {
      id: uid('cp'), productId, competitorId: input.competitorId, url: input.url, currentPrice: null, previousPrice: null, currency: 'USD',
      availability: 'UNKNOWN', monitoringStatus: 'PENDING', lastCheckedAt: null, consecutiveFailures: 0, extractionMethod: '—',
    };
    db.competitorProducts.push(cp);
    // simulate the first background check finishing
    setTimeout(() => {
      const p = db.products.find((x) => x.id === productId);
      cp.currentPrice = Math.round((p?.sellingPrice ?? 100) * 0.97 * 100) / 100;
      cp.previousPrice = cp.currentPrice;
      cp.availability = 'IN_STOCK';
      cp.monitoringStatus = 'ACTIVE';
      cp.lastCheckedAt = new Date().toISOString();
      cp.extractionMethod = 'JSON_LD';
    }, 4000);
    return cpRow(cp);
  },
  async setStatus(id: string, status: 'ACTIVE' | 'PAUSED') {
    await delay(300);
    db.competitorProducts.find((c) => c.id === id)!.monitoringStatus = status;
    return { ok: true };
  },
  async remove(id: string) {
    await delay(300);
    db.competitorProducts.splice(db.competitorProducts.findIndex((c) => c.id === id), 1);
    return { ok: true };
  },
  async checkNow(id: string) {
    await delay(2200);
    const cp = db.competitorProducts.find((c) => c.id === id)!;
    cp.lastCheckedAt = new Date().toISOString();
    if (cp.monitoringStatus === 'PENDING' || cp.monitoringStatus === 'FAILING') {
      const p = db.products.find((x) => x.id === cp.productId)!;
      cp.currentPrice = cp.currentPrice ?? Math.round(p.sellingPrice * 0.98 * 100) / 100;
      cp.monitoringStatus = 'ACTIVE';
      cp.consecutiveFailures = 0;
      cp.lastError = undefined;
      cp.availability = 'IN_STOCK';
    }
    return cpRow(cp);
  },
};

/* ================= COMPARISON ================= */
export const comparisonApi = {
  matrix: () =>
    ok({
      competitors: db.competitors,
      rows: db.products.filter((p) => p.status !== 'ARCHIVED').map((p) => ({
        ...productRow(p),
        prices: Object.fromEntries(
          db.competitorProducts.filter((c) => c.productId === p.id).map((c) => [c.competitorId, { price: c.currentPrice, availability: c.availability }]),
        ) as Record<string, { price: number | null; availability: string }>,
      })),
    }),
};

/* ================= ALERTS ================= */
export interface AlertRow extends Alert {
  productName: string;
  competitorName?: string;
}
const alertRow = (a: Alert): AlertRow => ({
  ...a,
  productName: db.products.find((p) => p.id === a.productId)?.name ?? 'Deleted product',
  competitorName: db.competitors.find((c) => c.id === a.competitorId)?.name,
});

export const alertsApi = {
  list: () => ok(db.alerts.map(alertRow), 250),
  unreadCount: () => ok(db.alerts.filter((a) => !a.isRead).length, 100),
  async markRead(id: string, isRead = true) {
    db.alerts.find((a) => a.id === id)!.isRead = isRead;
    return ok({ ok: true }, 100);
  },
  async markAllRead() {
    db.alerts.forEach((a) => (a.isRead = true));
    return ok({ ok: true }, 200);
  },
  settings: () => ok({ rules: db.alertSettings, threshold: 1, thresholdType: 'PERCENT' as 'PERCENT' | 'AMOUNT', emailMode: 'INSTANT' as 'INSTANT' | 'DIGEST', digestTime: '08:00', overrides: db.alertOverrides }),
  async saveSettings(rules: AlertSetting[], overrides?: AlertOverride[]) {
    await delay(500);
    db.alertSettings.splice(0, db.alertSettings.length, ...rules);
    if (overrides) db.alertOverrides.splice(0, db.alertOverrides.length, ...overrides);
    return { ok: true };
  },
};

/* ================= REPORTS ================= */
/** Files are deleted 30 days after generation (spec §7, module 7). */
export const REPORT_TTL_DAYS = 30;
export const reportExpiresAt = (r: Pick<Report, 'createdAt'>) => new Date(new Date(r.createdAt).getTime() + REPORT_TTL_DAYS * 864e5);

function runReport(r: Report) {
  setTimeout(() => (r.status = 'PROCESSING'), 1500);
  setTimeout(() => {
    r.status = 'READY';
    r.rows = 20 + Math.floor(Math.random() * 400);
  }, 4500);
}

export const reportsApi = {
  list: () => ok(db.reports),
  async generate(input: Pick<Report, 'name' | 'type' | 'format'>) {
    await delay(400);
    const r: Report = { ...input, id: uid('rep'), status: 'QUEUED', rows: 0, createdBy: 'You', createdAt: new Date().toISOString() };
    db.reports.unshift(r);
    runReport(r);
    return clone(r);
  },
  /** Re-run a failed or expired report with the same settings (POST /reports/:id/regenerate). */
  async regenerate(id: string) {
    await delay(300);
    const r = db.reports.find((x) => x.id === id);
    if (!r) throw new ApiError('NOT_FOUND', 'Report not found');
    Object.assign(r, { status: 'QUEUED', rows: 0, createdAt: new Date().toISOString() });
    runReport(r);
    return clone(r);
  },
  async remove(id: string) {
    await delay(300);
    db.reports.splice(db.reports.findIndex((r) => r.id === id), 1);
    return { ok: true };
  },
  schedules: () => ok(db.reportSchedules),
  async saveSchedule(s: ReportSchedule) {
    await delay(450);
    const i = db.reportSchedules.findIndex((x) => x.id === s.id);
    if (i >= 0) db.reportSchedules[i] = s;
    else db.reportSchedules.push({ ...s, id: uid('sch') });
    return { ok: true };
  },
  async removeSchedule(id: string) {
    await delay(300);
    db.reportSchedules.splice(db.reportSchedules.findIndex((r) => r.id === id), 1);
    return { ok: true };
  },
};

/* ================= BILLING ================= */
/**
 * Can the workspace use the app? Mirrors the backend SubscriptionGuard.
 * Active and past-due (grace period) plans have access; trials and canceled plans only until their end date.
 */
export function hasAccess(s: Subscription, now = Date.now()) {
  if (s.status === 'ACTIVE' || s.status === 'PAST_DUE') return true;
  if (s.status === 'TRIALING') return !s.trialEndsAt || new Date(s.trialEndsAt).getTime() > now;
  return new Date(s.currentPeriodEnd).getTime() > now;
}

export const billingApi = {
  plans: () => ok(db.plans.filter((p) => p.isActive)),
  subscription: () => ok({ subscription: db.subscription, plan: currentPlan() }),
  payments: () => ok(db.customerPayments),
  /** Retry a failed invoice with the card on file (Stripe: pay invoice). Demo: succeeds unless the card ends in 0002. */
  async retryPayment(id: string) {
    await delay(1100);
    const p = db.customerPayments.find((x) => x.id === id);
    if (!p || p.status !== 'FAILED') throw new ApiError('NOT_RETRYABLE', 'This invoice cannot be retried.');
    if (db.subscription.paymentMethod.endsWith('0002')) throw new ApiError('CARD_DECLINED', 'Your card was declined. Update your payment method and try again.');
    p.status = 'PAID';
    if (db.subscription.status === 'PAST_DUE') {
      db.subscription.status = 'ACTIVE';
      db.persistSubscription({ ...db.subscription });
    }
    return clone(p);
  },
  async changePlan(planId: string, cycle: 'MONTHLY' | 'YEARLY') {
    await delay(900);
    const target = db.plans.find((p) => p.id === planId)!;
    const used = db.products.length;
    if (target.productLimit !== null && used > target.productLimit) {
      throw new ApiError('DOWNGRADE_BLOCKED', `You track ${used} products but ${target.name} allows ${target.productLimit}. Remove ${used - target.productLimit} products first.`);
    }
    const wasInactive = !hasAccess(db.subscription);
    db.subscription.planId = planId;
    db.subscription.cycle = cycle;
    db.subscription.status = 'ACTIVE';
    db.subscription.cancelAtPeriodEnd = false;
    delete db.subscription.trialEndsAt;
    if (wasInactive) {
      const end = new Date();
      if (cycle === 'YEARLY') end.setFullYear(end.getFullYear() + 1);
      else end.setMonth(end.getMonth() + 1);
      db.subscription.currentPeriodEnd = end.toISOString();
    }
    db.persistSubscription({ ...db.subscription });
    return { ok: true };
  },
  async cancel() {
    await delay(700);
    db.subscription.cancelAtPeriodEnd = true;
    db.persistSubscription({ ...db.subscription });
    return { ok: true };
  },
  async resume() {
    await delay(500);
    db.subscription.cancelAtPeriodEnd = false;
    db.persistSubscription({ ...db.subscription });
    return { ok: true };
  },
  /** Demo only: switch the workspace to an expired trial (true) or back to the default active plan (false). */
  demoSetExpired(expired: boolean) {
    if (!expired) return db.persistSubscription(null);
    const past = new Date(Date.now() - 2 * 864e5).toISOString();
    Object.assign(db.subscription, { status: 'TRIALING', trialEndsAt: past, currentPeriodEnd: past, cancelAtPeriodEnd: false });
    db.persistSubscription({ ...db.subscription });
  },
  portal: async () => ok({ url: 'https://billing.stripe.com/p/session/test' }, 500),
};

/* ================= ACCOUNT ================= */
export const accountApi = {
  members: () => ok(db.members),
  async invite(email: string, role: Member['role']) {
    await delay(500);
    if (db.members.some((m) => m.email === email)) throw new ApiError('DUPLICATE', 'This person is already a member or invited.');
    db.members.push({ id: uid('mem'), name: '', email, role, status: 'INVITED', joinedAt: new Date().toISOString() });
    return { ok: true };
  },
  async updateMember(id: string, role: Member['role']) {
    await delay(300);
    db.members.find((m) => m.id === id)!.role = role;
    return { ok: true };
  },
  async removeMember(id: string) {
    await delay(300);
    db.members.splice(db.members.findIndex((m) => m.id === id), 1);
    return { ok: true };
  },
  sessions: () => ok(db.sessions),
  async revokeOtherSessions() {
    await delay(500);
    db.sessions.splice(0, db.sessions.length, ...db.sessions.filter((s) => s.current));
    return { ok: true };
  },
  save: async (_section: string, _data: unknown) => ok({ ok: true }, 550),
  apiKeys: () => ok(db.apiKeys),
  async createApiKey(name: string, scope: ApiKey['scope']) {
    await delay(500);
    if (db.apiKeys.length >= 5) throw new ApiError('KEY_LIMIT', 'You can have up to 5 active API keys. Revoke one first.');
    const random = Array.from({ length: 32 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
    const secret = `pw_live_${random}`;
    const key: ApiKey = { id: uid('key'), name, scope, prefix: secret.slice(0, 12), createdAt: new Date().toISOString(), lastUsedAt: null };
    db.apiKeys.unshift(key);
    // The full secret is returned exactly once; the server stores only a hash.
    return { key: clone(key), secret };
  },
  async revokeApiKey(id: string) {
    await delay(300);
    db.apiKeys.splice(db.apiKeys.findIndex((k) => k.id === id), 1);
    return { ok: true };
  },
  async changePassword(current: string, _next: string) {
    await delay(600);
    if (current === 'wrong') throw new ApiError('INVALID_PASSWORD', 'Current password is incorrect.');
    return { ok: true };
  },
};

/* ================= ANALYTICS ================= */
export const analyticsApi = {
  async overview(days = 30) {
    const rows = db.products.map(productRow);
    const byCategory = [...new Set(db.products.map((p) => p.category))].map((cat) => {
      const r = rows.filter((x) => x.category === cat && x.lowest !== null);
      const gap = r.length ? r.reduce((a, x) => a + ((x.sellingPrice - x.lowest!) / x.lowest!) * 100, 0) / r.length : 0;
      return { category: cat, gap: Math.round(gap * 10) / 10, products: r.length };
    });
    const activity = db.competitors.map((c) => ({
      name: c.name,
      increases: db.competitorProducts.filter((x) => x.competitorId === c.id && (changePct(x.previousPrice, x.currentPrice) ?? 0) > 0).length,
      decreases: db.competitorProducts.filter((x) => x.competitorId === c.id && (changePct(x.previousPrice, x.currentPrice) ?? 0) < 0).length,
    }));
    const volatile = db.products
      .map((p) => {
        const h = db.buildHistory(p.id, days);
        let changes = 0;
        for (let i = 1; i < h.length; i++) Object.keys(h[i]!).forEach((k) => k.startsWith('cmp_') && h[i]![k] !== h[i - 1]![k] && changes++);
        return { id: p.id, name: p.name, category: p.category, changes };
      })
      .sort((a, b) => b.changes - a.changes)
      .slice(0, 8);
    return ok({
      position: [
        { name: 'Cheapest', value: rows.filter((r) => r.position === 'CHEAPEST').length, color: '#16A34A' },
        { name: 'Middle', value: rows.filter((r) => r.position === 'MIDDLE').length, color: '#D97706' },
        { name: 'Most expensive', value: rows.filter((r) => r.position === 'MOST_EXPENSIVE').length, color: '#E11D48' },
        { name: 'No data', value: rows.filter((r) => r.position === 'NO_DATA').length, color: '#94A3B8' },
      ],
      byCategory,
      activity,
      volatile,
    }, 450);
  },
};

/* ================= ADMIN ================= */
export const adminApi = {
  overview: () =>
    ok({
      mrr: db.organizations.reduce((a, o) => a + o.mrr, 0) * 18,
      activeSubs: db.plans.reduce((a, p) => a + p.subscribers, 0),
      trialing: 37,
      customers: 1204,
      monitoredUrls: 41230,
      successRate: 97.6,
      failedJobs24h: 182,
      churn: 2.4,
      revenue: db.revenueSeries,
      queues: [
        { name: 'price-check', waiting: 1204, active: 42, failed: 96, status: 'healthy' },
        { name: 'alert-evaluate', waiting: 8, active: 3, failed: 0, status: 'healthy' },
        { name: 'notifications', waiting: 3, active: 2, failed: 12, status: 'degraded' },
        { name: 'reports', waiting: 0, active: 1, failed: 1, status: 'healthy' },
        { name: 'maintenance', waiting: 0, active: 0, failed: 0, status: 'healthy' },
      ],
      recentSignups: db.organizations.slice(-6).reverse(),
      failingDomains: [
        { domain: 'urbanstore.com', failures: 412, error: 'PRICE_NOT_FOUND' },
        { domain: 'electroworld.net', failures: 288, error: 'BLOCKED_403' },
        { domain: 'megabuy.pk', failures: 141, error: 'TIMEOUT' },
        { domain: 'shopzone.co', failures: 96, error: 'TIMEOUT' },
        { domain: 'fashionhub.com', failures: 54, error: 'PARSE_ERROR' },
      ],
      openTickets: db.tickets.filter((t) => t.status === 'OPEN').length,
    }),
  users: () => ok(db.adminUsers),
  user: async (id: string) => {
    const u = db.adminUsers.find((x) => x.id === id);
    if (!u) throw new ApiError('NOT_FOUND', 'User not found');
    return ok({ user: u, logs: db.activityLogs.filter((l) => l.actor === u.name).slice(0, 10), sessions: db.sessions });
  },
  async setUserStatus(id: string, status: 'ACTIVE' | 'SUSPENDED') {
    await delay(400);
    db.adminUsers.find((u) => u.id === id)!.status = status;
    return { ok: true };
  },
  async createStaff(input: { name: string; email: string; role: 'SUPPORT_ADMIN' | 'SUPER_ADMIN' }) {
    await delay(500);
    db.adminUsers.unshift({ id: uid('usr'), ...input, organization: '—', status: 'PENDING', verified: false, lastLogin: '', createdAt: new Date().toISOString() });
    return { ok: true };
  },
  simpleAction: async (_action: string, _id?: string) => ok({ ok: true }, 500),
  /**
   * GDPR erasure (DELETE /admin/users/:id). Personal data is removed; invoices keep an anonymised reference
   * because tax law requires them. Super Admins cannot be deleted from the UI.
   */
  async deleteUser(id: string) {
    await delay(800);
    const i = db.adminUsers.findIndex((u) => u.id === id);
    if (i < 0) throw new ApiError('NOT_FOUND', 'User not found');
    if (db.adminUsers[i]!.role === 'SUPER_ADMIN') throw new ApiError('FORBIDDEN', 'Super Admin accounts cannot be deleted.');
    db.adminUsers.splice(i, 1);
    return { ok: true };
  },
  organizations: () => ok(db.organizations),
  organization: async (id: string) => {
    const o = db.organizations.find((x) => x.id === id);
    if (!o) throw new ApiError('NOT_FOUND', 'Organization not found');
    return ok({
      org: o,
      members: db.adminUsers.filter((u) => u.organization === o.name),
      payments: db.adminPayments.filter((p) => p.organization === o.name),
      subscription: db.adminSubscriptions.find((s) => s.organization === o.name),
      logs: db.activityLogs.filter((l) => l.organization === o.name).slice(0, 10),
      products: db.products.slice(0, 8).map(productRow),
    });
  },
  async updateOrganization(id: string, input: Partial<Organization>) {
    await delay(400);
    Object.assign(db.organizations.find((o) => o.id === id)!, input);
    return { ok: true };
  },
  subscriptions: () => ok(db.adminSubscriptions),
  /** Coupons defined in Stripe (GET /admin/coupons). */
  coupons: () => ok(db.coupons),
  async applyCoupon(id: string, code: string) {
    await delay(600);
    const s = db.adminSubscriptions.find((x) => x.id === id);
    const c = db.coupons.find((x) => x.code === code.trim().toUpperCase());
    if (!s) throw new ApiError('NOT_FOUND', 'Subscription not found');
    if (!c) throw new ApiError('INVALID_COUPON', `No active coupon “${code}” in Stripe.`);
    if (s.coupon) throw new ApiError('COUPON_EXISTS', `${s.coupon} is already applied. Remove it first.`);
    s.coupon = c.code;
    s.mrr = Math.round(s.mrr * (1 - c.percentOff / 100) * 100) / 100;
    return clone(s);
  },
  async cancelSubscription(id: string, when: 'now' | 'period_end') {
    await delay(600);
    const s = db.adminSubscriptions.find((x) => x.id === id)!;
    if (when === 'now') Object.assign(s, { status: 'CANCELED', cancelAtPeriodEnd: false, mrr: 0, periodEnd: new Date().toISOString() });
    else s.cancelAtPeriodEnd = true;
    return { ok: true };
  },
  async updateSubscription(id: string, input: Partial<(typeof db.adminSubscriptions)[number]>) {
    await delay(500);
    Object.assign(db.adminSubscriptions.find((s) => s.id === id)!, input);
    return { ok: true };
  },
  plans: () => ok(db.plans),
  /** Display order on the pricing page (PATCH /admin/plans/order). */
  async reorderPlans(ids: string[]) {
    await delay(300);
    const byId = new Map(db.plans.map((p) => [p.id, p]));
    db.plans.splice(0, db.plans.length, ...ids.map((id) => byId.get(id)!).filter(Boolean));
    return { ok: true };
  },
  /** Archive instead of delete: existing subscribers keep the plan, nobody new can buy it. */
  async setPlanArchived(id: string, archived: boolean) {
    await delay(400);
    db.plans.find((p) => p.id === id)!.isActive = !archived;
    return { ok: true };
  },
  async savePlan(plan: Plan) {
    await delay(500);
    const i = db.plans.findIndex((p) => p.id === plan.id);
    if (i >= 0) db.plans[i] = plan;
    else db.plans.push({ ...plan, id: uid('plan'), subscribers: 0 });
    return { ok: true };
  },
  payments: () => ok(db.adminPayments),
  async refund(id: string) {
    await delay(700);
    db.adminPayments.find((p) => p.id === id)!.status = 'REFUNDED';
    return { ok: true };
  },
  monitoring: () =>
    ok({
      series: db.monitoringSeries,
      domains: db.supportedSites.map((s) => ({ domain: s.domain, urls: s.urls, checks: s.urls * 4, success: s.successRate, avgMs: Math.round(800 + (100 - s.successRate) * 60 + (s.requiresJs ? 2200 : 0)), mainError: s.successRate > 95 ? '—' : 'PRICE_NOT_FOUND' }))
        .concat([{ domain: 'electroworld.net', urls: 930, checks: 3720, success: 81.2, avgMs: 3100, mainError: 'BLOCKED_403' }, { domain: 'megabuy.pk', urls: 410, checks: 1640, success: 88.4, avgMs: 2400, mainError: 'TIMEOUT' }]),
      methods: [
        { name: 'JSON-LD', value: 48, color: '#4F46E5' },
        { name: 'Site rule', value: 27, color: '#0D9488' },
        { name: 'Meta tags', value: 14, color: '#EA580C' },
        { name: 'Browser', value: 11, color: '#7C3AED' },
      ],
    }),
  jobs: () => ok(db.jobs),
  async jobAction(ids: string[], action: 'retry' | 'remove') {
    await delay(500);
    ids.forEach((id) => {
      const i = db.jobs.findIndex((j) => j.id === id);
      if (i < 0) return;
      if (action === 'remove') db.jobs.splice(i, 1);
      else Object.assign(db.jobs[i]!, { status: 'waiting', attempts: 0, error: undefined });
    });
    return { ok: true };
  },
  failedUrls: () => ok(db.failedUrls),
  async failedUrlAction(ids: string[], action: 'retry' | 'unsupported') {
    await delay(500);
    db.failedUrls.filter((f) => ids.includes(f.id)).forEach((f) => (f.status = action === 'retry' ? 'RETRYING' : 'UNSUPPORTED'));
    return { ok: true };
  },
  sites: () => ok(db.supportedSites),
  async saveSite(site: SupportedSite, savedBy = 'Super Admin') {
    await delay(500);
    const i = db.supportedSites.findIndex((s) => s.id === site.id);
    if (i >= 0) {
      // Keep the rule being replaced so it can be rolled back.
      const prev = db.supportedSites[i]!;
      const pick = (s: SupportedSite): SiteRuleFields => ({ strategy: s.strategy, priceSelector: s.priceSelector, currencySelector: s.currencySelector, availabilitySelector: s.availabilitySelector, requiresJs: s.requiresJs, rpm: s.rpm });
      if (JSON.stringify(pick(prev)) !== JSON.stringify(pick(site))) {
        const list = (db.siteRuleVersions[site.id] ??= []);
        list.unshift({ version: (list[0]?.version ?? 0) + 1, savedAt: new Date().toISOString(), savedBy, rule: pick(prev) });
      }
      db.supportedSites[i] = site;
    } else db.supportedSites.push({ ...site, id: uid('site') });
    return { ok: true };
  },
  siteVersions: (id: string) => ok(db.siteRuleVersions[id] ?? []),
  async testRule(url: string) {
    await delay(1400);
    if (!isValidUrl(url)) throw new ApiError('INVALID_URL', 'Enter a valid URL to test.');
    return { price: 94.99, currency: 'USD', availability: 'IN_STOCK', method: 'RULE', ms: 1240 };
  },
  logs: () => ok(db.activityLogs),
  tickets: () => ok(db.tickets),
  ticket: async (id: string) => {
    const t = db.tickets.find((x) => x.id === id);
    if (!t) throw new ApiError('NOT_FOUND', 'Ticket not found');
    return ok(t);
  },
  async reply(id: string, body: string, internal: boolean) {
    await delay(500);
    const t = db.tickets.find((x) => x.id === id)!;
    t.messages.push({ id: uid('m'), author: 'Super Admin', fromStaff: true, internal, body, at: new Date().toISOString() });
    t.updatedAt = new Date().toISOString();
    if (!internal && t.status === 'OPEN') t.status = 'IN_PROGRESS';
    return clone(t);
  },
  async updateTicket(id: string, input: Partial<Ticket>) {
    await delay(300);
    Object.assign(db.tickets.find((x) => x.id === id)!, input, { updatedAt: new Date().toISOString() });
    return { ok: true };
  },
  settings: () => ok(db.platformSettings),
  async saveSettings(s: PlatformSettings) {
    await delay(600);
    Object.assign(db.platformSettings, s);
    db.persistPlatform(db.platformSettings);
    return { ok: true };
  },
};
