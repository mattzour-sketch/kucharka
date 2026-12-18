/**
 * Rozložení detailu receptu a režimu Vaření na širokém okně (≥ 1024 px, viz
 * `docs/specs/desktop-rozlozeni.md`). Dva sloupce (suroviny | postup) jen když recept
 * má obojí – jinak by jeden sloupec zůstal prázdný. Pod 1024 px rozhoduje CSS (`lg:`),
 * tahle funkce jen říká, jestli dvousloupcová varianta vůbec připadá v úvahu.
 */
export type SplitLayout = 'split' | 'single';

export function splitLayout({
  ingredientCount,
  stepCount,
}: {
  ingredientCount: number;
  stepCount: number;
}): SplitLayout {
  return ingredientCount > 0 && stepCount > 0 ? 'split' : 'single';
}

/**
 * Smí sloupec surovin zůstat přilepený (sticky) u horního okraje? Jen když se celý vejde
 * do okna pod hlavičku – vyšší sloupec by se jinak ořízl a spodek by byl vidět až na
 * konci postupu. Rovnost se ještě vejde.
 */
export function canStickColumn({
  columnHeight,
  viewportHeight,
  topOffset,
}: {
  columnHeight: number;
  viewportHeight: number;
  topOffset: number;
}): boolean {
  return columnHeight + topOffset <= viewportHeight;
}
