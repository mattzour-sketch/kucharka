import { describe, expect, it } from 'vitest';
import { groupShoppingItems } from './shoppingGroups';

interface Row {
  id: string;
  checked: boolean;
  source?: string | null;
  sortOrder: number;
}

function row(id: string, sortOrder: number, source: string | null = null, checked = false): Row {
  return { id, checked, source, sortOrder };
}

function shape(rows: Row[]) {
  return groupShoppingItems(rows).map((group) => ({
    kind: group.kind,
    title: group.title,
    ids: group.items.map((item) => item.id),
  }));
}

describe('groupShoppingItems', () => {
  it('prázdný seznam nemá žádnou skupinu', () => {
    expect(groupShoppingItems([])).toEqual([]);
  });

  it('ručně přidané položky jsou první a bez nadpisu', () => {
    expect(shape([row('a', 0, 'Rizoto'), row('b', 1), row('c', 2)])).toEqual([
      { kind: 'manual', title: null, ids: ['b', 'c'] },
      { kind: 'recipe', title: 'Rizoto', ids: ['a'] },
    ]);
  });

  it('položky z receptu drží pohromadě, skupiny jdou podle prvního výskytu', () => {
    expect(
      shape([row('a', 0, 'Rizoto'), row('b', 1, 'Kari'), row('c', 2, 'Rizoto'), row('d', 3, 'Kari')]),
    ).toEqual([
      { kind: 'recipe', title: 'Rizoto', ids: ['a', 'c'] },
      { kind: 'recipe', title: 'Kari', ids: ['b', 'd'] },
    ]);
  });

  it('nakoupené klesnou do poslední skupiny napříč recepty', () => {
    expect(
      shape([row('a', 0, 'Rizoto', true), row('b', 1, 'Rizoto'), row('c', 2, null, true), row('d', 3)]),
    ).toEqual([
      { kind: 'manual', title: null, ids: ['d'] },
      { kind: 'recipe', title: 'Rizoto', ids: ['b'] },
      { kind: 'done', title: null, ids: ['a', 'c'] },
    ]);
  });

  it('skupina, ve které je všechno nakoupené, zmizí', () => {
    expect(shape([row('a', 0, 'Rizoto', true), row('b', 1, 'Kari')])).toEqual([
      { kind: 'recipe', title: 'Kari', ids: ['b'] },
      { kind: 'done', title: null, ids: ['a'] },
    ]);
  });

  it('řadí podle sortOrder bez ohledu na pořadí na vstupu a vstup nemění', () => {
    const input = [row('c', 2, 'Rizoto'), row('a', 0, 'Rizoto'), row('b', 1, 'Rizoto')];
    expect(shape(input)).toEqual([{ kind: 'recipe', title: 'Rizoto', ids: ['a', 'b', 'c'] }]);
    expect(input.map((item) => item.id)).toEqual(['c', 'a', 'b']);
  });

  it('prázdný nebo mezerový zdroj je ruční položka; zdroj se porovnává bez okrajových mezer', () => {
    expect(shape([row('a', 0, ''), row('b', 1, '  '), row('c', 2, 'Kari '), row('d', 3, 'Kari')])).toEqual([
      { kind: 'manual', title: null, ids: ['a', 'b'] },
      { kind: 'recipe', title: 'Kari', ids: ['c', 'd'] },
    ]);
  });

  it('chybějící pole source (starší záznam) je ruční položka', () => {
    const legacy: Row = { id: 'a', checked: false, sortOrder: 0 };
    expect(shape([legacy])).toEqual([{ kind: 'manual', title: null, ids: ['a'] }]);
  });
});
