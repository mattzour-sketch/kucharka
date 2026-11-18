import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Food, type FoodPortion, type RecipeItem } from '../../db';
import { parseDecimal, formatNumber } from '../../lib/num';
import { isIngredientHeading } from '../../lib/ingredientSection';
import { bestFoodMatch, buildLearnedLinks, extractFoodQuery, learnedKey } from '../../lib/foodMatch';
import { isUnlinked, nutritionGap, planAutoLinks, resolveAmountFromText } from '../../lib/autoLink';
import { czechPlural } from '../../lib/plural';
import { useUndo } from '../../components/undoContext';
import {
  deriveInitialAmountValue,
  resolveAmount,
  unitOptionsForFood,
  type AmountUnitOption,
  type AmountValue,
} from '../../lib/amount';
import { matchPortionInText } from '../../lib/portionMatch';
import { portionsForTargetKcal, type Nutrients } from '../../lib/nutrition';
import { addPortion } from '../foods/foodPortionsRepo';
import { basicFoodCount, seedBasicFoods } from '../foods/seedFoods';
import { nutritionFromData } from '../nutrition/recipeNutrition';
import NutritionSummary from '../nutrition/NutritionSummary';
import LinkPicker from './LinkPicker';
import {
  applyAutoLinks,
  getAllRecipeItems,
  restoreItemLinks,
  updateRecipeItemLink,
  updateRecipeMeta,
} from './recipesRepo';
import ScreenHeader from '../../components/ui/ScreenHeader';
import Button from '../../components/ui/Button';
import IconButton from '../../components/ui/IconButton';
import AmountPicker from '../../components/ui/AmountPicker';
import AddPortionInline from '../../components/ui/AddPortionInline';
import EmptyState from '../../components/ui/EmptyState';
import { cardClass } from '../../components/ui/cardClass';
import { ReadingSkeleton } from '../../components/ui/Loading';
import { FIELD, FIELD_SM, LABEL, LINK } from '../../components/ui/styles';
import { cx } from '../../components/ui/cx';
import Icon from '../../components/ui/Icon';

/** Podrecept se zadává jen v gramech (UC016, rozhodnutí 1). */
const GRAMS_ONLY: AmountUnitOption[] = [{ id: 'g', kind: 'g', label: 'g', gramsPerUnit: 1 }];

/**
 * Škálování na cílové kcal/porci (UC024). Orientační pomůcka: z celkových kalorií
 * a finální hmotnosti dopočítá, na kolik porcí (a gramů/porci) recept vyjde, aby
 * porce měla ~cíl. Nepředstírá (pravidlo 4) — bez smysluplného cíle nic neukáže.
 */
function TargetKcalHint({ totalKcal, finalWeight }: { totalKcal: number; finalWeight: number }) {
  const [target, setTarget] = useState('');
  const parsed = parseDecimal(target);
  const result = parsed != null ? portionsForTargetKcal(totalKcal, finalWeight, parsed) : null;
  return (
    <div className={cardClass({ padding: 'row', className: 'mt-4 text-sm' })}>
      <label className="flex flex-wrap items-center gap-2">
        <span className={LABEL}>Cíl na porci</span>
        <input
          value={target}
          onChange={(event) => setTarget(event.target.value)}
          inputMode="decimal"
          aria-label="Cíl kcal na porci"
          className={cx(FIELD_SM, 'h-9 w-20 px-2 text-right font-semibold tabular-nums')}
        />
        <span className="text-stone-600 dark:text-stone-400">kcal</span>
      </label>
      {result ? (
        <p className="mt-2 text-stone-600 dark:text-stone-300">
          ≈ <span className="font-bold tabular-nums">{formatNumber(result.portions, 1)}</span> porcí · ≈{' '}
          <span className="font-bold tabular-nums">{formatNumber(result.gramsPerPortion)}</span> g/porce
          <span className="ml-1 text-xs text-stone-600 dark:text-stone-400">(orientačně)</span>
        </p>
      ) : (
        <p className="mt-2 text-xs text-stone-600 dark:text-stone-400">
          Zadej cílové kcal na porci — spočítám počet porcí i gramáž.
        </p>
      )}
    </div>
  );
}

/** Porce / hmotnost: nula ani záporné číslo nedává smysl → jako nezadané (stejně jako v Upravit). */
function positiveOrNull(raw: string): number | null {
  const value = parseDecimal(raw);
  return value != null && value > 0 ? value : null;
}

/** Odjede na řádek suroviny (z řádku „Chybí: …" nad seznamem). */
function scrollToItem(itemId: string) {
  document.getElementById(`item-${itemId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function loadNutritionData(id: string) {
  const recipe = await db.recipes.get(id);
  if (!recipe) return { recipe: null, foods: [], recipes: [], items: [], portions: [] };
  const [foods, recipes, items, portions] = await Promise.all([
    db.foods.toArray(),
    db.recipes.toArray(),
    getAllRecipeItems(),
    db.foodPortions.toArray(),
  ]);
  return { recipe, foods, recipes, items, portions };
}

/**
 * Doplnění nutričních hodnot k receptu (SPEC 6.6). Levý text suroviny je
 * nedotknutelný – napojení potraviny ho nikdy nepřepíše (E-17). Souhrn se
 * přepočítává živě a vždy přiznává úplnost (R-31, E-13).
 */
export default function RecipeNutritionScreen() {
  const { id } = useParams();

  const data = useLiveQuery(() => (id ? loadNutritionData(id) : null), [id]);

  const [pickingItemId, setPickingItemId] = useState<string | null>(null);
  const [servings, setServings] = useState('');
  const [cookedWeight, setCookedWeight] = useState('');
  const [values, setValues] = useState<Record<string, AmountValue>>({});
  const [addMeasureItemId, setAddMeasureItemId] = useState<string | null>(null);
  // Id receptu, pro který jsou pickery naplněné / proběhlo automatické napojení. Vázané
  // na id: obrazovka se při přechodu na jiný recept (odkaz „doplnit" u podreceptu) nepřemontuje.
  const seededRef = useRef<string | null>(null);
  const autoRanRef = useRef<string | null>(null);
  const { showUndo } = useUndo();

  /**
   * Automatické napojení (rozhodnutí 2026-09-26): uloží se rovnou, lišta nabídne „Vrátit".
   * Po zápisu se pickery znovu naplní z uložených hodnot (seededRef → null).
   */
  async function autoLink(source: NonNullable<typeof data>, recipeId: string) {
    const plan = planAutoLinks({
      items: source.items.filter((item) => item.recipeId === recipeId),
      foods: source.foods,
      portions: source.portions,
      learned: buildLearnedLinks(source.items, source.foods, source.recipes),
    });
    if (plan.length === 0) return;
    const snapshot = await applyAutoLinks(plan);
    seededRef.current = null;
    const linked = plan.filter((entry) => entry.kind === 'link').length;
    const skipped = plan.length - linked;
    const parts = [
      linked > 0 ? `Napárováno ${linked} ${czechPlural(linked, ['surovina', 'suroviny', 'surovin'])}` : null,
      skipped > 0 ? `přeskočeno ${skipped}` : null,
    ].filter(Boolean);
    showUndo({
      message: parts.join(' · '),
      undo: async () => {
        await restoreItemLinks(snapshot);
        seededRef.current = null;
      },
    });
  }

  /** Odpojení potraviny/podreceptu – s gramy pryč, tak s lištou „Vrátit". */
  function unlinkItem(item: RecipeItem) {
    const before = {
      id: item.id,
      foodId: item.foodId,
      subRecipeId: item.subRecipeId,
      amountG: item.amountG,
      amountKs: item.amountKs,
      isSkipped: item.isSkipped,
    };
    void updateRecipeItemLink(item.id, { foodId: null, subRecipeId: null, amountG: null, amountKs: null });
    setValues((prev) => ({ ...prev, [item.id]: { unitId: 'g', raw: '' } }));
    setAddMeasureItemId((prev) => (prev === item.id ? null : prev));
    showUndo({
      message: 'Odpojeno',
      undo: async () => {
        await restoreItemLinks([before]);
        seededRef.current = null;
      },
    });
  }

  /** Čisté zařízení bez potravin: naplnit vestavěnou databázi a rovnou napárovat. */
  async function seedFoodsAndLink(recipeId: string) {
    await seedBasicFoods();
    const fresh = await loadNutritionData(recipeId);
    if (fresh.recipe) await autoLink(fresh, recipeId);
  }

  // Recept, který ještě nemá nic napojeno ani přeskočeno, se napáruje sám hned po otevření
  // – „Spočítat kalorie" je tak jedno ťuknutí. Jednou za návštěvu obrazovky.
  useEffect(() => {
    if (!data || !data.recipe || !id || data.recipe.id !== id || autoRanRef.current === id) return;
    autoRanRef.current = id;
    const own = data.items.filter((item) => item.recipeId === id && !isIngredientHeading(item.rawText));
    if (own.length > 0 && own.every(isUnlinked)) void autoLink(data, id);
    // autoLink čte jen argumenty; spustit se má jen při prvním načtení dat.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, id]);

  useEffect(() => {
    if (!data || !data.recipe || data.recipe.id !== id || seededRef.current === id) return;
    seededRef.current = id;
    setServings(data.recipe.servings != null ? String(data.recipe.servings) : '');
    setCookedWeight(data.recipe.cookedWeightG != null ? String(data.recipe.cookedWeightG) : '');
    const localFoodMap = new Map(data.foods.map((food) => [food.id, food]));
    const localPortions = new Map<string, FoodPortion[]>();
    for (const portion of data.portions) {
      if (portion.deletedAt) continue;
      const list = localPortions.get(portion.foodId) ?? [];
      list.push(portion);
      localPortions.set(portion.foodId, list);
    }
    const initialValues: Record<string, AmountValue> = {};
    for (const item of data.items) {
      if (item.recipeId !== id) continue;
      let options: AmountUnitOption[];
      if (item.subRecipeId) {
        options = GRAMS_ONLY;
      } else {
        const food = item.foodId ? localFoodMap.get(item.foodId) : undefined;
        options = unitOptionsForFood(food, item.foodId ? (localPortions.get(item.foodId) ?? []) : []);
      }
      initialValues[item.id] = deriveInitialAmountValue(item, options);
    }
    setValues(initialValues);
  }, [data, id]);

  // Data předchozího receptu (dotaz pro nové id ještě neproběhl) = pořád se načítá.
  if (data === undefined || (data?.recipe && data.recipe.id !== id)) {
    return (
      <div className="min-h-dvh">
        <ScreenHeader
          variant="stack"
          width="narrow"
          backTo={id ? `/recept/${id}` : '/'}
          backLabel="Zpět na recept"
          title="Kalorie"
        />
        <main className="mx-auto max-w-2xl px-4 py-4">
          <ReadingSkeleton />
        </main>
      </div>
    );
  }
  if (!data || !data.recipe || data.recipe.deletedAt || !id) {
    return (
      <div className="min-h-dvh">
        <ScreenHeader variant="stack" width="narrow" backTo="/" backLabel="Zpět na seznam" title="Kalorie" />
        <main className="mx-auto max-w-2xl px-4">
          <EmptyState
            fill
            title="Recept nenalezen"
            action={
              <Button role="primary" to="/">
                Zpět na seznam
              </Button>
            }
          />
        </main>
      </div>
    );
  }

  // Zúžená (nenull) reference pro použití v closurech (linkSubRecipe apod.).
  const loadedData = data;
  // Nadpisy sekcí („# Na těsto", UC023) nejsou suroviny – nenapojují se.
  const items = data.items
    .filter((item) => item.recipeId === id && !isIngredientHeading(item.rawText))
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const foodMap = new Map(data.foods.map((food) => [food.id, food]));
  const noFoods = !data.foods.some((food) => !food.deletedAt);
  const learned = buildLearnedLinks(data.items, data.foods, data.recipes);
  // Kolik surovin by „Napárovat automaticky" ještě zvládlo (napojit nebo přeskočit).
  const pendingAutoLinks = planAutoLinks({ items, foods: data.foods, portions: data.portions, learned }).length;
  const portionsByFood = new Map<string, FoodPortion[]>();
  for (const portion of data.portions) {
    if (portion.deletedAt) continue;
    const list = portionsByFood.get(portion.foodId) ?? [];
    list.push(portion);
    portionsByFood.set(portion.foodId, list);
  }
  const nutrition = nutritionFromData(id, {
    foods: data.foods,
    recipes: data.recipes,
    items: data.items,
  });
  // Co chybí do úplného výpočtu – ať se to v dlouhém receptu nemusí hledat.
  const gapItems = items.filter((item) => nutritionGap(item) !== null);
  const unlinkedCount = gapItems.filter((item) => nutritionGap(item) === 'unlinked').length;
  const noGramsCount = gapItems.length - unlinkedCount;
  const gapParts = [
    unlinkedCount > 0
      ? `${unlinkedCount} ${czechPlural(unlinkedCount, ['nenapojená', 'nenapojené', 'nenapojených'])}`
      : null,
    noGramsCount > 0 ? `${noGramsCount} bez gramů` : null,
  ].filter(Boolean);

  // Nesmazané recepty pro název podreceptu (smazaný/neznámý → „recept nedostupný").
  const recipeMap = new Map(data.recipes.filter((recipe) => !recipe.deletedAt).map((recipe) => [recipe.id, recipe]));
  // Hodnoty podreceptů na 100 g (jednou za render) pro příspěvek na řádku.
  const subRecipePer100 = new Map<string, Nutrients | null>();
  for (const item of items) {
    if (item.subRecipeId && !subRecipePer100.has(item.subRecipeId)) {
      const sub = nutritionFromData(item.subRecipeId, {
        foods: data.foods,
        recipes: data.recipes,
        items: data.items,
      });
      subRecipePer100.set(item.subRecipeId, sub.per100g);
    }
  }

  function optionsFor(foodId: string | null | undefined): AmountUnitOption[] {
    const food = foodId ? foodMap.get(foodId) : undefined;
    return unitOptionsForFood(food, foodId ? (portionsByFood.get(foodId) ?? []) : []);
  }

  // Zapíše hodnotu pickeru na surovinu: `amountG` (a u „ks" i `amountKs`) je zdroj
  // pravdy pro kcal (OO2 – míra se neukládá, jen její výsledná gramáž).
  function commitValue(itemId: string, next: AmountValue, options: AmountUnitOption[]) {
    setValues((prev) => ({ ...prev, [itemId]: next }));
    const { amountG, amountKs } = resolveAmount(next, options);
    void updateRecipeItemLink(itemId, { amountG, amountKs });
  }

  // Napojení potraviny na surovinu — ať přijde z ručního výběru, nebo z návrhu.
  // Předvyplnění výběru: 1) míra rozpoznaná z textu (OO5), 2) množství z textu stejně
  // jako u automatického napojení („4 vejce" → 4 ks, „200 g" → 200 g, „2 lžíce" → odhad),
  // 3) už napsaná gramáž, 4) prázdné „ks" u potraviny s hmotností kusu.
  function linkFood(itemId: string, foodId: string, food: Food | undefined, rawText: string) {
    void updateRecipeItemLink(itemId, { foodId, isSkipped: false });
    const portions = portionsByFood.get(foodId) ?? [];
    const options = unitOptionsForFood(food, portions);
    const match = matchPortionInText(rawText, portions);
    if (match) {
      commitValue(itemId, { unitId: match.portionId, raw: String(match.count) }, options);
      return;
    }
    const resolved = food ? resolveAmountFromText(rawText, food, portions) : null;
    if (resolved?.amountKs != null) {
      commitValue(itemId, { unitId: 'ks', raw: String(resolved.amountKs) }, options);
      return;
    }
    if (resolved?.amountG != null) {
      commitValue(itemId, { unitId: 'g', raw: String(resolved.amountG) }, options);
      return;
    }
    const existingRaw = values[itemId]?.raw ?? '';
    if (existingRaw !== '') {
      commitValue(itemId, { unitId: 'g', raw: existingRaw }, options);
      return;
    }
    setValues((prev) => ({ ...prev, [itemId]: { unitId: food?.pieceGrams ? 'ks' : 'g', raw: '' } }));
  }

  // Inline „+ míra" u suroviny: uloží míru k potravině a rovnou ji vybere (počet 1).
  async function addMeasureForItem(itemId: string, foodId: string, label: string, grams: number) {
    const added = await addPortion(foodId, label, grams);
    setValues((prev) => ({ ...prev, [itemId]: { unitId: added.id, raw: '1' } }));
    void updateRecipeItemLink(itemId, { amountG: added.grams, amountKs: null });
    setAddMeasureItemId(null);
  }

  // Napojení podreceptu (UC016). Předvyplní spočítanou finální hmotnost podreceptu,
  // ať uživatel nemusí vážit celý hrnec. Repo vynuluje foodId/amountKs (vzájemné vyloučení).
  function linkSubRecipe(itemId: string, subRecipeId: string) {
    const sub = nutritionFromData(subRecipeId, {
      foods: loadedData.foods,
      recipes: loadedData.recipes,
      items: loadedData.items,
    });
    const amountG = sub.finalWeight != null ? Math.round(sub.finalWeight) : null;
    void updateRecipeItemLink(itemId, { subRecipeId, isSkipped: false, amountG });
    setValues((prev) => ({ ...prev, [itemId]: { unitId: 'g', raw: amountG != null ? String(amountG) : '' } }));
  }

  return (
    <div className="min-h-dvh">
      <ScreenHeader
        variant="stack"
        width="narrow"
        backTo={`/recept/${id}`}
        backLabel="Zpět na recept"
        title="Kalorie"
      />

      <main className="mx-auto max-w-2xl px-4 py-4">
        {/* Výsledek nahoře – po automatickém napárování je vidět hned, bez scrollování. */}
        <div className="mb-4">
          {nutrition.computable || nutrition.hasCycle ? (
            <>
              <NutritionSummary result={nutrition} />
              {nutrition.computable && gapItems.length > 0 ? (
                <button
                  type="button"
                  onClick={() => scrollToItem(gapItems[0].id)}
                  className="mt-1 flex min-h-9 items-center text-left text-sm font-semibold text-amber-700 dark:text-amber-300"
                >
                  Chybí: {gapParts.join(' · ')} ↓
                </button>
              ) : null}
            </>
          ) : (
            <p className="text-center text-sm text-stone-600 dark:text-stone-400">
              Napoj suroviny na potraviny a doplň gramáž, ať se spočítají kalorie.
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <span className={LABEL}>Porcí</span>
            <input
              value={servings}
              onChange={(event) => {
                setServings(event.target.value);
                void updateRecipeMeta(id, { servings: positiveOrNull(event.target.value) });
              }}
              inputMode="decimal"
              placeholder="—"
              className={cx(FIELD, 'h-10 w-16 px-3 font-semibold tabular-nums')}
            />
          </label>
          <label className="flex items-center gap-2">
            <span className={LABEL}>Hmotnost po uvaření (g)</span>
            <input
              value={cookedWeight}
              onChange={(event) => {
                setCookedWeight(event.target.value);
                void updateRecipeMeta(id, { cookedWeightG: positiveOrNull(event.target.value) });
              }}
              inputMode="decimal"
              placeholder="—"
              className={cx(FIELD, 'h-10 w-24 px-3 font-semibold tabular-nums')}
            />
          </label>
        </div>

        {noFoods ? (
          <div className="mt-4">
            <Button role="primary" fullWidth onClick={() => void seedFoodsAndLink(id)}>
              Přidat základní potraviny ({basicFoodCount()})
            </Button>
            <p className="mt-1.5 text-center text-xs text-stone-600 dark:text-stone-400">Databáze potravin je prázdná.</p>
          </div>
        ) : pendingAutoLinks > 0 ? (
          <div className="mt-4">
            <Button role="primary" fullWidth onClick={() => void autoLink(data, id)}>
              Napárovat automaticky ({pendingAutoLinks})
            </Button>
          </div>
        ) : null}

        <ul className="mt-4 flex flex-col gap-2">
          {items.map((item) => {
            const food = item.foodId ? foodMap.get(item.foodId) : undefined;
            const contribution =
              food && item.amountG != null ? (food.energyKcal * item.amountG) / 100 : null;
            const options = item.subRecipeId ? GRAMS_ONLY : optionsFor(item.foodId);
            const value = values[item.id] ?? deriveInitialAmountValue(item, options);
            const currentOption = options.find((option) => option.id === value.unitId);
            const isGramUnit = !currentOption || currentOption.kind === 'g';
            // Gramáž je odhad z obecné lžíce/lžičky (a uživatel ji nezměnil) → „≈".
            const isEstimate =
              food != null &&
              item.amountG != null &&
              (() => {
                const guess = resolveAmountFromText(item.rawText, food, portionsByFood.get(food.id) ?? []);
                return guess.estimated && guess.amountG === item.amountG;
              })();
            // Vždy kcal; u „ks"/míry nad nimi i dopočtenou gramáž, ať je vidět,
            // z čeho číslo vzniklo („2 vejce" → 110 g · 157 kcal).
            const kcalReadout =
              contribution != null ? `${isEstimate ? '≈ ' : ''}${formatNumber(contribution)} kcal` : '';
            const gramsReadout = !isGramUnit && item.amountG != null ? `${formatNumber(item.amountG)} g` : '';
            // Podrecept: název + příspěvek (nebo „bez kalorií" u nespočitatelného/nedostupného).
            const subRecipe = item.subRecipeId ? recipeMap.get(item.subRecipeId) : undefined;
            const subPer100 = item.subRecipeId ? (subRecipePer100.get(item.subRecipeId) ?? null) : null;
            const subContribution =
              subPer100 && item.amountG != null ? (subPer100.kcal * item.amountG) / 100 : null;
            const subReadout =
              subPer100 == null
                ? 'bez kalorií'
                : subContribution != null
                  ? `${formatNumber(subContribution)} kcal`
                  : '';
            // Návrh k potvrzení jedním ťuknutím: naučené napojení, jinak nejlepší shoda názvu.
            const learnedFood = foodMap.get(learned.get(learnedKey(item.rawText)) ?? '');
            const suggestion =
              !food && !item.isSkipped && !item.subRecipeId
                ? (learnedFood && !learnedFood.deletedAt ? learnedFood : null) ??
                  bestFoodMatch(extractFoodQuery(item.rawText), data.foods)
                : null;
            const missingGrams = nutritionGap(item) === 'noGrams';
            return (
              <li
                key={item.id}
                id={`item-${item.id}`}
                className={cardClass({ padding: 'row', tone: missingGrams ? 'warn' : 'default' })}
              >
                <p className="font-semibold">{item.rawText}</p>

                {item.isSkipped ? (
                  <div className="flex items-center justify-between text-sm text-stone-600 dark:text-stone-400">
                    <span>přeskočeno</span>
                    <button
                      type="button"
                      onClick={() => void updateRecipeItemLink(item.id, { isSkipped: false })}
                      className={cx(LINK, 'flex min-h-9 items-center')}
                    >
                      Vrátit
                    </button>
                  </div>
                ) : food ? (
                  <div>
                    {/* Název potraviny na vlastním řádku a celý – podle něj se ověřuje, na co se
                        surovina napojila; vedle množství by se ořízl na pár znaků. */}
                    <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-300">→ {food.name}</p>
                    <div className="mt-2 flex items-center gap-2 text-sm">
                      <AmountPicker
                        options={options}
                        value={value}
                        onChange={(next) => commitValue(item.id, next, options)}
                      />
                      {missingGrams ? (
                        <span className="min-w-0 flex-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                          chybí gramy
                        </span>
                      ) : (
                        <span className="flex min-w-0 flex-1 flex-col text-xs tabular-nums text-stone-600 dark:text-stone-400">
                          {gramsReadout ? <span>{gramsReadout}</span> : null}
                          {kcalReadout ? <span>{kcalReadout}</span> : null}
                        </span>
                      )}
                      {addMeasureItemId === item.id ? null : (
                        <button
                          type="button"
                          onClick={() => setAddMeasureItemId(item.id)}
                          className={cx(LINK, 'flex min-h-9 shrink-0 items-center px-1 text-sm')}
                        >
                          + míra
                        </button>
                      )}
                      <IconButton
                        size="sm"
                        onClick={() => unlinkItem(item)}
                        aria-label="Odpojit potravinu"
                      >
                        <Icon name="close" className="h-4 w-4" />
                      </IconButton>
                    </div>
                    {addMeasureItemId === item.id ? (
                      <div className="mt-2">
                        <AddPortionInline
                          onAdd={(label, grams) =>
                            void addMeasureForItem(item.id, food.id, label, grams)
                          }
                          onClose={() => setAddMeasureItemId(null)}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : item.subRecipeId ? (
                  <div>
                    <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-300">
                      → {subRecipe ? subRecipe.name : 'recept nedostupný'}
                      <span className="ml-1 text-xs text-stone-600 dark:text-stone-400">recept</span>
                    </p>
                    <div className="mt-2 flex items-center gap-2 text-sm">
                      <AmountPicker
                        options={GRAMS_ONLY}
                        value={value}
                        onChange={(next) => commitValue(item.id, next, GRAMS_ONLY)}
                      />
                      <span className="min-w-0 flex-1 text-xs tabular-nums text-stone-600 dark:text-stone-400">{subReadout}</span>
                      <IconButton
                        size="sm"
                        onClick={() => unlinkItem(item)}
                        aria-label="Odpojit podrecept"
                      >
                        <Icon name="close" className="h-4 w-4" />
                      </IconButton>
                    </div>
                    {missingGrams ? (
                      <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                        chybí gramy
                      </p>
                    ) : null}
                    {subRecipe && subPer100 == null ? (
                      <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                        {subRecipe.name} nemá napojené suroviny —{' '}
                        <Link
                          className={LINK}
                          to={`/recept/${item.subRecipeId}/kalorie`}
                        >
                          doplnit
                        </Link>
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {suggestion ? (
                      <Button
                        role="secondary"
                        onClick={() => linkFood(item.id, suggestion.id, suggestion, item.rawText)}
                      >
                        → {suggestion.name}?
                      </Button>
                    ) : null}
                    <Button role="tint" onClick={() => setPickingItemId(item.id)}>
                      Napojit
                    </Button>
                    <Button
                      role="ghost"
                      onClick={() => void updateRecipeItemLink(item.id, { isSkipped: true })}
                    >
                      Přeskočit
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {items.length === 0 ? (
          <EmptyState title="Recept nemá suroviny" description="Přidej je v úpravě receptu." />
        ) : null}

        {nutrition.computable && nutrition.total && nutrition.finalWeight ? (
          <TargetKcalHint totalKcal={nutrition.total.kcal} finalWeight={nutrition.finalWeight} />
        ) : null}
      </main>

      {pickingItemId ? (
        <LinkPicker
          currentRecipeId={id}
          context={items.find((item) => item.id === pickingItemId)?.rawText}
          onSelect={(target) => {
            const pickedItem = items.find((item) => item.id === pickingItemId);
            if (target.kind === 'food') {
              linkFood(
                pickingItemId,
                target.foodId,
                foodMap.get(target.foodId),
                pickedItem?.rawText ?? '',
              );
            } else {
              linkSubRecipe(pickingItemId, target.subRecipeId);
            }
            setPickingItemId(null);
          }}
          onClose={() => setPickingItemId(null)}
        />
      ) : null}
    </div>
  );
}
