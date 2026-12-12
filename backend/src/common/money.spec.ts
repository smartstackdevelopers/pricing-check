import { changePct, detectCurrency, parsePrice } from './money';

describe('parsePrice', () => {
  it.each([
    ['$1,299.00', 1299],
    ['1.299,00 €', 1299],
    ['12,99', 12.99],
    ['Rs. 4,500', 4500],
    ['1,299,000', 1299000],
    ['1.299.000', 1299000],
    ['99.5', 99.5],
    [' 104.15 USD', 104.15],
    [104.149, 104.15],
  ])('%p -> %p', (raw, expected) => expect(parsePrice(raw)).toBe(expected));

  it.each([['free'], [''], [0], [-5], [null], ['abc']])('rejects %p', (raw) => expect(parsePrice(raw)).toBeNull());
});

describe('detectCurrency', () => {
  it('reads codes and symbols', () => {
    expect(detectCurrency('EUR')).toBe('EUR');
    expect(detectCurrency('£20')).toBe('GBP');
    expect(detectCurrency('Rs. 4,500')).toBe('PKR');
    expect(detectCurrency(undefined, 'USD')).toBe('USD');
  });
});

describe('changePct', () => {
  it('computes percent change', () => {
    expect(changePct(100, 95)).toBe(-5);
    expect(changePct(46.2, 51.04)).toBe(10.48);
    expect(changePct(null, 5)).toBeNull();
  });
});
