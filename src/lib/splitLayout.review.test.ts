import { describe, expect, it } from 'vitest';
import { canStickColumn, splitLayout } from './splitLayout';
import { cookingSteps } from './recipeText';

describe('splitLayout – review', () => {
  it('detail: dva sloupce právě tehdy, když by se dřív ukázaly obě sekce (hasIngredients && hasSteps)', () => {
    // Detail má hasSteps = instructions.trim() !== '', split počítá kroky přes cookingSteps.
    // Obojí se musí shodnout, jinak by vznikl prázdný pravý sloupec.
    const cases = ['', '   ', '\n\n', ' \n \t\n', 'Uvařit', '1.', '1. ', '  2) Smíchat  ', 'a\n\nb'];
    for (const instructions of cases) {
      const hasSteps = Boolean(instructions && instructions.trim());
      const split = splitLayout({ ingredientCount: 1, stepCount: cookingSteps(instructions).length }) === 'split';
      expect(split, JSON.stringify(instructions)).toBe(hasSteps);
    }
  });

  it('záporné / nesmyslné počty nedají split', () => {
    expect(splitLayout({ ingredientCount: -1, stepCount: 5 })).toBe('single');
    expect(splitLayout({ ingredientCount: 5, stepCount: -1 })).toBe('single');
    expect(splitLayout({ ingredientCount: Number.NaN, stepCount: 5 })).toBe('single');
  });
});

describe('canStickColumn – review', () => {
  it('zlomkové výšky z getBoundingClientRect: i o půl pixelu vyšší sloupec sticky není', () => {
    expect(canStickColumn({ columnHeight: 688.5, viewportHeight: 768, topOffset: 80 })).toBe(false);
    expect(canStickColumn({ columnHeight: 687.5, viewportHeight: 768, topOffset: 80 })).toBe(true);
  });

  it('skrytý sloupec (display:none → výška 0) smí být sticky – neškodí, třídy jsou jen lg:', () => {
    expect(canStickColumn({ columnHeight: 0, viewportHeight: 500, topOffset: 80 })).toBe(true);
  });

  it('okno nižší než hlavička: sticky nikdy', () => {
    expect(canStickColumn({ columnHeight: 0, viewportHeight: 60, topOffset: 80 })).toBe(false);
  });
});
