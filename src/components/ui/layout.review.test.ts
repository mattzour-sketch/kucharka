import { describe, expect, it } from 'vitest';
import { SCREEN_WIDTH, STICKY_COLUMN_TOP_CLASS, STICKY_COLUMN_TOP_PX, TAB_RAIL } from './layout';

// Pojistka „pod 1024 px se nic nemění": nové tokeny smí přidávat jen třídy s prefixem lg:.
describe('layout tokeny – review', () => {
  it('split = narrow pod lg, všechno navíc je za lg:', () => {
    const [base, ...rest] = SCREEN_WIDTH.split.split(/\s+/);
    expect(base).toBe(SCREEN_WIDTH.narrow);
    expect(rest.length).toBeGreaterThan(0);
    for (const cls of rest) expect(cls.startsWith('lg:'), cls).toBe(true);
  });

  it('TAB_RAIL má jen lg: třídy a šířka panelu = odsazení obsahu = odsazení plovoucích lišt', () => {
    for (const cls of Object.values(TAB_RAIL)) expect(cls.startsWith('lg:'), cls).toBe(true);
    const size = (cls: string) => cls.split('-').pop();
    expect(size(TAB_RAIL.width)).toBe(size(TAB_RAIL.contentPad));
    expect(size(TAB_RAIL.width)).toBe(size(TAB_RAIL.floatLeft));
  });

  it('sticky top v px odpovídá třídě (Tailwind spacing = 4 px)', () => {
    expect(STICKY_COLUMN_TOP_CLASS.startsWith('lg:top-')).toBe(true);
    expect(Number(STICKY_COLUMN_TOP_CLASS.replace('lg:top-', '')) * 4).toBe(STICKY_COLUMN_TOP_PX);
  });
});
