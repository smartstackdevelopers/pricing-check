import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AppError, Conflict, NotFound } from '../../common/errors';
import { num, round2 } from '../../common/money';
import { PrismaService } from '../../prisma/prisma.service';
import { PlanLimitsService } from '../billing/plan-limits.service';
import type { BulkDto, ProductDto, UpdateProductDto } from './catalog.dto';
import { productRow, productView } from './views';

export interface ProductListQuery {
  page: number;
  limit: number;
  search?: string;
  status?: string;
  category?: string;
  position?: string;
  sort?: string;
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: PlanLimitsService,
  ) {}

  private where(organizationId: string, q: Partial<ProductListQuery>): Prisma.ProductWhereInput {
    return {
      organizationId,
      deletedAt: null,
      status: q.status ? (q.status as 'ACTIVE') : { not: 'ARCHIVED' },
      ...(q.category ? { category: q.category } : {}),
      ...(q.search
        ? { OR: [{ name: { contains: q.search, mode: 'insensitive' } }, { sku: { contains: q.search, mode: 'insensitive' } }, { category: { contains: q.search, mode: 'insensitive' } }] }
        : {}),
    };
  }

  /**
   * Product list with competitor stats. Position is derived from competitor rows, so filtering/sorting by it
   * happens after the join; catalogs are bounded by plan limits (≤ a few thousand), which keeps this cheap.
   */
  async list(organizationId: string, q: ProductListQuery) {
    const products = await this.prisma.product.findMany({ where: this.where(organizationId, q), include: { competitorProducts: true }, orderBy: { createdAt: 'desc' } });
    let rows = products.map((p) => productRow(p, p.competitorProducts));
    if (q.position) rows = rows.filter((r) => r.position === q.position);
    const [field, dir] = (q.sort ?? 'createdAt:desc').split(':');
    const sortable = ['name', 'sku', 'category', 'sellingPrice', 'lowest', 'highest', 'competitorCount', 'lastChange', 'createdAt'];
    if (field && sortable.includes(field)) {
      const m = dir === 'asc' ? 1 : -1;
      rows.sort((a, b) => {
        const x = (a as Record<string, unknown>)[field];
        const y = (b as Record<string, unknown>)[field];
        if (x === y) return 0;
        if (x === null || x === undefined) return 1;
        if (y === null || y === undefined) return -1;
        return (x instanceof Date ? x.getTime() : (x as number | string)) > (y instanceof Date ? y.getTime() : (y as number | string)) ? m : -m;
      });
    }
    const total = rows.length;
    return { total, items: rows.slice((q.page - 1) * q.limit, q.page * q.limit) };
  }

  async get(organizationId: string, id: string) {
    const p = await this.prisma.product.findFirst({ where: { id, organizationId, deletedAt: null }, include: { competitorProducts: true } });
    if (!p) throw NotFound('Product');
    return productRow(p, p.competitorProducts);
  }

  async categories(organizationId: string) {
    const rows = await this.prisma.product.findMany({ where: { organizationId, deletedAt: null }, select: { category: true }, distinct: ['category'], orderBy: { category: 'asc' } });
    return rows.map((r) => r.category);
  }

  usage(organizationId: string) {
    return this.limits.usage(organizationId);
  }

  private async assertSkuFree(organizationId: string, sku: string, exceptId?: string) {
    const dup = await this.prisma.product.findFirst({ where: { organizationId, sku: { equals: sku, mode: 'insensitive' }, deletedAt: null, NOT: exceptId ? { id: exceptId } : undefined } });
    if (dup) throw Conflict('DUPLICATE_SKU', 'A product with this SKU already exists.');
  }

  async create(organizationId: string, userId: string, dto: ProductDto) {
    await this.limits.assertProducts(organizationId);
    await this.assertSkuFree(organizationId, dto.sku);
    const org = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
    const p = await this.prisma.product.create({
      data: {
        organizationId, createdById: userId, name: dto.name.trim(), sku: dto.sku.trim(), description: dto.description ?? '', imageUrl: dto.imageUrl,
        category: dto.category?.trim() || 'Uncategorized', sellingPrice: dto.sellingPrice, currency: dto.currency ?? org.defaultCurrency,
        productUrl: dto.productUrl, targetPrice: dto.targetPrice, status: dto.status ?? 'ACTIVE',
      },
    });
    await this.ownPriceHistory(p.id, organizationId, null, dto.sellingPrice, p.currency);
    return productView(p);
  }

  async update(organizationId: string, id: string, dto: UpdateProductDto) {
    const p = await this.prisma.product.findFirst({ where: { id, organizationId, deletedAt: null } });
    if (!p) throw NotFound('Product');
    if (dto.sku && dto.sku.toLowerCase() !== p.sku.toLowerCase()) await this.assertSkuFree(organizationId, dto.sku, id);
    if (dto.status && dto.status !== 'ARCHIVED' && p.status === 'ARCHIVED') await this.limits.assertProducts(organizationId);
    const updated = await this.prisma.product.update({ where: { id }, data: { ...dto, category: dto.category?.trim() || undefined } });
    const before = num(p.sellingPrice)!;
    if (dto.sellingPrice !== undefined && Math.abs(before - dto.sellingPrice) >= 0.005) await this.ownPriceHistory(id, organizationId, before, dto.sellingPrice, updated.currency);
    return productView(updated);
  }

  /** Your own price is part of the history so charts can show both lines. */
  private ownPriceHistory(productId: string, organizationId: string, prev: number | null, price: number, currency: string) {
    return this.prisma.priceHistory.create({
      data: {
        organizationId, productId, source: 'OWN', price, previousPrice: prev, currency, availability: 'IN_STOCK',
        changeAmount: prev !== null ? round2(price - prev) : null, changePercent: prev ? round2(((price - prev) / prev) * 100) : null,
      },
    });
  }

  /** Soft delete; competitor URLs are removed so they stop being checked and stop counting against limits. */
  async remove(organizationId: string, ids: string[]) {
    const owned = await this.prisma.product.findMany({ where: { id: { in: ids }, organizationId, deletedAt: null }, select: { id: true } });
    const own = owned.map((o) => o.id);
    const stamp = Date.now();
    await this.prisma.$transaction([
      this.prisma.competitorProduct.deleteMany({ where: { productId: { in: own } } }),
      // The SKU is renamed so it can be reused by a new product (unique per workspace).
      ...own.map((id) => this.prisma.product.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED', sku: `deleted-${stamp}-${id.slice(0, 8)}` } })),
    ]);
    return { ok: true, deleted: own.length };
  }

  async bulk(organizationId: string, dto: BulkDto) {
    if (dto.action === 'DELETE') return this.remove(organizationId, dto.ids);
    const where = { id: { in: dto.ids }, organizationId, deletedAt: null };
    if (dto.action === 'RESUME') {
      const archived = await this.prisma.product.count({ where: { ...where, status: 'ARCHIVED' } });
      if (archived) await this.limits.assertProducts(organizationId, archived);
    }
    const data: Prisma.ProductUpdateManyMutationInput =
      dto.action === 'PAUSE' ? { status: 'PAUSED' } : dto.action === 'RESUME' ? { status: 'ACTIVE' } : dto.action === 'ARCHIVE' ? { status: 'ARCHIVED' } : { category: dto.category?.trim() || 'Uncategorized' };
    const r = await this.prisma.product.updateMany({ where, data });
    return { ok: true, updated: r.count };
  }

  /** CSV/Shopify import: all-or-nothing, with SKU duplicates (in file or in catalog) reported per row. */
  async import(organizationId: string, userId: string, rows: ProductDto[]) {
    await this.limits.assertProducts(organizationId, rows.length);
    const org = await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } });
    const existing = new Set((await this.prisma.product.findMany({ where: { organizationId, deletedAt: null }, select: { sku: true } })).map((p) => p.sku.toLowerCase()));
    const seen = new Set<string>();
    const errors: { row: number; sku: string; message: string }[] = [];
    rows.forEach((r, i) => {
      const k = r.sku.trim().toLowerCase();
      if (existing.has(k)) errors.push({ row: i + 1, sku: r.sku, message: 'SKU already exists in your catalog' });
      else if (seen.has(k)) errors.push({ row: i + 1, sku: r.sku, message: 'SKU appears twice in the file' });
      seen.add(k);
    });
    if (errors.length) throw new AppError('DUPLICATE_SKU', `${errors.length} row(s) have duplicate SKUs.`, 409, errors);
    const created = await this.prisma.$transaction(
      rows.map((r) =>
        this.prisma.product.create({
          data: {
            organizationId, createdById: userId, name: r.name.trim(), sku: r.sku.trim(), description: r.description ?? '', imageUrl: r.imageUrl,
            category: r.category?.trim() || 'Uncategorized', sellingPrice: r.sellingPrice, currency: r.currency ?? org.defaultCurrency,
            productUrl: r.productUrl, targetPrice: r.targetPrice, status: r.status ?? 'ACTIVE',
          },
        }),
      ),
    );
    await this.prisma.priceHistory.createMany({ data: created.map((p) => ({ organizationId, productId: p.id, source: 'OWN' as const, price: p.sellingPrice, currency: p.currency, availability: 'IN_STOCK' as const })) });
    return { imported: created.length };
  }

  /**
   * Chart data for one product: one row per day with `own` and `cmp_<competitorId>` columns (frontend buildHistory shape),
   * carrying the last known value forward. Limited by the plan's history retention.
   */
  async history(organizationId: string, productId: string, days: number) {
    const product = await this.prisma.product.findFirst({ where: { id: productId, organizationId, deletedAt: null } });
    if (!product) throw NotFound('Product');
    const retention = (await this.limits.limits(organizationId)).historyDays;
    const span = retention ? Math.min(days, retention) : days;
    const from = new Date();
    from.setUTCHours(0, 0, 0, 0);
    from.setUTCDate(from.getUTCDate() - (span - 1));

    const [events, before, cps] = await Promise.all([
      this.prisma.priceHistory.findMany({ where: { productId, recordedAt: { gte: from } }, orderBy: { recordedAt: 'asc' } }),
      // last value before the window, per series, to seed the carry-forward
      this.prisma.priceHistory.findMany({ where: { productId, recordedAt: { lt: from } }, orderBy: { recordedAt: 'desc' }, distinct: ['competitorProductId'] }),
      this.prisma.competitorProduct.findMany({ where: { productId }, include: { competitor: { select: { id: true, name: true } } } }),
    ]);
    const cpToCompetitor = new Map(cps.map((c) => [c.id, c.competitorId]));
    const last: Record<string, number> = {};
    for (const b of before) {
      const key = b.competitorProductId ? `cmp_${cpToCompetitor.get(b.competitorProductId)}` : 'own';
      if (key !== 'cmp_undefined') last[key] = num(b.price)!;
    }
    if (last.own === undefined) last.own = num(product.sellingPrice)!;

    const out: Record<string, number | string>[] = [];
    let i = 0;
    for (let d = 0; d < span; d++) {
      const day = new Date(from.getTime() + d * 864e5);
      const end = day.getTime() + 864e5;
      while (i < events.length && events[i]!.recordedAt.getTime() < end) {
        const e = events[i++]!;
        const key = e.competitorProductId ? `cmp_${cpToCompetitor.get(e.competitorProductId)}` : 'own';
        if (key !== 'cmp_undefined') last[key] = num(e.price)!;
      }
      out.push({ date: day.toISOString().slice(0, 10), ...last });
    }
    return { series: out, competitors: cps.map((c) => ({ id: c.competitor.id, name: c.competitor.name })), retentionDays: retention };
  }
}
