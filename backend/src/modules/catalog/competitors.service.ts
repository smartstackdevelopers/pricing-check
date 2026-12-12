import { Injectable } from '@nestjs/common';
import { createHash } from 'crypto';
import { AppError, Conflict, NotFound } from '../../common/errors';
import { assertPublicUrl, domainOf, normalizeUrl } from '../../common/url-safety';
import { PrismaService } from '../../prisma/prisma.service';
import { PlanLimitsService } from '../billing/plan-limits.service';
import { CheckError, MonitoringService } from '../monitoring/monitoring.service';
import type { CompetitorDto, UpdateCompetitorDto } from './catalog.dto';
import { competitorProductView, competitorRow, competitorView, productView } from './views';

const urlHash = (u: string) => createHash('sha256').update(u).digest('hex');

@Injectable()
export class CompetitorsService {
  constructor(private readonly prisma: PrismaService) {}

  private sites() {
    return this.prisma.supportedSite.findMany({ select: { domain: true, status: true } });
  }

  async list(organizationId: string, search?: string) {
    const [rows, sites] = await Promise.all([
      this.prisma.competitor.findMany({
        where: { organizationId, ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { domain: { contains: search, mode: 'insensitive' } }] } : {}) },
        include: { competitorProducts: { include: { product: true } } },
        orderBy: { name: 'asc' },
      }),
      this.sites(),
    ]);
    return rows.map((c) => competitorRow(c, c.competitorProducts, sites));
  }

  async get(organizationId: string, id: string) {
    const c = await this.prisma.competitor.findFirst({ where: { id, organizationId }, include: { competitorProducts: { include: { product: true } } } });
    if (!c) throw NotFound('Competitor');
    return competitorRow(c, c.competitorProducts, await this.sites());
  }

  async create(organizationId: string, dto: CompetitorDto) {
    const url = await assertPublicUrl(dto.websiteUrl);
    const domain = domainOf(url.toString());
    if (await this.prisma.competitor.findFirst({ where: { organizationId, domain } })) throw Conflict('DUPLICATE', 'This competitor already exists.');
    const c = await this.prisma.competitor.create({ data: { organizationId, name: dto.name.trim(), websiteUrl: url.origin, domain, notes: dto.notes, logoUrl: dto.logoUrl } });
    return competitorView(c, await this.sites());
  }

  async update(organizationId: string, id: string, dto: UpdateCompetitorDto) {
    const c = await this.prisma.competitor.findFirst({ where: { id, organizationId } });
    if (!c) throw NotFound('Competitor');
    let domain: string | undefined;
    let websiteUrl: string | undefined;
    if (dto.websiteUrl) {
      const u = await assertPublicUrl(dto.websiteUrl);
      domain = domainOf(u.toString());
      websiteUrl = u.origin;
      if (domain !== c.domain && (await this.prisma.competitor.findFirst({ where: { organizationId, domain } }))) throw Conflict('DUPLICATE', 'This competitor already exists.');
    }
    const updated = await this.prisma.competitor.update({ where: { id }, data: { name: dto.name, notes: dto.notes, status: dto.status, websiteUrl, domain } });
    return competitorView(updated, await this.sites());
  }

  async remove(organizationId: string, id: string) {
    const r = await this.prisma.competitor.deleteMany({ where: { id, organizationId } });
    if (!r.count) throw NotFound('Competitor');
    return { ok: true };
  }
}

@Injectable()
export class CompetitorProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: PlanLimitsService,
    private readonly monitoring: MonitoringService,
  ) {}

  private async rows(where: { productId?: string; competitorId?: string; organizationId: string }) {
    const [cps, sites] = await Promise.all([
      this.prisma.competitorProduct.findMany({ where, include: { product: true, competitor: true }, orderBy: { createdAt: 'asc' } }),
      this.prisma.supportedSite.findMany({ select: { domain: true, status: true } }),
    ]);
    return cps.map((cp) => {
      const price = cp.currentPrice?.toNumber() ?? null;
      const own = cp.product.sellingPrice.toNumber();
      return { ...competitorProductView(cp), competitor: competitorView(cp.competitor, sites), product: productView(cp.product), diff: price !== null && own ? ((price - own) / own) * 100 : null };
    });
  }

  async forProduct(organizationId: string, productId: string) {
    if (!(await this.prisma.product.findFirst({ where: { id: productId, organizationId, deletedAt: null } }))) throw NotFound('Product');
    return this.rows({ organizationId, productId });
  }

  async forCompetitor(organizationId: string, competitorId: string) {
    if (!(await this.prisma.competitor.findFirst({ where: { id: competitorId, organizationId } }))) throw NotFound('Competitor');
    return this.rows({ organizationId, competitorId });
  }

  /** Step 1 of "Add URL": safety checks + a live preview of what we can read from the page. */
  async validate(organizationId: string, rawUrl: string, productId?: string) {
    const u = await assertPublicUrl(rawUrl.trim());
    const url = normalizeUrl(u.toString());
    const domain = domainOf(url);
    if (productId) {
      const product = await this.prisma.product.findFirst({ where: { id: productId, organizationId } });
      if (!product) throw NotFound('Product');
      if (await this.prisma.competitorProduct.findUnique({ where: { productId_urlHash: { productId, urlHash: urlHash(url) } } })) {
        throw Conflict('DUPLICATE_URL', 'This URL is already tracked for this product.');
      }
    }
    const site = await this.prisma.supportedSite.findUnique({ where: { domain } });
    const competitor = await this.prisma.competitor.findFirst({ where: { organizationId, domain } });
    const product = productId ? await this.prisma.product.findUnique({ where: { id: productId } }) : null;
    let preview: { price: number; currency: string; availability: string; method: string } | null = null;
    let previewError: { code: string; message: string } | null = null;
    try {
      const r = await this.monitoring.fetchAndExtract(url, domain, product?.currency ?? 'USD');
      preview = { price: r.price, currency: r.currency, availability: r.availability, method: r.method };
    } catch (e) {
      if (e instanceof CheckError) previewError = { code: e.code, message: e.message };
      else throw e;
    }
    return { url, domain, supported: !!site && site.status === 'ACTIVE', competitorId: competitor?.id ?? null, preview, previewError };
  }

  async add(organizationId: string, productId: string, competitorId: string, rawUrl: string) {
    const [product, competitor] = await Promise.all([
      this.prisma.product.findFirst({ where: { id: productId, organizationId, deletedAt: null } }),
      this.prisma.competitor.findFirst({ where: { id: competitorId, organizationId } }),
    ]);
    if (!product) throw NotFound('Product');
    if (!competitor) throw NotFound('Competitor');
    await this.limits.assertUrls(organizationId);
    const u = await assertPublicUrl(rawUrl.trim());
    const url = normalizeUrl(u.toString());
    const domain = domainOf(url);
    if (domain !== competitor.domain && !domain.endsWith(`.${competitor.domain}`)) {
      throw new AppError('DOMAIN_MISMATCH', `This URL is not on ${competitor.domain}. Pick the matching competitor or add a new one.`);
    }
    if (await this.prisma.competitorProduct.findUnique({ where: { productId_urlHash: { productId, urlHash: urlHash(url) } } })) {
      throw Conflict('DUPLICATE_URL', 'This URL is already tracked for this product.');
    }
    const cp = await this.prisma.competitorProduct.create({ data: { organizationId, productId, competitorId, url, urlHash: urlHash(url), domain, currency: product.currency } });
    // First check right away so the customer sees a price within seconds.
    await this.monitoring.enqueue(cp, 'ONBOARDING');
    return (await this.rows({ organizationId, productId })).find((r) => r.id === cp.id);
  }

  private async own(organizationId: string, id: string) {
    const cp = await this.prisma.competitorProduct.findFirst({ where: { id, organizationId } });
    if (!cp) throw NotFound('Competitor URL');
    return cp;
  }

  async setStatus(organizationId: string, id: string, status: 'ACTIVE' | 'PAUSED') {
    await this.own(organizationId, id);
    await this.prisma.competitorProduct.update({ where: { id }, data: { monitoringStatus: status, ...(status === 'ACTIVE' ? { nextCheckAt: new Date(), consecutiveFailures: 0 } : {}) } });
    return { ok: true };
  }

  async remove(organizationId: string, id: string) {
    await this.own(organizationId, id);
    await this.prisma.competitorProduct.delete({ where: { id } });
    return { ok: true };
  }

  /** "Check now": rate limited to once per 5 minutes per URL. */
  async checkNow(organizationId: string, id: string) {
    const cp = await this.own(organizationId, id);
    const recent = await this.prisma.monitoringJob.findFirst({ where: { competitorProductId: id, trigger: 'MANUAL', createdAt: { gt: new Date(Date.now() - 5 * 60_000) } } });
    if (recent) throw new AppError('TOO_SOON', 'This URL was checked a moment ago. Try again in a few minutes.', 429);
    const job = await this.monitoring.enqueue(cp, 'MANUAL');
    return { queued: true, jobId: job.id };
  }

  async checkHistory(organizationId: string, id: string, limit = 50) {
    await this.own(organizationId, id);
    const rows = await this.prisma.priceCheck.findMany({ where: { competitorProductId: id }, orderBy: { checkedAt: 'desc' }, take: Math.min(limit, 200) });
    return rows.map((r) => ({ id: r.id, status: r.status, price: r.price?.toNumber() ?? null, currency: r.currency, availability: r.availability, method: r.extractionMethod, httpStatus: r.httpStatus, responseMs: r.responseMs, errorCode: r.errorCode, checkedAt: r.checkedAt }));
  }
}
