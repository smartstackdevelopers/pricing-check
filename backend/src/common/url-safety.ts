import { lookup } from 'dns/promises';
import { isIP } from 'net';
import { AppError } from './errors';

/** Registrable-ish domain used for grouping and rate limits (strips "www."). */
export function domainOf(url: string) {
  return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
}

/** Normalised form used for duplicate detection (no hash, no trailing slash, sorted query). */
export function normalizeUrl(raw: string) {
  const u = new URL(raw.trim());
  u.hash = '';
  u.hostname = u.hostname.toLowerCase();
  u.searchParams.sort();
  const s = u.toString();
  return s.endsWith('/') && u.pathname !== '/' ? s.slice(0, -1) : s;
}

function isPrivateV4(ip: string) {
  const [a, b] = ip.split('.').map(Number) as [number, number];
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}

function isPrivateV6(ip: string) {
  const v = ip.toLowerCase();
  if (v === '::1' || v === '::') return true;
  if (v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80')) return true;
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  return mapped ? isPrivateV4(mapped[1]!) : false;
}

export const isPrivateIp = (ip: string) => (isIP(ip) === 6 ? isPrivateV6(ip) : isPrivateV4(ip));

/**
 * SSRF protection (spec §14): only http/https, standard ports, and the host must resolve to public IPs only.
 * Call again for every redirect hop.
 */
export async function assertPublicUrl(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new AppError('INVALID_URL', 'Enter a valid http(s) URL.');
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new AppError('INVALID_URL', 'Only http and https URLs are allowed.');
  if (u.username || u.password) throw new AppError('URL_NOT_ALLOWED', 'URLs with credentials are not allowed.');
  if (u.port && !['80', '443'].includes(u.port)) throw new AppError('URL_NOT_ALLOWED', 'Only standard web ports are allowed.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new AppError('URL_NOT_ALLOWED', 'Private or local addresses are not allowed.');
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => {
    throw new AppError('URL_UNREACHABLE', 'This website could not be found. Check the address.');
  });
  if (!addresses.length || addresses.some((a) => isPrivateIp(a.address))) {
    throw new AppError('URL_NOT_ALLOWED', 'Private or local addresses are not allowed.');
  }
  return u;
}
