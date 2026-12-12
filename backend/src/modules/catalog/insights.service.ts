import { Injectable } from '@nestjs/common';
import { changePct, num, round2 } from '../../common/money';
import { PrismaService } from '../../prisma/prisma.service';
import { competitorProductView, competitorView, productRow, productView } from './views';

/** Dashboard, comparison matrix and analytics — read-only aggregates for one workspace. */
@Injectable()
export class InsightsService {
  constructor(private readonly prisma: PrismaService) {}

  private products(organizationId: string) {
    return this.prisma.product.findMany({ where: { organizationId, deletedAt: null, status: { not: 'ARCHIVED' } }, include: { competitorProducts: true } });
  }

  async summary(organizationId: string) {
    const [products, competitors, cps] = await Promise.all([
      this.products(organizationId),
      this.prisma.competitor.count({ where: { organizationId } }),
      this.prisma.competitorProduct.findMany({ where: { organizationId } }),
    ]);
    const rows = products.map((p) => productRow(p, p.competitorProducts));
    const since = Date.now() - 864e5;
    const recent = cps.filter((c) => (c.lastCheckedAt?.getTime() ?? 0) > since);
    const lastSuccess = cps.map((c) => c.lastSuccessAt?.getTime() ?? 0).reduce((a, b) => Math.max(a, b), 0);
    return {
      trackedProducts: products.filter((p) => p.status === 'ACTIVE').length,
      competitors,
      urls: cps.length,
      increases: recent.filter((c) => (changePct(c.previousPrice, c.currentPrice) ?? 0) > 0).length,
      decreases: recent.filter((c) => (changePct(c.previousPrice, c.currentPrice) ?? 0) < 0).length,
      outOfStock: cps.filter((c) => c.availability === 'OUT_OF_STOCK').length,
      failing: cps.filter((c) => c.monitoringStatus === 'FAILING').length,
      lastSuccessfulCheck: lastSuccess ? new Date(lastSuccess) : null,
      cheapest: rows.filter((r) => r.position === 'CHEAPEST').length,
      middle: rows.filter((r) => r.position === 'MIDDLE').length,
      expensive: rows.filter((r) => r.position === 'MOST_EXPENSIVE').length,
    };
  }

  /** Daily averages across the catalog: my price, competitor average, lowest competitor. */
  async trends(organizationId: string, days: number) {
    const from = new Date();
    from.setUTCHours(0, 0, 0, 0);
    from.setUTCDate(from.getUTCDate() - (days - 1));
    const [events, products] = await Promise.all([
      this.prisma.priceHistory.findMany({ where: { organizationId, recordedAt: { gte: from } }, orderBy: { recordedAt: 'asc' }, select: { productId: true, competitorProductId: true, price: true, recordedAt: true } }),
      this.products(organizationId),
    ]);
    // Seed every series with its current value at window start (approximation: current values if no earlier event).
    const own = new Map(products.map((p) => [p.id, num(p.sellingPrice)!]));
    const comp = new Map<string, Map<string, number>>();
    for (const p of products) comp.set(p.id, new Map());
    const firstSeen = new Set<string>();
    for (const e of events) firstSeen.add(e.competitorProductId ?? `own:${e.productId}`);
    for (const p of products) {
      for (const c of p.competitorProducts) if (c.currentPrice !== null && !firstSeen.has(c.id)) comp.get(p.id)!.set(c.id, num(c.currentPrice)!);
    }
    const out: { date: string; myAvg: number; compAvg: number; lowestAvg: number }[] = [];
    let i = 0;
    for (let d = 0; d < days; d++) {
      const end = from.getTime() + (d + 1) * 864e5;
      while (i < events.length && events[i]!.recordedAt.getTime() < end) {
        const e = events[i++]!;
        if (!comp.has(e.productId)) continue;
        if (e.competitorProductId) comp.get(e.productId)!.set(e.competitorProductId, num(e.price)!);
        else own.set(e.productId, num(e.price)!);
      }
      let my = 0, avg = 0, low = 0, n = 0;
      for (const [pid, m] of comp) {
        if (!m.size) continue;
        const vals = [...m.values()];
        my += own.get(pid)!;
        avg += vals.reduce((a, b) => a + b, 0) / vals.length;
        low += Math.min(...vals);
        n++;
      }
      if (n) out.push({ date: new Date(end - 864e5).toISOString().slice(0, 10), myAvg: round2(my / n), compAvg: round2(avg / n), lowestAvg: round2(low / n) });
    }
    return out;
  }

  async recentChanges(organizationId: string, limit: number) {
    const rows = await this.prisma.priceHistory.findMany({
      where: { organizationId, source: 'COMPETITOR', previousPrice: { not: null }, changePercent: { not: 0 } },
      orderBy: { recordedAt: 'desc' },
      take: Math.min(limit, 50),
      include: { product: true, competitorProduct: { include: { competitor: true } } },
    });
    const sites = await this.prisma.supportedSite.findMany({ select: { domain: true, status: true } });
    return rows
      .filter((r) => r.competitorProduct)
      .map((r) => ({
        ...competitorProductView(r.competitorProduct!),
        previousPrice: num(r.previousPrice),
        currentPrice: num(r.price),
        lastCheckedAt: r.recordedAt,
        product: productView(r.product),
        competitor: competitorView(r.competitorProduct!.competitor, sites),
        change: num(r.changePercent)!,
      }));
  }

  async matrix(organizationId: string) {
    const [products, competitors, sites] = await Promise.all([
      this.products(organizationId),
      this.prisma.competitor.findMany({ where: { organizationId }, orderBy: { name: 'asc' } }),
      this.prisma.supportedSite.findMany({ select: { domain: true, status: true } }),
    ]);
    return {
      competitors: competitors.map((c) => competitorView(c, sites)),
      rows: products.map((p) => ({
        ...productRow(p, p.competitorProducts),
        prices: Object.fromEntries(p.competitorProducts.map((c) => [c.competitorId, { price: num(c.currentPrice), availability: c.availability, url: c.url, competitorProductId: c.id }])),
      })),
    };
  }

  /**
   * Analytics page (same shape as the frontend analyticsApi.overview):
   * position mix, gap to the lowest competitor per category, changes per competitor, most volatile products.
   */
  async analytics(organizationId: string, days: number) {
    const since = new Date(Date.now() - days * 864e5);
    const [products, changes, competitors, checks] = await Promise.all([
      this.products(organizationId),
      this.prisma.priceHistory.findMany({
        where: { organizationId, source: 'COMPETITOR', recordedAt: { gte: since }, previousPrice: { not: null }, changePercent: { not: 0 } },
        select: { productId: true, changePercent: true, competitorProduct: { select: { competitorId: true } } },
      }),
      this.prisma.competitor.findMany({ where: { organizationId }, orderBy: { name: 'asc' } }),
      this.prisma.priceCheck.groupBy({ by: ['status'], where: { competitorProduct: { organizationId }, checkedAt: { gte: since } }, _count: true }),
    ]);
    const rows = products.map((p) => productRow(p, p.competitorProducts));
    const count = (pos: string) => rows.filter((r) => r.position === pos).length;
    const byCategory = [...new Set(rows.map((r) => r.category))].sort().map((cat) => {
      const r = rows.filter((x) => x.category === cat && x.lowest !== null);
      const gap = r.length ? r.reduce((a, x) => a + ((x.sellingPrice - x.lowest!) / x.lowest!) * 100, 0) / r.length : 0;
      return { category: cat, gap: Math.round(gap * 10) / 10, products: r.length };
    });
    const activity = competitors.map((c) => {
      const pcts = changes.filter((x) => x.competitorProduct?.competitorId === c.id).map((x) => num(x.changePercent)!);
      return { name: c.name, increases: pcts.filter((v) => v > 0).length, decreases: pcts.filter((v) => v < 0).length };
    });
    const perProduct = new Map<string, number>();
    for (const ch of changes) perProduct.set(ch.productId, (perProduct.get(ch.productId) ?? 0) + 1);
    const volatile = rows
      .map((r) => ({ id: r.id, name: r.name, category: r.category, changes: perProduct.get(r.id) ?? 0 }))
      .sort((a, b) => b.changes - a.changes)
      .slice(0, 8);
    const ok = checks.find((c) => c.status === 'SUCCESS')?._count ?? 0;
    const failed = checks.find((c) => c.status === 'FAILED')?._count ?? 0;
    return {
      position: [
        { name: 'Cheapest', value: count('CHEAPEST'), color: '#16A34A' },
        { name: 'Middle', value: count('MIDDLE'), color: '#D97706' },
        { name: 'Most expensive', value: count('MOST_EXPENSIVE'), color: '#E11D48' },
        { name: 'No data', value: count('NO_DATA'), color: '#94A3B8' },
      ],
      byCategory,
      activity,
      volatile,
      totalChanges: changes.length,
      checks: { success: ok, failed, successRate: ok + failed ? round2((ok / (ok + failed)) * 100) : 100 },
    };
  }
}
