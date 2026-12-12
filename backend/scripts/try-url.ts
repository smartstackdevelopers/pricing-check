/**
 * Try the extraction pipeline on a real page without touching the database:
 *   npx ts-node --transpile-only scripts/try-url.ts https://shop.example/product/123
 */
import { extract } from '../src/modules/monitoring/extractor';
import { safeFetch } from '../src/modules/monitoring/fetcher';

async function main() {
  const url = process.argv[2];
  if (!url) throw new Error('Usage: try-url.ts <url>');
  const page = await safeFetch(url, 'PriceMonitorBot/1.0 (+https://smartstackdevelopers.com/bot)');
  console.log(`HTTP ${page.status} in ${page.ms} ms, ${page.html.length} chars, final URL ${page.finalUrl}`);
  console.log(extract(page.html) ?? 'No price found');
}

main().catch((e) => {
  console.error(`${(e as { code?: string }).code ?? 'ERROR'}: ${(e as Error).message}`);
  process.exit(1);
});
