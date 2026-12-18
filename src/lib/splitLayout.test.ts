import { describe, expect, it } from 'vitest';
import { canStickColumn, splitLayout } from './splitLayout';
import { cookingSteps } from './recipeText';

describe('splitLayout', () => {
  it('dva sloupce jen když recept má suroviny i postup', () => {
    expect(splitLayout({ ingredientCount: 5, stepCount: 3 })).toBe('split');
    expect(splitLayout({ ingredientCount: 1, stepCount: 1 })).toBe('split');
  });

  it('jen suroviny, jen postup nebo nic = jeden sloupec', () => {
    expect(splitLayout({ ingredientCount: 4, stepCount: 0 })).toBe('single');
    expect(splitLayout({ ingredientCount: 0, stepCount: 2 })).toBe('single');
    expect(splitLayout({ ingredientCount: 0, stepCount: 0 })).toBe('single');
  });

  it('postup jen z mezer a prázdných řádků nemá žádný krok (jako dřívější hasSteps)', () => {
    expect(cookingSteps('  \n ')).toHaveLength(0);
    expect(cookingSteps(null)).toHaveLength(0);
    expect(splitLayout({ ingredientCount: 3, stepCount: cookingSteps('  \n ').length })).toBe('single');
  });
});

describe('canStickColumn', () => {
  it('sloupec, který se přesně vejde pod hlavičku, smí být sticky', () => {
    expect(canStickColumn({ columnHeight: 688, viewportHeight: 768, topOffset: 80 })).toBe(true);
  });

  it('o 1 px vyšší sloupec už sticky není (ořízl by se)', () => {
    expect(canStickColumn({ columnHeight: 689, viewportHeight: 768, topOffset: 80 })).toBe(false);
  });

  it('krátký sloupec ve vysokém okně je sticky', () => {
    expect(canStickColumn({ columnHeight: 300, viewportHeight: 1080, topOffset: 80 })).toBe(true);
  });
});
