import type { Competitor, CompetitorProduct, Product, SupportedSite } from '@prisma/client';
import { changePct, num, round2 } from '../../common/money';

/** API shapes that match the frontend types (src/types.ts + ProductRow/CompetitorRow in api.ts). */

export const productView = (p: Product) => ({
  id: p.id,
  name: p.name,
  sku: p.sku,
  description: p.description,
  imageUrl: p.imageUrl ?? undefined,
  category: p.category,
  sellingPrice: num(p.sellingPrice)!,
  currency: p.currency,
  productUrl: p.productUrl ?? undefined,
  targetPrice: num(p.targetPrice) ?? undefined,
  status: p.status,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});

export const competitorView = (c: Competitor, sites: Pick<SupportedSite, 'domain' | 'status'>[]) => ({
  id: c.id,
  name: c.name,
  websiteUrl: c.websiteUrl,
  domain: c.domain,
  notes: c.notes ?? undefined,
  status: c.status,
  supported: sites.some((s) => s.domain === c.domain && s.status === 'ACTIVE'),
  createdAt: c.createdAt,
});

export const competitorProductView = (cp: CompetitorProduct) => ({
  id: cp.id,
  productId: cp.productId,
  competitorId: cp.competitorId,
  url: cp.url,
  domain: cp.domain,
  currentPrice: num(cp.currentPrice),
  previousPrice: num(cp.previousPrice),
  currency: cp.currency,
  availability: cp.availability,
  monitoringStatus: cp.monitoringStatus,
  lastCheckedAt: cp.lastCheckedAt,
  lastSuccessAt: cp.lastSuccessAt,
  nextCheckAt: cp.nextCheckAt,
  lastError: cp.lastErrorMessage ?? undefined,
  lastErrorCode: cp.lastErrorCode ?? undefined,
  consecutiveFailures: cp.consecutiveFailures,
  extractionMethod: cp.extractionMethod ?? '—',
});

export type Position = 'CHEAPEST' | 'MIDDLE' | 'MOST_EXPENSIVE' | 'NO_DATA';

/** Same derivation as the frontend's productRow(): position among in-stock competitor prices. */
export function productRow(p: Product, cps: CompetitorProduct[]) {
  const priced = cps.filter((c) => c.currentPrice !== null);
  const prices = priced.filter((c) => c.availability !== 'OUT_OF_STOCK').map((c) => num(c.currentPrice)!);
  const own = num(p.sellingPrice)!;
  const lowest = prices.length ? Math.min(...prices) : null;
  const highest = prices.length ? Math.max(...prices) : null;
  const all = [...prices, own].sort((a, b) => a - b);
  const rank = all.indexOf(own) + 1;
  let position: Position = 'NO_DATA';
  if (prices.length) position = rank === 1 ? 'CHEAPEST' : rank === all.length ? 'MOST_EXPENSIVE' : 'MIDDLE';
  const latest = [...priced].sort((a, b) => (b.lastCheckedAt?.getTime() ?? 0) - (a.lastCheckedAt?.getTime() ?? 0));
  const changes = latest.map((c) => changePct(c.previousPrice, c.currentPrice) ?? 0).filter((v) => v !== 0);
  return {
    ...productView(p),
    competitorCount: cps.length,
    lowest,
    highest,
    average: prices.length ? round2(prices.reduce((a, b) => a + b, 0) / prices.length) : null,
    position,
    rank,
    of: all.length,
    lastChange: changes.length ? changes[0]! : null,
    outOfStock: priced.filter((c) => c.availability === 'OUT_OF_STOCK').length,
  };
}

export function competitorRow(c: Competitor, cps: (CompetitorProduct & { product: Product })[], sites: Pick<SupportedSite, 'domain' | 'status'>[]) {
  const gaps: number[] = [];
  let cheaper = 0;
  let pricier = 0;
  for (const cp of cps) {
    const price = num(cp.currentPrice);
    const own = num(cp.product.sellingPrice)!;
    if (price === null || !own) continue;
    const g = ((price - own) / own) * 100;
    gaps.push(g);
    if (g < 0) cheaper++;
    else if (g > 0) pricier++;
  }
  const failing = cps.filter((x) => x.monitoringStatus === 'FAILING').length;
  return {
    ...competitorView(c, sites),
    urls: cps.length,
    cheaperThanMe: cheaper,
    pricierThanMe: pricier,
    avgGap: gaps.length ? round2(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null,
    successRate: cps.length ? Math.round(((cps.length - failing) / cps.length) * 1000) / 10 : 100,
  };
}
