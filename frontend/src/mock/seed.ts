/**
 * Mock data used until the NestJS API is connected.
 * Everything is deterministic (seeded RNG) so screens look the same on every reload.
 */
import type {
  ActivityLog, AdminSubscription, AdminUser, Alert, AlertSetting, AlertType, Competitor, CompetitorProduct, ErrorCode,
  FailedUrl, Job, JobStatus, Member, Organization, Payment, Plan, PlatformSettings, Product, Report, ReportSchedule,
  Session, Subscription, SupportedSite, Ticket, ApiKey, ShopifyProduct, AlertOverride, Coupon, SiteRuleVersion,
} from '@/types';

let seed = 42;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};
const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)]!;
const between = (a: number, b: number) => a + rnd() * (b - a);
const round2 = (n: number) => Math.round(n * 100) / 100;
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const ahead = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

export function hashCode(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/* ---------------- plans ---------------- */
export const plans: Plan[] = [
  {
    id: 'plan_starter', name: 'Starter', slug: 'starter', description: 'For small stores getting started with price tracking.',
    priceMonthly: 29, priceYearly: 290, productLimit: 25, urlLimit: 75, checkIntervalHours: 24, historyDays: 90, trialDays: 14,
    features: ['Up to 25 products', '75 competitor URLs', 'Daily price checks', '90 days price history', 'Email alerts', 'CSV exports'],
    isActive: true, isPublic: true, subscribers: 142,
  },
  {
    id: 'plan_growth', name: 'Growth', slug: 'growth', description: 'For growing brands tracking several competitors.',
    priceMonthly: 79, priceYearly: 790, productLimit: 100, urlLimit: 400, checkIntervalHours: 12, historyDays: 365, trialDays: 14, popular: true,
    features: ['Up to 100 products', '400 competitor URLs', 'Checks every 12 hours', '1 year price history', 'Email + in-app alerts', 'CSV & Excel exports', 'Weekly email reports'],
    isActive: true, isPublic: true, subscribers: 118,
  },
  {
    id: 'plan_business', name: 'Business', slug: 'business', description: 'For retailers with large catalogs and teams.',
    priceMonthly: 199, priceYearly: 1990, productLimit: 500, urlLimit: 2500, checkIntervalHours: 6, historyDays: 730, trialDays: 14,
    features: ['Up to 500 products', '2,500 competitor URLs', 'Checks every 6 hours', '2 years price history', 'Priority alerts', 'Scheduled reports', 'Advanced analytics', 'Team members'],
    isActive: true, isPublic: true, subscribers: 49,
  },
  {
    id: 'plan_enterprise', name: 'Enterprise', slug: 'enterprise', description: 'Custom limits, hourly checks and dedicated support.',
    priceMonthly: null, priceYearly: null, productLimit: null, urlLimit: null, checkIntervalHours: 1, historyDays: null, trialDays: 0,
    features: ['Custom product limits', 'Unlimited competitor URLs', 'Checks down to hourly', 'Unlimited history', 'API access', 'Custom site rules', 'Dedicated success manager', 'SLA'],
    isActive: true, isPublic: true, subscribers: 3,
  },
];

/* ---------------- competitors ---------------- */
const compSeed: [string, string, boolean][] = [
  ['TechMart', 'techmart.com', true],
  ['GadgetHub', 'gadgethub.io', true],
  ['ShopZone', 'shopzone.co', true],
  ['ElectroWorld', 'electroworld.net', false],
  ['PrimeDeals', 'primedeals.store', true],
  ['UrbanStore', 'urbanstore.com', false],
];
export const competitors: Competitor[] = compSeed.map(([name, domain, supported], i) => ({
  id: `cmp_${i + 1}`,
  name,
  domain,
  websiteUrl: `https://www.${domain}`,
  supported,
  status: 'ACTIVE',
  notes: i === 0 ? 'Main competitor in electronics. Runs weekend promotions.' : undefined,
  createdAt: ago(60 * 24 * (120 - i * 9)),
}));

/* ---------------- products ---------------- */
const productSeed: [string, string, number][] = [
  ['Wireless Earbuds Pro X', 'Audio', 100], ['Noise Cancelling Headphones 700', 'Audio', 249], ['Bluetooth Speaker Mini', 'Audio', 45],
  ['Studio Monitor Headphones', 'Audio', 129], ['Soundbar 2.1 Cinema', 'Audio', 199], ['Smart Watch Series 5', 'Wearables', 299],
  ['Fitness Band Lite', 'Wearables', 49], ['GPS Running Watch', 'Wearables', 219], ['Smart Ring Gen 2', 'Wearables', 279],
  ['4K Action Camera', 'Electronics', 189], ['Mirrorless Camera Body Z50', 'Electronics', 849], ['27" 4K Monitor', 'Electronics', 329],
  ['Mechanical Keyboard K8', 'Accessories', 89], ['Wireless Mouse MX', 'Accessories', 69], ['USB-C Hub 8-in-1', 'Accessories', 39],
  ['Laptop Stand Aluminium', 'Accessories', 35], ['65W GaN Charger', 'Accessories', 42], ['Power Bank 20000mAh', 'Accessories', 55],
  ['Robot Vacuum S7', 'Home', 449], ['Air Purifier HEPA 300', 'Home', 179], ['Smart Bulb Starter Kit', 'Home', 59],
  ['Video Doorbell Pro', 'Home', 159], ['Espresso Machine Barista', 'Home', 399], ['Electric Kettle Glass', 'Home', 34],
  ['Running Shoes Air Flow', 'Fashion', 120], ['Leather Backpack Classic', 'Fashion', 145], ['Denim Jacket Vintage', 'Fashion', 89],
  ['Sunglasses Polarized', 'Fashion', 75], ['Gaming Headset RGB', 'Gaming', 79], ['Gaming Controller Elite', 'Gaming', 159],
  ['Portable SSD 1TB', 'Electronics', 109], ['Tablet 11" 128GB', 'Electronics', 449], ['E-Reader Paperwhite', 'Electronics', 139],
  ['Webcam 1080p Pro', 'Accessories', 79], ['Smart Thermostat', 'Home', 199], ['Yoga Mat Premium', 'Fashion', 49],
];
export const products: Product[] = productSeed.map(([name, category, price], i) => ({
  id: `prd_${(i + 1).toString().padStart(3, '0')}`,
  name,
  category,
  sku: `${category.slice(0, 3).toUpperCase()}-${(1000 + i * 7).toString()}`,
  description: `${name} — official listing in our store.`,
  sellingPrice: price,
  currency: 'USD',
  productUrl: `https://www.mystore.com/p/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  targetPrice: i % 3 === 0 ? round2(price * 0.95) : undefined,
  status: i === 7 || i === 22 ? 'PAUSED' : 'ACTIVE',
  createdAt: ago(60 * 24 * (90 - i)),
}));

/* ---------------- competitor products ---------------- */
const errors = ['PRICE_NOT_FOUND', 'TIMEOUT', 'BLOCKED_403'];
export const competitorProducts: CompetitorProduct[] = [];
products.forEach((p, i) => {
  const count = 2 + (i % 3);
  const used = new Set<number>();
  for (let k = 0; k < count; k++) {
    let ci = (i + k * 2) % competitors.length;
    while (used.has(ci)) ci = (ci + 1) % competitors.length;
    used.add(ci);
    const c = competitors[ci]!;
    const failing = (i * 3 + k) % 17 === 0;
    const pending = (i + k) % 23 === 0;
    const price = round2(p.sellingPrice * between(0.88, 1.12));
    const prev = rnd() > 0.55 ? round2(price * between(0.94, 1.06)) : price;
    competitorProducts.push({
      id: `cp_${p.id}_${c.id}`,
      productId: p.id,
      competitorId: c.id,
      url: `https://www.${c.domain}/product/${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      currentPrice: pending ? null : price,
      previousPrice: pending ? null : prev,
      currency: 'USD',
      availability: pending ? 'UNKNOWN' : rnd() > 0.9 ? 'OUT_OF_STOCK' : 'IN_STOCK',
      monitoringStatus: failing ? 'FAILING' : pending ? 'PENDING' : c.supported ? 'ACTIVE' : rnd() > 0.85 ? 'UNSUPPORTED' : 'ACTIVE',
      lastCheckedAt: pending ? null : ago(Math.floor(between(5, 600))),
      lastError: failing ? pick(errors) : undefined,
      consecutiveFailures: failing ? 5 + Math.floor(rnd() * 4) : 0,
      extractionMethod: pending ? '—' : c.supported ? (rnd() > 0.5 ? 'JSON_LD' : 'RULE') : pick(['META', 'BROWSER']),
    });
  }
});

/** Deterministic history for a product: own price + every competitor URL. */
export function buildHistory(productId: string, days: number) {
  const p = products.find((x) => x.id === productId);
  if (!p) return [];
  const cps = competitorProducts.filter((c) => c.productId === productId);
  let s = hashCode(productId) || 1;
  const r = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const points = Math.max(days, 2);
  const rows: Record<string, number | string>[] = [];
  const walkers = cps.map((cp) => {
    const end = cp.currentPrice ?? p.sellingPrice;
    const vals: number[] = new Array(points);
    vals[points - 1] = end;
    for (let i = points - 2; i >= 0; i--) {
      const change = r() > 0.82 ? (r() - 0.5) * 0.08 : 0;
      vals[i] = round2(vals[i + 1]! * (1 - change));
    }
    return { cp, vals };
  });
  const own: number[] = new Array(points);
  own[points - 1] = p.sellingPrice;
  for (let i = points - 2; i >= 0; i--) own[i] = r() > 0.93 ? round2(own[i + 1]! * (1 + (r() - 0.4) * 0.06)) : own[i + 1]!;
  for (let i = 0; i < points; i++) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (points - 1 - i));
    const row: Record<string, number | string> = { date: d.toISOString(), own: own[i]! };
    walkers.forEach(({ cp, vals }) => {
      if (cp.monitoringStatus !== 'PENDING') row[cp.competitorId] = vals[i]!;
    });
    rows.push(row);
  }
  return rows;
}

/* ---------------- alerts ---------------- */
const alertTypes: AlertType[] = ['PRICE_DECREASE', 'PRICE_INCREASE', 'PRICE_DECREASE', 'OUT_OF_STOCK', 'BELOW_TARGET', 'PRICE_INCREASE', 'MONITORING_FAILURE', 'BACK_IN_STOCK'];
export const alerts: Alert[] = Array.from({ length: 42 }, (_, i) => {
  const cp = competitorProducts[(i * 7) % competitorProducts.length]!;
  const p = products.find((x) => x.id === cp.productId)!;
  const c = competitors.find((x) => x.id === cp.competitorId)!;
  const type = alertTypes[i % alertTypes.length]!;
  const oldV = round2(p.sellingPrice * between(0.9, 1.1));
  const dir = type === 'PRICE_INCREASE' ? 1 : -1;
  const newV = round2(oldV * (1 + dir * between(0.02, 0.12)));
  const cpct = ((newV - oldV) / oldV) * 100;
  const messages: Record<AlertType, string> = {
    PRICE_INCREASE: `${c.name} raised the price of ${p.name}`,
    PRICE_DECREASE: `${c.name} lowered the price of ${p.name}`,
    OUT_OF_STOCK: `${p.name} is out of stock at ${c.name}`,
    BACK_IN_STOCK: `${p.name} is back in stock at ${c.name}`,
    BELOW_TARGET: `${c.name} price for ${p.name} dropped below your target`,
    MONITORING_FAILURE: `We could not check ${p.name} on ${c.name} (5 failed attempts)`,
  };
  const priced = type === 'PRICE_INCREASE' || type === 'PRICE_DECREASE' || type === 'BELOW_TARGET';
  return {
    id: `alr_${i + 1}`,
    type,
    productId: p.id,
    competitorId: c.id,
    oldValue: priced ? oldV : undefined,
    newValue: priced ? newV : undefined,
    changePercent: priced ? cpct : undefined,
    message: messages[type],
    isRead: i > 6,
    createdAt: ago(i * 95 + 12),
  };
});

export const alertSettings: AlertSetting[] = [
  { type: 'PRICE_INCREASE', inApp: true, email: true },
  { type: 'PRICE_DECREASE', inApp: true, email: true },
  { type: 'OUT_OF_STOCK', inApp: true, email: false },
  { type: 'BACK_IN_STOCK', inApp: true, email: false },
  { type: 'BELOW_TARGET', inApp: true, email: true },
  { type: 'MONITORING_FAILURE', inApp: true, email: true },
];

export const alertOverrides: AlertOverride[] = [];

export const coupons: Coupon[] = [
  { code: 'LAUNCH20', percentOff: 20, duration: 'repeating', months: 3 },
  { code: 'WINBACK30', percentOff: 30, duration: 'repeating', months: 2 },
  { code: 'NONPROFIT50', percentOff: 50, duration: 'forever' },
  { code: 'SORRY100', percentOff: 100, duration: 'once' },
];

/* ---------------- reports ---------------- */
export const reports: Report[] = [
  { id: 'rep_1', name: 'Price comparison — all products', type: 'COMPARISON', format: 'XLSX', status: 'READY', rows: 36, createdBy: 'Ali Khan', createdAt: ago(60 * 3) },
  { id: 'rep_2', name: 'TechMart competitor report', type: 'COMPETITOR', format: 'CSV', status: 'READY', rows: 22, createdBy: 'Ali Khan', createdAt: ago(60 * 26) },
  { id: 'rep_3', name: 'Price history — Audio (90 days)', type: 'HISTORY', format: 'XLSX', status: 'READY', rows: 1240, createdBy: 'Sara Ahmed', createdAt: ago(60 * 50) },
  { id: 'rep_4', name: 'Weekly increase / decrease summary', type: 'CHANGES', format: 'CSV', status: 'READY', rows: 58, createdBy: 'Scheduled', createdAt: ago(60 * 24 * 6) },
  { id: 'rep_5', name: 'Price history — Home', type: 'HISTORY', format: 'CSV', status: 'FAILED', rows: 0, createdBy: 'Sara Ahmed', createdAt: ago(60 * 24 * 8) },
  { id: 'rep_6', name: 'Competitor pricing — Q3 review', type: 'COMPARISON', format: 'XLSX', status: 'READY', rows: 312, createdBy: 'Ali Khan', createdAt: ago(60 * 24 * 28) },
  { id: 'rep_7', name: 'Price changes — September', type: 'CHANGES', format: 'CSV', status: 'READY', rows: 141, createdBy: 'Scheduled', createdAt: ago(60 * 24 * 41) },
];

export const reportSchedules: ReportSchedule[] = [
  { id: 'sch_1', name: 'Weekly change summary', type: 'CHANGES', frequency: 'WEEKLY', day: 'Monday', time: '08:00', recipients: ['ali@mystore.com', 'sara@mystore.com'], format: 'XLSX', active: true, nextRunAt: ahead(60 * 24 * 3) },
  { id: 'sch_2', name: 'Monthly comparison', type: 'COMPARISON', frequency: 'MONTHLY', day: '1', time: '09:00', recipients: ['ali@mystore.com'], format: 'CSV', active: false, nextRunAt: ahead(60 * 24 * 18) },
];

/* ---------------- billing ---------------- */
const SUB_KEY = 'pw_demo_subscription';
const defaultSubscription: Subscription = {
  planId: 'plan_business',
  status: 'ACTIVE',
  cycle: 'MONTHLY',
  currentPeriodEnd: ahead(60 * 24 * 17),
  cancelAtPeriodEnd: false,
  paymentMethod: 'Visa ending 4242',
};
function storedSubscription(): Partial<Subscription> {
  try {
    return JSON.parse(localStorage.getItem(SUB_KEY) ?? '{}') as Partial<Subscription>;
  } catch {
    return {};
  }
}
export const subscription: Subscription = { ...defaultSubscription, ...storedSubscription() };

/** Demo only: keep subscription changes across reloads. `null` restores the default active plan. */
export function persistSubscription(s: Subscription | null) {
  try {
    if (s) localStorage.setItem(SUB_KEY, JSON.stringify(s));
    else {
      localStorage.removeItem(SUB_KEY);
      Object.assign(subscription, defaultSubscription);
      delete subscription.trialEndsAt;
    }
  } catch {
    /* storage unavailable */
  }
}

export const customerPayments: Payment[] = Array.from({ length: 8 }, (_, i) => ({
  id: `pay_c${i}`,
  invoiceNumber: `INV-2026-${(1180 - i * 13).toString()}`,
  organization: 'My Store Inc.',
  plan: i < 5 ? 'Business' : 'Growth',
  amount: i < 5 ? 199 : 79,
  currency: 'USD',
  status: i === 2 ? 'FAILED' : 'PAID',
  method: 'Visa •••• 4242',
  date: ago(60 * 24 * 30 * i + 60 * 24 * 13),
}));

/* ---------------- workspace ---------------- */
export const members: Member[] = [
  { id: 'mem_1', name: 'Ali Khan', email: 'ali@mystore.com', role: 'OWNER', status: 'ACTIVE', joinedAt: ago(60 * 24 * 120) },
  { id: 'mem_2', name: 'Sara Ahmed', email: 'sara@mystore.com', role: 'MANAGER', status: 'ACTIVE', joinedAt: ago(60 * 24 * 80) },
  { id: 'mem_3', name: 'Usman Tariq', email: 'usman@mystore.com', role: 'VIEWER', status: 'ACTIVE', joinedAt: ago(60 * 24 * 21) },
  { id: 'mem_4', name: '', email: 'hira@mystore.com', role: 'VIEWER', status: 'INVITED', joinedAt: ago(60 * 24 * 2) },
];

export const sessions: Session[] = [
  { id: 'ses_1', device: 'Chrome on Windows', location: 'Lahore, PK', ip: '39.45.12.8', lastActive: ago(1), current: true },
  { id: 'ses_2', device: 'Safari on iPhone', location: 'Lahore, PK', ip: '39.45.12.91', lastActive: ago(60 * 5), current: false },
  { id: 'ses_3', device: 'Firefox on macOS', location: 'Dubai, AE', ip: '94.200.4.17', lastActive: ago(60 * 24 * 3), current: false },
];

/* ---------------- admin data ---------------- */
const firstNames = ['Ali', 'Sara', 'John', 'Maria', 'Ahmed', 'Emma', 'Liam', 'Fatima', 'Noah', 'Olivia', 'Bilal', 'Ayesha', 'James', 'Zara', 'Lucas', 'Hamza', 'Sophia', 'Omar', 'Mia', 'Daniel'];
const lastNames = ['Khan', 'Smith', 'Ahmed', 'Garcia', 'Brown', 'Malik', 'Wilson', 'Raza', 'Taylor', 'Hussain', 'Lee', 'Martin'];
const companies = ['My Store Inc.', 'Gadget Galaxy', 'Urban Threads', 'HomeNest', 'FitGear Co', 'Pixel Shop', 'Trendy Mart', 'Bright Electronics', 'Sole Society', 'KitchenPro', 'Peak Outdoors', 'Luxe Living', 'TechNova', 'Daily Deals PK', 'Nordic Home', 'Sneaker Base', 'Glow Beauty', 'Smart Choice', 'Wave Audio', 'Zen Garden'];

export const organizations: Organization[] = companies.map((name, i) => {
  const plan = plans[i % 7 === 0 ? 3 : i % 3]!;
  const status = i === 9 ? 'SUSPENDED' : i % 6 === 4 ? 'TRIALING' : 'ACTIVE';
  const limit = plan.productLimit ?? 5000;
  const productsUsed = Math.min(limit, Math.floor(limit * between(0.2, 0.98)));
  const first = firstNames[i % firstNames.length]!;
  const last = lastNames[i % lastNames.length]!;
  return {
    id: `org_${i + 1}`,
    name,
    owner: `${first} ${last}`,
    ownerEmail: `${first.toLowerCase()}@${name.toLowerCase().replace(/[^a-z]/g, '')}.com`,
    plan: plan.name,
    status,
    products: productsUsed,
    productLimit: limit,
    urls: Math.floor(productsUsed * between(2, 4)),
    members: 1 + (i % 4),
    mrr: status === 'TRIALING' ? 0 : plan.priceMonthly ?? 1200,
    createdAt: ago(60 * 24 * (300 - i * 13)),
  };
});

export const adminUsers: AdminUser[] = [
  { id: 'usr_admin', name: 'Super Admin', email: 'admin@smartstackdevelopers.com', role: 'SUPER_ADMIN', organization: '—', status: 'ACTIVE', verified: true, lastLogin: ago(3), createdAt: ago(60 * 24 * 400) },
  { id: 'usr_support', name: 'Nadia Support', email: 'nadia@smartstackdevelopers.com', role: 'SUPPORT_ADMIN', organization: '—', status: 'ACTIVE', verified: true, lastLogin: ago(90), createdAt: ago(60 * 24 * 200) },
  ...Array.from({ length: 46 }, (_, i): AdminUser => {
    const first = firstNames[i % firstNames.length]!;
    const last = lastNames[(i * 5) % lastNames.length]!;
    const org = organizations[i % organizations.length]!;
    return {
      id: `usr_${i + 1}`,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@${org.name.toLowerCase().replace(/[^a-z]/g, '')}.com`,
      role: 'CUSTOMER',
      organization: org.name,
      status: i === 9 || i === 31 ? 'SUSPENDED' : i % 11 === 5 ? 'PENDING' : 'ACTIVE',
      verified: i % 11 !== 5,
      lastLogin: ago(Math.floor(between(10, 60 * 24 * 20))),
      createdAt: ago(60 * 24 * (280 - i * 5)),
    };
  }),
];

export const adminSubscriptions: AdminSubscription[] = organizations.map((o, i) => ({
  id: `sub_${i + 1}`,
  organization: o.name,
  plan: o.plan,
  cycle: i % 4 === 1 ? 'YEARLY' : 'MONTHLY',
  status: o.status === 'TRIALING' ? 'TRIALING' : i === 9 ? 'CANCELED' : i === 13 ? 'PAST_DUE' : 'ACTIVE',
  periodEnd: ahead(60 * 24 * Math.floor(between(1, 30))),
  cancelAtPeriodEnd: i === 17,
  mrr: o.mrr,
}));

export const adminPayments: Payment[] = Array.from({ length: 60 }, (_, i) => {
  const o = organizations[i % organizations.length]!;
  const plan = plans.find((p) => p.name === o.plan)!;
  const status: Payment['status'] = i % 17 === 3 ? 'FAILED' : i % 23 === 7 ? 'REFUNDED' : 'PAID';
  return {
    id: `pay_${i + 1}`,
    invoiceNumber: `INV-2026-${(1400 - i).toString()}`,
    organization: o.name,
    plan: o.plan,
    amount: plan.priceMonthly ?? 1200,
    currency: 'USD',
    status,
    method: pick(['Visa •••• 4242', 'Mastercard •••• 5454', 'Amex •••• 0005']),
    date: ago(i * 60 * 11 + 30),
  };
});

const queues = ['price-check', 'alert-evaluate', 'notifications', 'reports', 'maintenance'];
const jobStatuses: JobStatus[] = ['completed', 'completed', 'completed', 'active', 'waiting', 'failed', 'delayed', 'completed'];
export const jobs: Job[] = Array.from({ length: 80 }, (_, i) => {
  const cp = competitorProducts[(i * 5) % competitorProducts.length]!;
  const c = competitors.find((x) => x.id === cp.competitorId)!;
  const status = jobStatuses[i % jobStatuses.length]!;
  const queue = i % 9 === 0 ? queues[1 + (i % 4)]! : 'price-check';
  return {
    id: `${100000 + i * 37}`,
    queue,
    url: queue === 'price-check' ? cp.url : `${queue} job`,
    domain: queue === 'price-check' ? c.domain : '—',
    organization: organizations[i % organizations.length]!.name,
    attempts: status === 'failed' ? 3 : status === 'delayed' ? 2 : 1,
    maxAttempts: 3,
    status,
    durationMs: status === 'completed' || status === 'failed' ? Math.floor(between(600, 5200)) : null,
    createdAt: ago(i * 3 + 1),
    error: status === 'failed' ? pick(['PRICE_NOT_FOUND: no price in JSON-LD, meta or rule selectors', 'TIMEOUT: navigation exceeded 20000ms', 'BLOCKED_403: access denied by server']) : status === 'delayed' ? 'Retrying after TIMEOUT (backoff 2m)' : undefined,
    method: status === 'completed' ? pick(['JSON_LD', 'RULE', 'META', 'BROWSER']) : undefined,
  };
});

const errCodes: ErrorCode[] = ['TIMEOUT', 'BLOCKED_403', 'NOT_FOUND_404', 'PRICE_NOT_FOUND', 'PARSE_ERROR', 'INVALID_PRICE', 'ROBOTS_DISALLOWED'];
const failingDomains = ['electroworld.net', 'urbanstore.com', 'megabuy.pk', 'shopzone.co', 'fashionhub.com', 'bigbasket.store'];
export const failedUrls: FailedUrl[] = Array.from({ length: 28 }, (_, i) => {
  const d = failingDomains[i % failingDomains.length]!;
  return {
    id: `fu_${i + 1}`,
    url: `https://www.${d}/item/${(48211 + i * 97).toString()}`,
    domain: d,
    organization: organizations[(i * 3) % organizations.length]!.name,
    failures: 5 + (i % 9),
    errorCode: errCodes[i % errCodes.length]!,
    lastAttempt: ago(i * 41 + 5),
    status: i % 7 === 3 ? 'UNSUPPORTED' : i % 5 === 1 ? 'RETRYING' : 'FAILING',
  };
});

export const supportedSites: SupportedSite[] = [
  { id: 'site_1', domain: 'techmart.com', name: 'TechMart', strategy: 'AUTO', priceSelector: 'script[type="application/ld+json"] → offers.price', currencySelector: 'offers.priceCurrency', availabilitySelector: 'offers.availability', requiresJs: false, rpm: 20, successRate: 99.1, urls: 4210, status: 'ACTIVE' },
  { id: 'site_2', domain: 'gadgethub.io', name: 'GadgetHub', strategy: 'RULE', priceSelector: '.product-price .amount', currencySelector: 'meta[itemprop=priceCurrency]', availabilitySelector: '.stock-status', requiresJs: false, rpm: 10, successRate: 97.4, urls: 2804, status: 'ACTIVE' },
  { id: 'site_3', domain: 'shopzone.co', name: 'ShopZone', strategy: 'BROWSER', priceSelector: '[data-testid="price"]', currencySelector: '[data-testid="currency"]', availabilitySelector: '[data-testid="availability"]', requiresJs: true, rpm: 6, successRate: 91.8, urls: 1902, status: 'ACTIVE' },
  { id: 'site_4', domain: 'primedeals.store', name: 'PrimeDeals', strategy: 'AUTO', priceSelector: 'meta[property="product:price:amount"]', currencySelector: 'meta[property="product:price:currency"]', availabilitySelector: 'link[itemprop=availability]', requiresJs: false, rpm: 15, successRate: 98.6, urls: 1450, status: 'ACTIVE' },
  { id: 'site_5', domain: 'urbanstore.com', name: 'UrbanStore', strategy: 'RULE', priceSelector: 'span.price-now', currencySelector: '', availabilitySelector: '.add-to-cart[disabled]', requiresJs: false, rpm: 8, successRate: 72.3, urls: 640, status: 'DISABLED' },
];

/** Previous versions of each site rule, newest first (kept for rollback). */
export const siteRuleVersions: Record<string, SiteRuleVersion[]> = {
  site_2: [
    { version: 2, savedAt: ago(60 * 24 * 12), savedBy: 'Super Admin', rule: { strategy: 'RULE', priceSelector: '.price .amount', currencySelector: 'meta[itemprop=priceCurrency]', availabilitySelector: '.stock-status', requiresJs: false, rpm: 10 } },
    { version: 1, savedAt: ago(60 * 24 * 60), savedBy: 'Super Admin', rule: { strategy: 'AUTO', priceSelector: '', currencySelector: '', availabilitySelector: '', requiresJs: false, rpm: 20 } },
  ],
  site_5: [
    { version: 1, savedAt: ago(60 * 24 * 30), savedBy: 'Nadia Support', rule: { strategy: 'RULE', priceSelector: 'span.price', currencySelector: '', availabilitySelector: '.in-stock', requiresJs: false, rpm: 8 } },
  ],
};

const actions = ['product.created', 'product.updated', 'competitor_url.added', 'user.login', 'subscription.upgraded', 'report.generated', 'alert_settings.updated', 'member.invited', 'admin.user.suspended', 'admin.plan.updated', 'admin.job.retried', 'system.monitoring.failed'];
export const activityLogs: ActivityLog[] = Array.from({ length: 70 }, (_, i) => {
  const action = actions[i % actions.length]!;
  const actorType: ActivityLog['actorType'] = action.startsWith('admin') ? 'STAFF' : action.startsWith('system') ? 'SYSTEM' : 'USER';
  const u = adminUsers[(i % 40) + 2]!;
  return {
    id: `log_${i + 1}`,
    actor: actorType === 'STAFF' ? 'Super Admin' : actorType === 'SYSTEM' ? 'system' : u.name,
    actorType,
    organization: actorType === 'STAFF' ? organizations[i % 20]!.name : u.organization,
    action,
    entity: action.split('.').slice(-2, -1)[0] ?? 'entity',
    entityId: `${action.split('.')[actorType === 'USER' ? 0 : 1]}_${(1000 + i * 13).toString(36)}`,
    ip: `${39 + (i % 50)}.${(i * 7) % 255}.${(i * 13) % 255}.${(i * 29) % 255}`,
    createdAt: ago(i * 37 + 2),
    metadata: action.includes('updated')
      ? { before: { price: 100, status: 'ACTIVE' }, after: { price: 95, status: 'ACTIVE' } }
      : { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/131', source: actorType.toLowerCase() },
  };
});

const ticketSubjects: [string, Ticket['topic']][] = [
  ['Prices not updating for electroworld.net', 'Support'], ['Question about Enterprise pricing', 'Sales'], ['Invoice needs our VAT number', 'Billing'],
  ['Can I track Amazon listings?', 'Sales'], ['CSV import fails on row 52', 'Bug'], ['Need hourly checks for 2,000 products', 'Enterprise'],
  ['Payment failed but card is valid', 'Billing'], ['How do I add a team member?', 'Support'], ['Wrong currency detected', 'Bug'], ['Partnership inquiry', 'Sales'],
];
export const tickets: Ticket[] = ticketSubjects.map(([subject, topic], i) => {
  const first = firstNames[(i * 3) % firstNames.length]!;
  const org = i % 3 === 1 ? undefined : organizations[i]!.name;
  return {
    id: `TCK-${(2040 + i).toString()}`,
    subject,
    name: `${first} ${lastNames[i % lastNames.length]}`,
    email: `${first.toLowerCase()}@example.com`,
    organization: org,
    topic,
    priority: (['HIGH', 'MEDIUM', 'LOW', 'URGENT'] as const)[i % 4]!,
    status: (['OPEN', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as const)[i % 5]!,
    assignee: i % 2 ? 'Nadia Support' : undefined,
    createdAt: ago(i * 300 + 40),
    updatedAt: ago(i * 200 + 10),
    messages: [
      { id: `m${i}a`, author: `${first} ${lastNames[i % lastNames.length]}`, fromStaff: false, internal: false, body: `Hi team, ${subject.toLowerCase()}. Could you please take a look? Thanks!`, at: ago(i * 300 + 40) },
      ...(i % 2
        ? [{ id: `m${i}b`, author: 'Nadia Support', fromStaff: true, internal: false, body: 'Thanks for reaching out — we are looking into this and will update you shortly.', at: ago(i * 250 + 20) }]
        : []),
      ...(i % 3 === 0 ? [{ id: `m${i}c`, author: 'Super Admin', fromStaff: true, internal: true, body: 'Internal: check site rule for this domain before replying.', at: ago(i * 200 + 10) }] : []),
    ],
  };
});

export const apiKeys: ApiKey[] = [
  { id: 'key_1', name: 'ERP sync', prefix: 'pw_live_7f3a', scope: 'READ', createdAt: ago(60 * 24 * 21), lastUsedAt: ago(42) },
];

export const shopifyCatalog: ShopifyProduct[] = [
  ['Noise-Cancelling Headphones', 'SHP-101', 'Audio', 189],
  ['Portable Power Bank 20000mAh', 'SHP-102', 'Accessories', 39],
  ['Mechanical Keyboard RGB', 'SHP-103', 'Gaming', 119],
  ['Wireless Gaming Mouse', 'SHP-104', 'Gaming', 59],
  ['Smart Home Plug (2-pack)', 'SHP-105', 'Home', 29],
  ['Ceramic Pour-Over Coffee Set', 'SHP-106', 'Home', 45],
  ['Running Jacket Lightweight', 'SHP-107', 'Fashion', 79],
  ['Leather Card Wallet', 'SHP-108', 'Fashion', 35],
  ['Fitness Tracker Band 2', 'SHP-109', 'Wearables', 69],
  ['USB-C Charging Dock', 'SHP-110', 'Accessories', 49],
].map(([title, sku, productType, price], i) => ({
  id: `gid_${1000 + i}`,
  title: title as string,
  sku: sku as string,
  productType: productType as string,
  price: price as number,
  url: `https://mystore.myshopify.com/products/${(title as string).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
}));

// Demo only: keep admin platform settings across reloads so maintenance mode / flags can be tried end-to-end.
const PLATFORM_KEY = 'pw_platform_settings';
function storedPlatform(): Partial<PlatformSettings> {
  try {
    return JSON.parse(localStorage.getItem(PLATFORM_KEY) ?? '{}') as Partial<PlatformSettings>;
  } catch {
    return {};
  }
}
export function persistPlatform(s: PlatformSettings) {
  try {
    localStorage.setItem(PLATFORM_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

const defaultPlatform: PlatformSettings = {
  platformName: 'Smart Stack Developers',
  supportEmail: 'support@smartstackdevelopers.com',
  maintenanceMode: false,
  announcement: '',
  workerConcurrency: 10,
  domainRpm: 10,
  retryCount: 3,
  failureThreshold: 5,
  userAgent: 'SmartStackBot/1.0 (+https://smartstackdevelopers.com/bot)',
  respectRobots: true,
  fromEmail: 'alerts@smartstackdevelopers.com',
  trialDays: 14,
  gracePeriodDays: 7,
  flags: { team: true, analytics: true, apiAccess: false, shopify: false },
};
const saved = storedPlatform();
export const platformSettings: PlatformSettings = { ...defaultPlatform, ...saved, flags: { ...defaultPlatform.flags, ...saved.flags } };

export const revenueSeries = Array.from({ length: 12 }, (_, i) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - (11 - i));
  return {
    month: d.toLocaleDateString('en-US', { month: 'short' }),
    mrr: Math.round(6200 + i * 1080 + Math.sin(i) * 400),
    newSubs: Math.round(18 + i * 2.4 + Math.cos(i) * 5),
    churned: Math.round(3 + (i % 4)),
  };
});

export const monitoringSeries = Array.from({ length: 14 }, (_, i) => {
  const d = new Date();
  d.setDate(d.getDate() - (13 - i));
  const checks = Math.round(36000 + i * 420 + Math.sin(i) * 1500);
  const success = 96 + Math.sin(i / 2) * 1.6;
  return { day: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), checks, success: Math.round(success * 10) / 10, failed: Math.round(checks * (1 - success / 100)) };
});
