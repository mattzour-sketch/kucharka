/**
 * Seskupení nákupního seznamu pro zobrazení: ručně přidané položky nahoře bez nadpisu,
 * pak položky po receptech (název receptu jednou jako nadpis, ne u každého řádku),
 * nakoupené dole v jedné skupině. Čistá funkce – data se nemění, jen pořadí na obrazovce.
 */

export interface GroupableShoppingItem {
  checked: boolean;
  /** Název receptu, ze kterého položka přišla; null / prázdné / chybí = ručně přidaná. */
  source?: string | null;
  sortOrder: number;
}

export type ShoppingGroupKind = 'manual' | 'recipe' | 'done';

export interface ShoppingGroup<T> {
  kind: ShoppingGroupKind;
  /** Název receptu u `recipe`; `manual` a `done` nadpis z dat nemají (dodá ho obrazovka). */
  title: string | null;
  items: T[];
}

export function groupShoppingItems<T extends GroupableShoppingItem>(items: readonly T[]): ShoppingGroup<T>[] {
  const ordered = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
  const manual: T[] = [];
  const done: T[] = [];
  // Map drží pořadí vložení = pořadí prvního výskytu receptu v seznamu.
  const byRecipe = new Map<string, T[]>();

  for (const item of ordered) {
    if (item.checked) {
      done.push(item);
      continue;
    }
    const source = item.source?.trim() ?? '';
    if (!source) {
      manual.push(item);
      continue;
    }
    const bucket = byRecipe.get(source);
    if (bucket) bucket.push(item);
    else byRecipe.set(source, [item]);
  }

  const groups: ShoppingGroup<T>[] = [];
  if (manual.length > 0) groups.push({ kind: 'manual', title: null, items: manual });
  for (const [title, bucket] of byRecipe) groups.push({ kind: 'recipe', title, items: bucket });
  if (done.length > 0) groups.push({ kind: 'done', title: null, items: done });
  return groups;
}
