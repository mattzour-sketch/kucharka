import { describe, expect, it } from 'vitest';
import { czechFrom, czechPlural } from './plural';

describe('czechPlural', () => {
  it('vybírá tvar podle počtu (1 / 2–4 / 5+)', () => {
    const forms: [string, string, string] = ['recept', 'recepty', 'receptů'];
    expect(czechPlural(1, forms)).toBe('recept');
    expect(czechPlural(2, forms)).toBe('recepty');
    expect(czechPlural(4, forms)).toBe('recepty');
    expect(czechPlural(5, forms)).toBe('receptů');
    expect(czechPlural(0, forms)).toBe('receptů');
    expect(czechPlural(11, forms)).toBe('receptů');
  });
});

describe('czechFrom', () => {
  it('„ze“ před dvou, tří, čtyř, šesti, sedmi; jinak „z“', () => {
    const expected: Record<number, string> = {
      1: 'z', 2: 'ze', 3: 'ze', 4: 'ze', 5: 'z', 6: 'ze', 7: 'ze', 8: 'z', 9: 'z', 10: 'z',
      11: 'z', 12: 'ze', 13: 'ze', 14: 'ze', 15: 'z', 16: 'ze', 17: 'ze', 18: 'z', 19: 'z',
    };
    for (const [n, word] of Object.entries(expected)) expect(czechFrom(Number(n))).toBe(word);
  });

  it('desítky a stovky podle první číslovky', () => {
    expect(czechFrom(21)).toBe('ze'); // dvaceti jedna
    expect(czechFrom(35)).toBe('ze'); // třiceti pěti
    expect(czechFrom(50)).toBe('z'); // padesáti
    expect(czechFrom(64)).toBe('ze'); // šedesáti
    expect(czechFrom(88)).toBe('z'); // osmdesáti
    expect(czechFrom(100)).toBe('ze'); // sta
    expect(czechFrom(300)).toBe('ze'); // tří set
    expect(czechFrom(500)).toBe('z'); // pěti set
  });
});
