/**
 * Seed: plans, platform settings, supported-site rules and (optionally) a Super Admin and a demo workspace.
 *
 *   SEED_ADMIN_EMAIL=you@company.com SEED_ADMIN_PASSWORD='...' npm run db:seed
 *   SEED_DEMO=true npm run db:seed        # adds a demo customer workspace with products and history
 *
 * Safe to run repeatedly (upserts).
 */
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';

try {
  process.loadEnvFile();
} catch {
  /* no .env */
}

const prisma = new PrismaClient();

const PLANS = [
  {
    slug: 'starter', name: 'Starter', description: 'For small stores watching a few key competitors.', priceMonthly: 29, priceYearly: 290,
    productLimit: 25, competitorUrlLimit: 75, checkIntervalMinutes: 24 * 60, historyRetentionDays: 90, popular: false, sortOrder: 0,
    features: ['25 products', '75 competitor URLs', 'Daily price checks', '90 days of history', 'Email & in-app alerts', 'CSV export'],
  },
  {
    slug: 'growth', name: 'Growth', description: 'For growing brands that need fresher data and reports.', priceMonthly: 79, priceYearly: 790,
    productLimit: 100, competitorUrlLimit: 400, checkIntervalMinutes: 12 * 60, historyRetentionDays: 365, popular: true, sortOrder: 1,
    features: ['100 products', '400 competitor URLs', 'Checks every 12 hours', '1 year of history', 'Scheduled reports (CSV & Excel)', 'Team members'],
  },
  {
    slug: 'business', name: 'Business', description: 'For retailers with large catalogs and many competitors.', priceMonthly: 199, priceYearly: 1990,
    productLimit: 500, competitorUrlLimit: 2500, checkIntervalMinutes: 6 * 60, historyRetentionDays: 730, popular: false, sortOrder: 2,
    features: ['500 products', '2,500 competitor URLs', 'Checks every 6 hours', '2 years of history', 'Analytics', 'API access', 'Priority support'],
  },
  {
    slug: 'enterprise', name: 'Enterprise', description: 'Custom limits, hourly checks and onboarding help.', priceMonthly: null, priceYearly: null,
    productLimit: null, competitorUrlLimit: null, checkIntervalMinutes: 60, historyRetentionDays: null, popular: false, sortOrder: 3,
    features: ['Custom product & URL limits', 'Checks down to every hour', 'Unlimited history', 'Custom site rules', 'Dedicated support'],
  },
];

const SITES = [
  { domain: 'amazon.com', name: 'Amazon', strategy: 'RULE' as const, priceSelector: '#corePrice_feature_div .a-offscreen', currencySelector: '', availabilitySelector: '#availability', requiresJs: false, requestsPerMinute: 6 },
  { domain: 'ebay.com', name: 'eBay', strategy: 'AUTO' as const, priceSelector: '', currencySelector: '', availabilitySelector: '', requiresJs: false, requestsPerMinute: 10 },
  { domain: 'walmart.com', name: 'Walmart', strategy: 'AUTO' as const, priceSelector: '', currencySelector: '', availabilitySelector: '', requiresJs: false, requestsPerMinute: 6 },
  { domain: 'daraz.pk', name: 'Daraz', strategy: 'BROWSER' as const, priceSelector: '.pdp-price', currencySelector: '', availabilitySelector: '', requiresJs: true, requestsPerMinute: 6 },
];

async function main() {
  for (const p of PLANS) await prisma.plan.upsert({ where: { slug: p.slug }, create: { ...p, trialDays: 14 }, update: { ...p } });
  console.log(`✓ ${PLANS.length} plans`);

  for (const s of SITES) await prisma.supportedSite.upsert({ where: { domain: s.domain }, create: s, update: {} });
  console.log(`✓ ${SITES.length} supported sites`);

  await prisma.platformSetting.upsert({ where: { key: 'platform' }, create: { key: 'platform', value: {} }, update: {} });
  await prisma.platformSetting.upsert({
    where: { key: 'coupons' },
    create: { key: 'coupons', value: [{ code: 'LAUNCH20', percentOff: 20, duration: 'repeating', months: 3 }, { code: 'NONPROFIT50', percentOff: 50, duration: 'forever' }] },
    update: {},
  });
  console.log('✓ platform settings');

  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (email) {
    const password = process.env.SEED_ADMIN_PASSWORD || randomBytes(12).toString('base64url');
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) console.log(`• Super Admin ${email} already exists (password unchanged)`);
    else {
      await prisma.user.create({
        data: { email, fullName: process.env.SEED_ADMIN_NAME || 'Super Admin', platformRole: 'SUPER_ADMIN', status: 'ACTIVE', emailVerifiedAt: new Date(), passwordHash: await argon2.hash(password, { type: argon2.argon2id }) },
      });
      console.log(`✓ Super Admin ${email}${process.env.SEED_ADMIN_PASSWORD ? '' : ` — generated password: ${password}`} (2FA setup is required at first login)`);
    }
  }

  if (process.env.SEED_DEMO === 'true') await demo();
}

/** Demo workspace "Demo Store" with a few products, competitors and 60 days of price history. */
async function demo() {
  const email = 'demo@pricemonitor.local';
  const password = process.env.SEED_DEMO_PASSWORD || 'demo-password-123';
  let user = await prisma.user.findUnique({ where: { email } });
  if (user) return console.log('• demo workspace already exists');
  user = await prisma.user.create({ data: { email, fullName: 'Demo Owner', status: 'ACTIVE', emailVerifiedAt: new Date(), passwordHash: await argon2.hash(password, { type: argon2.argon2id }) } });
  const growth = await prisma.plan.findUniqueOrThrow({ where: { slug: 'growth' } });
  const org = await prisma.organization.create({
    data: { name: 'Demo Store', slug: 'demo-store', ownerId: user.id, onboardingStep: 3, members: { create: { userId: user.id, role: 'OWNER', joinedAt: new Date() } } },
  });
  const end = new Date(Date.now() + 30 * 864e5);
  await prisma.subscription.create({ data: { organizationId: org.id, planId: growth.id, status: 'ACTIVE', currentPeriodEnd: end, paymentMethod: 'Test card •••• 4242' } });

  const competitors = await Promise.all(
    [
      ['Gadget Hub', 'https://gadgethub.example'],
      ['Tech Mart', 'https://techmart.example'],
      ['Value Store', 'https://valuestore.example'],
    ].map(([name, url]) => prisma.competitor.create({ data: { organizationId: org.id, name: name!, websiteUrl: url!, domain: new URL(url!).hostname } })),
  );
  const products = [
    ['Wireless Earbuds Pro', 'WEP-100', 'Audio', 89.99],
    ['Smart Watch S2', 'SWS-200', 'Wearables', 149.0],
    ['USB-C Charger 65W', 'UCC-065', 'Accessories', 34.5],
    ['Bluetooth Speaker Mini', 'BSM-010', 'Audio', 45.0],
    ['Laptop Stand Aluminium', 'LSA-300', 'Accessories', 39.99],
  ] as const;
  let seed = 7;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (const [name, sku, category, price] of products) {
    const p = await prisma.product.create({ data: { organizationId: org.id, name, sku, category, sellingPrice: price, createdById: user.id } });
    await prisma.priceHistory.create({ data: { organizationId: org.id, productId: p.id, source: 'OWN', price, currency: 'USD', recordedAt: new Date(Date.now() - 60 * 864e5) } });
    for (const c of competitors) {
      const url = `${c.websiteUrl}/products/${sku.toLowerCase()}`;
      let cur = Math.round(price * (0.88 + rand() * 0.24) * 100) / 100;
      const cp = await prisma.competitorProduct.create({
        data: { organizationId: org.id, productId: p.id, competitorId: c.id, url, urlHash: createHash('sha256').update(url).digest('hex'), domain: c.domain, monitoringStatus: 'PAUSED' },
      });
      let prev: number | null = null;
      for (let d = 60; d >= 0; d -= 1) {
        if (d !== 60 && rand() > 0.12) continue;
        if (prev !== null) cur = Math.round(cur * (0.95 + rand() * 0.1) * 100) / 100;
        await prisma.priceHistory.create({
          data: {
            organizationId: org.id, productId: p.id, competitorProductId: cp.id, source: 'COMPETITOR', price: cur, previousPrice: prev, currency: 'USD', availability: 'IN_STOCK',
            changeAmount: prev !== null ? Math.round((cur - prev) * 100) / 100 : null, changePercent: prev ? Math.round(((cur - prev) / prev) * 10000) / 100 : null,
            recordedAt: new Date(Date.now() - d * 864e5),
          },
        });
        prev = cur;
      }
      await prisma.competitorProduct.update({
        where: { id: cp.id },
        data: { currentPrice: cur, previousPrice: prev, availability: 'IN_STOCK', extractionMethod: 'JSON_LD', lastCheckedAt: new Date(), lastSuccessAt: new Date() },
      });
    }
  }
  console.log(`✓ demo workspace — log in as ${email} / ${password} (competitor URLs are paused because the .example sites are not real)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
