import { assertPublicUrl } from '../../common/url-safety';

export class FetchError extends Error {
  constructor(public readonly code: 'TIMEOUT' | 'BLOCKED_403' | 'NOT_FOUND_404' | 'HTTP_ERROR' | 'TOO_LARGE' | 'TOO_MANY_REDIRECTS' | 'URL_NOT_ALLOWED' | 'NETWORK', message: string, public readonly httpStatus?: number) {
    super(message);
  }
}

export interface FetchResult {
  finalUrl: string;
  status: number;
  html: string;
  ms: number;
}

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 20_000;

/**
 * Fetch a competitor page safely (spec §14):
 * http/https only, public IPs only (checked again on every redirect), 5 redirects, 20 s timeout, 5 MB body cap.
 */
export async function safeFetch(url: string, userAgent: string): Promise<FetchResult> {
  const started = Date.now();
  let current = url;
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      try {
        await assertPublicUrl(current);
      } catch (e) {
        throw new FetchError('URL_NOT_ALLOWED', (e as Error).message);
      }
      const res = await fetch(current, {
        redirect: 'manual',
        signal,
        headers: {
          'User-Agent': userAgent,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.8',
        },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        current = new URL(res.headers.get('location')!, current).toString();
        await res.body?.cancel();
        continue;
      }
      if (res.status === 403 || res.status === 429) throw new FetchError('BLOCKED_403', `The site refused the request (HTTP ${res.status}).`, res.status);
      if (res.status === 404 || res.status === 410) throw new FetchError('NOT_FOUND_404', 'The page no longer exists (HTTP 404).', res.status);
      if (!res.ok) throw new FetchError('HTTP_ERROR', `The site answered with HTTP ${res.status}.`, res.status);
      const html = await readLimited(res);
      return { finalUrl: current, status: res.status, html, ms: Date.now() - started };
    }
    throw new FetchError('TOO_MANY_REDIRECTS', 'The page redirected too many times.');
  } catch (e) {
    if (e instanceof FetchError) throw e;
    if ((e as Error).name === 'TimeoutError' || (e as Error).name === 'AbortError') throw new FetchError('TIMEOUT', 'The page took too long to respond.');
    throw new FetchError('NETWORK', `Could not reach the site: ${(e as Error).message}`);
  }
}

async function readLimited(res: Response) {
  const len = Number(res.headers.get('content-length') ?? 0);
  if (len > MAX_BYTES) throw new FetchError('TOO_LARGE', 'The page is larger than 5 MB.');
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) {
      await reader.cancel();
      throw new FetchError('TOO_LARGE', 'The page is larger than 5 MB.');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}
