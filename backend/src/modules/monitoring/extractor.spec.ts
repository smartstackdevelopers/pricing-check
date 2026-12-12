import { extract } from './extractor';

describe('extract', () => {
  it('reads JSON-LD Product offers', () => {
    const html = `<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"X",
      "offers":{"@type":"Offer","price":"129.99","priceCurrency":"EUR","availability":"https://schema.org/InStock"}}</script>`;
    expect(extract(html)).toEqual({ price: 129.99, currency: 'EUR', availability: 'IN_STOCK', method: 'JSON_LD' });
  });

  it('walks @graph and offer arrays', () => {
    const html = `<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":["Product"],"offers":[{"price":49,"priceCurrency":"USD","availability":"OutOfStock"}]}]}</script>`;
    expect(extract(html)).toMatchObject({ price: 49, availability: 'OUT_OF_STOCK', method: 'JSON_LD' });
  });

  it('falls back to meta tags', () => {
    const html = `<meta property="product:price:amount" content="1.299,00"><meta property="product:price:currency" content="EUR">`;
    expect(extract(html)).toMatchObject({ price: 1299, currency: 'EUR', method: 'META' });
  });

  it('prefers a site rule when given', () => {
    const html = `<script type="application/ld+json">{"@type":"Product","offers":{"price":"10"}}</script><span class="now">$8.50</span>`;
    expect(extract(html, { priceSelector: '.now' })).toMatchObject({ price: 8.5, currency: 'USD', method: 'RULE' });
  });

  it('returns null when no price exists', () => {
    expect(extract('<html><body>Hello</body></html>')).toBeNull();
  });
});
