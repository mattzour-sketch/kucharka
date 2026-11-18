import { beforeEach, describe, expect, it } from 'vitest';
import type { Food, RecipeItem } from '../../db';
import { planAutoLinks } from '../../lib/autoLink';
import { pickerQuery, searchFoods } from '../../lib/foodMatch';
import { parseRecipeText } from '../../lib/parseRecipe';
import { IG_CINNAMON_ROLLS } from '../../lib/igSamples';
import { basicFoodSeeds } from './seedFoods';

// Párování proti CELÉ vestavěné databázi potravin – hlídá, že nové položky nepokazí
// výběr u běžných surovin (skutečné recepty uživatele).
const SEED_FOODS: Food[] = basicFoodSeeds().map((seed, index) => ({
  id: `seed${index}`,
  name: seed.name,
  basis: seed.basis ?? 'g',
  energyKcal: seed.kcal,
  proteinG: seed.protein,
  carbsG: seed.carbs,
  fatG: seed.fat,
  pieceGrams: seed.piece ?? null,
  source: 'import',
  isFavorite: false,
  createdAt: '2026-09-26T00:00:00.000Z',
  updatedAt: '2026-09-26T00:00:00.000Z',
}));

// V telefonu je pořadí potravin náhodné (podle id) – výsledek na něm nesmí záviset.
let FOODS = SEED_FOODS;

function linkedNames(lines: string[]): Record<string, string> {
  const items: RecipeItem[] = lines.map((rawText, index) => ({
    id: `i${index}`,
    recipeId: 'r',
    rawText,
    isSkipped: false,
    sortOrder: index,
  }));
  const plan = planAutoLinks({ items, foods: FOODS, portions: [], learned: new Map() });
  const result: Record<string, string> = {};
  for (const entry of plan) {
    const text = items.find((item) => item.id === entry.itemId)!.rawText;
    result[text] = entry.kind === 'skip' ? '(přeskočeno)' : FOODS.find((food) => food.id === entry.foodId)!.name;
  }
  return result;
}

describe.each([
  ['pořadí jako v seznamu', SEED_FOODS],
  ['obrácené pořadí', [...SEED_FOODS].reverse()],
])('automatické napojení proti vestavěné databázi (%s)', (_label, foods) => {
  beforeEach(() => {
    FOODS = foods;
  });

  it('česká bábovka', () => {
    expect(
      linkedNames([
        '250 g hladké mouky',
        '200 g cukru',
        '4 vejce',
        '125 g másla',
        '250 ml mléka',
        '1 prášek do pečiva',
        '2 lžíce kakaa',
        'špetka soli',
      ]),
    ).toEqual({
      '250 g hladké mouky': 'Mouka pšeničná hladká',
      '200 g cukru': 'Cukr krystal',
      '4 vejce': 'Vejce slepičí',
      '125 g másla': 'Máslo',
      '250 ml mléka': 'Mléko polotučné',
      '1 prášek do pečiva': 'Prášek do pečiva',
      '2 lžíce kakaa': 'Kakao nesladké',
      'špetka soli': '(přeskočeno)',
    });
  });

  it('běžné suroviny českých receptů (dřívější chybná napárování)', () => {
    expect(
      linkedNames([
        '100 g strouhaného eidamu',
        '50 g parmazánu',
        '2 lžíce medu',
        '200 g rýže',
        '300 g těstovin',
        '500 g hovězího masa',
        '2 mrkve',
        '400 g krájených rajčat',
        '1 polévková lžíce medu nebo cukru',
        'trochu neutrálního oleje na orestování',
        '250 g špaget',
        '200 g mouky',
        '3 lžíce oleje',
        '100 g sýra',
      ]),
    ).toEqual({
      '100 g strouhaného eidamu': 'Eidam 30 %',
      '50 g parmazánu': 'Parmezán',
      '2 lžíce medu': 'Med',
      '200 g rýže': 'Rýže dlouhozrnná (syrová)',
      '300 g těstovin': 'Těstoviny semolinové (syrové)',
      '500 g hovězího masa': 'Hovězí zadní',
      '2 mrkve': 'Mrkev',
      '400 g krájených rajčat': 'Rajčata krájená (konzerva)',
      '1 polévková lžíce medu nebo cukru': 'Med',
      'trochu neutrálního oleje na orestování': 'Olej řepkový',
      '250 g špaget': 'Těstoviny semolinové (syrové)',
      '200 g mouky': 'Mouka pšeničná hladká',
      '3 lžíce oleje': 'Olej řepkový',
      '100 g sýra': 'Eidam 30 %',
    });
  });

  it('odrůdy rýže', () => {
    expect(
      linkedNames(['300 g rýže arborio', '300 g rizotové rýže', '250 g rýže na sushi', '200 g rýže parboiled']),
    ).toEqual({
      '300 g rýže arborio': 'Rýže arborio na rizoto (syrová)',
      '300 g rizotové rýže': 'Rýže arborio na rizoto (syrová)',
      '250 g rýže na sushi': 'Rýže na sushi (syrová)',
      '200 g rýže parboiled': 'Rýže parboiled (syrová)',
    });
  });

  it('„1 polévková lžíce" je lžíce (odhad 15 g)', () => {
    const items: RecipeItem[] = [{ id: 'x', recipeId: 'r', rawText: '1 polévková lžíce medu', isSkipped: false, sortOrder: 0 }];
    const [entry] = planAutoLinks({ items, foods: FOODS, portions: [], learned: new Map() });
    expect(entry).toMatchObject({ kind: 'link', amountG: 15, estimated: true });
  });

  it('skořicové rolky z IG (anglicky)', () => {
    const lines = parseRecipeText(IG_CINNAMON_ROLLS).ingredients;
    expect(linkedNames(lines)).toMatchObject({
      '150g flour': 'Mouka pšeničná hladká',
      '100g greek yogurt': 'Jogurt řecký',
      '40g melted butter': 'Máslo',
      '1tsp baking powder': 'Prášek do pečiva',
      'Pinch salt': '(přeskočeno)',
      '75g cream cheese': 'Čerstvý sýr smetanový (Lučina)',
      '20g brown sugar': 'Hnědý cukr',
      '10g cinnamon': 'Skořice mletá',
      '45g casein vanilla protein powder': 'Protein prášek (kasein)',
    });
  });
});

describe('výběr potraviny proti vestavěné databázi', () => {
  const names = (query: string) => searchFoods(SEED_FOODS, query).map((food) => food.name);

  it('předvyplní jen slova, která v databázi něco znamenají', () => {
    expect(pickerQuery('hrst strouhaného sýra navrch (kdo chce)', SEED_FOODS)).toBe('sýra');
    expect(pickerQuery('200 g strouhaného eidamu', SEED_FOODS)).toBe('eidamu');
    expect(pickerQuery('2 lžíce olivového oleje', SEED_FOODS)).toBe('olivového oleje');
    expect(pickerQuery('1 lžička prášku do pečiva', SEED_FOODS)).toBe('prášku');
    // Nic nesedí → název bez množství, jako dřív.
    expect(pickerQuery('2 kusy kumquatu na ozdobu', SEED_FOODS)).toBe('kumquatu');
    expect(pickerQuery('3 kusy dračího ovoce', SEED_FOODS)).toBe('ovoce');
  });

  it('krátké slovo chce shodu celého slova: „sýr" nevrací syrové obiloviny', () => {
    for (const query of ['sýr', 'sýra', 'syr']) {
      const found = names(query);
      expect(found[0]).toBe('Eidam 30 %');
      expect(found).toContain('Tavený sýr');
      expect(found).not.toContain('Pohanka (syrová)');
      expect(found.some((name) => name.startsWith('Rýže'))).toBe(false);
    }
  });

  it('delší dotaz hledá dál podle začátku slova', () => {
    expect(names('syrov')).toContain('Pohanka (syrová)');
    expect(names('sy').length).toBeGreaterThan(names('sýr').length);
  });
});
