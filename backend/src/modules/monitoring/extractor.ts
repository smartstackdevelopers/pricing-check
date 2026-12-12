import * as cheerio from 'cheerio';
import type { Availability, ExtractionMethod } from '@prisma/client';
import { detectCurrency, parsePrice } from '../../common/money';

export interface SiteRule {
  priceSelector?: string;
  currencySelector?: string;
  availabilitySelector?: string;
}

export interface Extracted {
  price: number;
  currency: string;
  availability: Availability;
  method: ExtractionMethod;
}

/**
 * Extraction pipeline (spec §14), first hit wins:
 *  1. site rule (CSS selectors maintained by staff)
 *  2. JSON-LD schema.org Product / Offer
 *  3. meta tags (og:price:amount, product:price:amount, itemprop=price)
 * The optional headless-browser step (requiresJs sites) runs outside this function.
 */
export function extract(html: string, rule?: SiteRule | null, fallbackCurrency = 'USD'): Extracted | null {
  const $ = cheerio.load(html);
  return (rule?.priceSelector ? fromRule($, rule, fallbackCurrency) : null) ?? fromJsonLd($, fallbackCurrency) ?? fromMeta($, fallbackCurrency);
}

function fromRule($: cheerio.CheerioAPI, rule: SiteRule, fallback: string): Extracted | null {
  const el = $(rule.priceSelector!).first();
  const raw = el.attr('content') ?? el.attr('data-price') ?? el.text();
  const price = parsePrice(raw);
  if (price === null) return null;
  const curRaw = rule.currencySelector ? $(rule.currencySelector).first().attr('content') ?? $(rule.currencySelector).first().text() : raw;
  let availability: Availability = 'UNKNOWN';
  if (rule.availabilitySelector) {
    const a = $(rule.availabilitySelector).first();
    availability = a.length ? availabilityFrom(a.attr('content') ?? a.attr('href') ?? a.text()) : 'UNKNOWN';
  } else availability = availabilityFromPage($);
  return { price, currency: detectCurrency(curRaw, fallback), availability, method: 'RULE' };
}

type Json = Record<string, unknown>;

function fromJsonLd($: cheerio.CheerioAPI, fallback: string): Extracted | null {
  const blocks = $('script[type="application/ld+json"]').toArray();
  for (const b of blocks) {
    let data: unknown;
    try {
      data = JSON.parse($(b).contents().text().trim());
    } catch {
      continue;
    }
    for (const node of flatten(data)) {
      if (!isType(node, 'Product')) continue;
      const offers = ([] as unknown[]).concat((node as Json).offers ?? []);
      for (const o of offers.flatMap((x) => flatten(x))) {
        const offer = o as Json;
        const spec = ([] as unknown[]).concat(offer.priceSpecification ?? [])[0] as Json | undefined;
        const raw = offer.price ?? offer.lowPrice ?? spec?.price;
        const price = parsePrice(typeof raw === 'number' ? raw : String(raw ?? ''));
        if (price === null) continue;
        const currency = detectCurrency(String(offer.priceCurrency ?? spec?.priceCurrency ?? ''), fallback);
        return { price, currency, availability: availabilityFrom(String(offer.availability ?? '')), method: 'JSON_LD' };
      }
    }
  }
  return null;
}

function fromMeta($: cheerio.CheerioAPI, fallback: string): Extracted | null {
  const candidates = [
    $('meta[property="product:price:amount"]').attr('content'),
    $('meta[property="og:price:amount"]').attr('content'),
    $('meta[itemprop="price"]').attr('content'),
    $('[itemprop="price"]').first().attr('content'),
    $('[itemprop="price"]').first().text(),
  ];
  for (const raw of candidates) {
    const price = parsePrice(raw ?? '');
    if (price === null) continue;
    const cur =
      $('meta[property="product:price:currency"]').attr('content') ??
      $('meta[property="og:price:currency"]').attr('content') ??
      $('[itemprop="priceCurrency"]').first().attr('content') ??
      raw;
    return { price, currency: detectCurrency(cur, fallback), availability: availabilityFromPage($), method: 'META' };
  }
  return null;
}

function availabilityFromPage($: cheerio.CheerioAPI): Availability {
  const v =
    $('meta[property="product:availability"]').attr('content') ??
    $('meta[property="og:availability"]').attr('content') ??
    $('[itemprop="availability"]').first().attr('href') ??
    $('[itemprop="availability"]').first().attr('content');
  return v ? availabilityFrom(v) : 'UNKNOWN';
}

export function availabilityFrom(v: string): Availability {
  const s = v.toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return 'UNKNOWN';
  if (s.includes('outofstock') || s.includes('soldout') || s.includes('discontinued') || s.includes('unavailable')) return 'OUT_OF_STOCK';
  if (s.includes('instock') || s.includes('limitedavailability') || s.includes('preorder') || s.includes('available') || s.includes('addtocart')) return 'IN_STOCK';
  return 'UNKNOWN';
}

function isType(node: unknown, t: string) {
  const type = (node as Json | null)?.['@type'];
  return Array.isArray(type) ? type.includes(t) : type === t;
}

/** Walks @graph arrays, plain arrays and ProductGroup.hasVariant. */
function flatten(data: unknown): unknown[] {
  if (Array.isArray(data)) return data.flatMap(flatten);
  if (data && typeof data === 'object') {
    const d = data as Json;
    const out: unknown[] = [d];
    if (d['@graph']) out.push(...flatten(d['@graph']));
    if (d.hasVariant) out.push(...flatten(d.hasVariant));
    return out;
  }
  return [];
}
