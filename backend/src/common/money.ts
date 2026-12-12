import { Prisma } from '@prisma/client';

export type Money = Prisma.Decimal | number | null | undefined;

export const num = (v: Money): number | null => (v === null || v === undefined ? null : typeof v === 'number' ? v : v.toNumber());

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function changePct(prev: Money, next: Money): number | null {
  const a = num(prev);
  const b = num(next);
  if (a === null || b === null || a === 0) return null;
  return round2(((b - a) / a) * 100);
}

/**
 * Parse a price string using locale rules: "1.299,00" (EU) and "1,299.00" (US) both become 1299.
 * Returns null when nothing sensible is found.
 */
export function parsePrice(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? round2(raw) : null;
  if (typeof raw !== 'string') return null;
  const m = raw.replace(/\s| /g, '').match(/\d[\d.,']*/);
  if (!m) return null;
  let s = m[0].replace(/'/g, '').replace(/[.,]+$/, '');
  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot > -1 && lastComma > -1) {
    // Both separators: whichever comes last is the decimal separator.
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma > -1) {
    // Only commas: "1,299" / "1,299,000" are thousands, "12,99" is a decimal.
    const decimals = s.length - lastComma - 1;
    const groups = s.split(',').length - 1;
    s = decimals === 3 || groups > 1 ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (lastDot > -1 && s.split('.').length > 2) {
    // "1.299.000" — dots used as thousands separators.
    s = s.replace(/\./g, '');
  }
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? round2(n) : null;
}

const SYMBOLS: Record<string, string> = { $: 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '₹': 'INR', 'Rs': 'PKR', 'Rs.': 'PKR', '₨': 'PKR', 'AED': 'AED', 'A$': 'AUD', 'C$': 'CAD' };
export const KNOWN_CURRENCIES = new Set(['USD', 'EUR', 'GBP', 'PKR', 'INR', 'AED', 'SAR', 'AUD', 'CAD', 'JPY', 'CNY', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'TRY', 'MYR', 'SGD', 'NZD', 'ZAR', 'BDT']);

export function detectCurrency(raw: string | null | undefined, fallback = 'USD'): string {
  if (!raw) return fallback;
  const up = raw.trim().toUpperCase();
  if (KNOWN_CURRENCIES.has(up)) return up;
  const code = up.match(/\b[A-Z]{3}\b/)?.[0];
  if (code && KNOWN_CURRENCIES.has(code)) return code;
  for (const [sym, c] of Object.entries(SYMBOLS)) if (raw.includes(sym)) return c;
  return fallback;
}
