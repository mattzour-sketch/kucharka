import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Recipe, type RecipeItem } from '../../db';
import { todayIso } from '../../lib/date';
import { fieldValue, normalizedPrepText, parsePrepInput, parseServingsInput } from '../../lib/fieldInput';
import { combineRawCapture, splitIngredientLines } from '../../lib/recipeText';
import TagInput from './TagInput';
import { useTagSuggestions } from './useTagSuggestions';
import { useSplitOffer } from './useSplitOffer';
import FieldLabelWithSplit from './SplitOffer';
import FieldInputHints from './FieldInputHints';
import {
  createRecipeWithContent,
  getRecipeItems,
  restoreRecipeSnapshot,
  softDeleteRecipe,
  updateRecipeContent,
  type RecipeContent,
} from './recipesRepo';
import ScreenHeader from '../../components/ui/ScreenHeader';
import Button from '../../components/ui/Button';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { useAutoGrow } from '../../hooks/useAutoGrow';
import { FIELD, LABEL } from '../../components/ui/styles';
import { cx } from '../../components/ui/cx';

function snapshotOf(
  name: string,
  capturedOn: string,
  ingredients: string,
  instructions: string,
  tags: string[],
  prepMinutes: string,
  servings: string,
): string {
  return JSON.stringify([name, capturedOn, ingredients, instructions, tags, prepMinutes, servings]);
}

/**
 * Zachycení nového receptu i editace stávajícího (R-01 až R-03, R-11, R-16).
 * Dvě pole (suroviny / postup) + štítky. Koncept se ukládá průběžně do
 * IndexedDB (SPEC 6.2). Uložit jde kdykoliv, povinný je jen název – ten se
 * v nouzi odvodí z textu.
 */
/** Malé pole (Doba, Porcí pod názvem; Datum pod štítky): popisek a hodnota v jedné plošce. */
const META_FIELD =
  'flex h-10 items-center gap-2 rounded-lg bg-stone-900/[0.06] px-3 ring-brand/50 transition focus-within:ring-2 dark:bg-white/[0.08] dark:ring-brand-light/60';

export default function RecipeEditScreen() {
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(routeId);
  // „+ Nový recept ‚xyz'" z prázdného hledání předvyplní název (kurzor zůstává v Surovinách).
  const [searchParams] = useSearchParams();
  const prefillName = isEdit ? '' : (searchParams.get('nazev') ?? '').trim();

  const loaded = useLiveQuery(async () => {
    if (!routeId) return undefined;
    const recipe = await db.recipes.get(routeId);
    if (!recipe) return { recipe: null, items: [] };
    return { recipe, items: await getRecipeItems(routeId) };
  }, [routeId]);

  const tagSuggestions = useTagSuggestions();

  const [name, setName] = useState(prefillName);
  const [capturedOn, setCapturedOn] = useState(todayIso());
  const [ingredients, setIngredients] = useState('');
  const [instructions, setInstructions] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [prepMinutes, setPrepMinutes] = useState('');
  const [servings, setServings] = useState('');

  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const ingredientsRef = useAutoGrow(ingredients);
  const instructionsRef = useAutoGrow(instructions);
  const ingredientsSplit = useSplitOffer('ingredients', ingredients, setIngredients);
  const instructionsSplit = useSplitOffer('steps', instructions, setInstructions);

  const idRef = useRef<string | null>(routeId ?? null);
  const loadedRef = useRef(!routeId); // nový recept je „načtený" hned
  // Předvyplněný název sám o sobě recept nezakládá – uloží se až s prvním dalším písmenem.
  const lastSaved = useRef(
    prefillName ? snapshotOf(prefillName, todayIso(), '', '', [], '', '') : '',
  );
  /** Stav při otevření úprav – pro „Zahodit změny" (recept i suroviny s napojením). */
  const originalRef = useRef<{ recipe: Recipe; items: RecipeItem[]; snapshot: string } | null>(null);
  /** Po „Zahodit" už nic neukládat (doběhnutý debounce by změny vrátil). */
  const discardedRef = useRef(false);

  // Načtení existujícího receptu do formuláře (jen jednou).
  useEffect(() => {
    if (!routeId || loadedRef.current || !loaded) return;
    loadedRef.current = true;
    const recipe = loaded.recipe;
    if (!recipe) return;
    idRef.current = recipe.id;

    let ingText = loaded.items.map((item) => item.rawText).join('\n');
    const stepText = recipe.instructions ?? '';
    if (!ingText && !stepText && recipe.rawCapture) {
      ingText = recipe.rawCapture; // legacy recept z jednoho pole
    }

    const prepText = recipe.prepMinutes != null ? String(recipe.prepMinutes) : '';
    const servingsText = recipe.servings != null ? String(recipe.servings).replace('.', ',') : '';
    setName(recipe.name);
    setCapturedOn(recipe.capturedOn);
    setIngredients(ingText);
    setInstructions(stepText);
    setTags(recipe.tags);
    setPrepMinutes(prepText);
    setServings(servingsText);
    lastSaved.current = snapshotOf(
      recipe.name,
      recipe.capturedOn,
      ingText,
      stepText,
      recipe.tags,
      prepText,
      servingsText,
    );
    originalRef.current = { recipe, items: loaded.items, snapshot: lastSaved.current };
  }, [routeId, loaded]);

  function buildContent(finalName: string): RecipeContent {
    return {
      name: finalName,
      capturedOn,
      ingredientLines: splitIngredientLines(ingredients),
      instructions: instructions.trim() || null,
      rawCapture: combineRawCapture(ingredients, instructions),
      tags,
      prepMinutes: fieldValue(parsePrepInput(prepMinutes)),
      servings: fieldValue(parseServingsInput(servings)),
    };
  }

  /** Zápisy jdou po sobě – souběžné uložení nového receptu by jinak založilo dva. */
  const persistQueue = useRef<Promise<unknown>>(Promise.resolve());

  /** Bez finalName (průběžné uložení, zavření) se název odvodí stejně jako u Uložit. */
  function persist(finalName?: string): Promise<string> {
    const content = buildContent(finalName ?? fallbackName());
    const run = persistQueue.current.then(async () => {
      if (!idRef.current) {
        idRef.current = await createRecipeWithContent(content);
      } else {
        await updateRecipeContent(idRef.current, content);
      }
      return idRef.current;
    });
    persistQueue.current = run.catch(() => undefined);
    return run;
  }

  const currentSnapshot = snapshotOf(name, capturedOn, ingredients, instructions, tags, prepMinutes, servings);
  const hasContent = name.trim() !== '' || ingredients.trim() !== '' || instructions.trim() !== '';
  // Je co zahodit: u úpravy změna oproti otevření, u nového receptu cokoliv napsaného.
  const canDiscard = originalRef.current
    ? currentSnapshot !== originalRef.current.snapshot
    : !isEdit && (hasContent || idRef.current !== null);

  // Průběžné ukládání konceptu (debounce).
  useEffect(() => {
    if (!loadedRef.current || discardedRef.current) return;
    const snapshot = currentSnapshot;
    if (snapshot === lastSaved.current) return;
    if (!idRef.current && !hasContent) return;

    const timer = setTimeout(() => {
      if (discardedRef.current) return;
      void persist().then(() => {
        lastSaved.current = snapshot;
      });
    }, 500);
    return () => clearTimeout(timer);
    // persist čte aktuální stav ze closure; závislosti jsou samotná pole.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, capturedOn, ingredients, instructions, tags, prepMinutes, servings]);

  // Uložení hned, bez čekání na debounce. Ref drží verzi s aktuálním stavem.
  const flushRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    flushRef.current = () => {
      if (!loadedRef.current || discardedRef.current) return;
      const snapshot = currentSnapshot;
      if (snapshot === lastSaved.current) return;
      if (!idRef.current && !hasContent) return;
      lastSaved.current = snapshot;
      void persist();
    };
  });

  // PWA na pozadí může zemřít dřív, než debounce doběhne → uložit hned. Totéž při odchodu
  // z obrazovky (gesto Zpět), jinak by se poslední napsaná slova ztratila.
  useEffect(() => {
    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') flushRef.current();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      flushRef.current();
    };
  }, []);

  function deriveName(): string {
    const base = splitIngredientLines(ingredients)[0] ?? splitIngredientLines(instructions)[0] ?? '';
    return base.length > 80 ? base.slice(0, 80).trimEnd() : base;
  }

  function fallbackName(): string {
    return name.trim() || deriveName() || 'Bez názvu';
  }

  async function handleSave() {
    const finalName = fallbackName();
    // Beze změny nic neukládat – recept se jinak posune nahoru v řazení „Upravené".
    if (idRef.current && finalName === name && currentSnapshot === lastSaved.current) {
      navigate(`/recept/${idRef.current}`, { replace: true });
      return;
    }
    if (finalName !== name) setName(finalName);
    const id = await persist(finalName);
    lastSaved.current = snapshotOf(finalName, capturedOn, ingredients, instructions, tags, prepMinutes, servings);
    navigate(`/recept/${id}`, { replace: true });
  }

  async function handleClose() {
    if (!idRef.current && currentSnapshot === lastSaved.current) {
      navigate('/', { replace: true });
      return;
    }
    if (idRef.current && currentSnapshot === lastSaved.current) {
      navigate(isEdit ? `/recept/${idRef.current}` : '/', { replace: true });
      return;
    }
    if (idRef.current || hasContent) {
      lastSaved.current = currentSnapshot;
      const id = await persist();
      navigate(isEdit ? `/recept/${id}` : '/', { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  }

  /** Úprava: recept zpět do stavu při otevření. Nový recept: do koše (jde obnovit). */
  async function handleDiscard() {
    discardedRef.current = true;
    setConfirmDiscard(false);
    await persistQueue.current; // rozběhnutý zápis nesmí doběhnout až po zahození
    const original = originalRef.current;
    if (original) {
      await restoreRecipeSnapshot(original.recipe, original.items);
      navigate(`/recept/${original.recipe.id}`, { replace: true });
      return;
    }
    if (idRef.current) await softDeleteRecipe(idRef.current);
    navigate('/', { replace: true });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <ScreenHeader
        variant="stack"
        width="narrow"
        closeIcon
        onBack={() => void handleClose()}
        title={isEdit ? 'Upravit recept' : 'Nový recept'}
        actions={
          <>
            {canDiscard ? (
              <Button role="ghost" onClick={() => setConfirmDiscard(true)}>
                Zahodit
              </Button>
            ) : null}
            <Button role="primary" onClick={() => void handleSave()}>
              Uložit
            </Button>
          </>
        }
      />

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-3">
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            // Enter v názvu = rovnou psát suroviny (rychlé zachycení).
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              ingredientsRef.current?.focus();
            }
          }}
          enterKeyHint="next"
          placeholder="Název receptu"
          className="w-full border-b border-stone-200 bg-transparent py-2 text-2xl font-bold tracking-tight outline-none placeholder:font-semibold placeholder:text-stone-500 focus:border-brand dark:border-stone-700 dark:placeholder:text-stone-400 dark:focus:border-brand-light"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-stone-600 dark:text-stone-400">
          <span className={META_FIELD}>
            <label htmlFor="prep">Doba</label>
            <input
              id="prep"
              value={prepMinutes}
              onChange={(event) => setPrepMinutes(event.target.value)}
              onBlur={() => setPrepMinutes((text) => normalizedPrepText(text))}
              inputMode="numeric"
              placeholder="—"
              className="h-full w-14 bg-transparent text-right font-medium tabular-nums text-stone-900 outline-none placeholder:text-stone-500 dark:text-stone-100 dark:placeholder:text-stone-400"
            />
            <span>min</span>
          </span>
          <span className={META_FIELD}>
            <label htmlFor="servings">Porcí</label>
            <input
              id="servings"
              value={servings}
              onChange={(event) => setServings(event.target.value)}
              inputMode="decimal"
              placeholder="—"
              className="h-full w-10 bg-transparent text-right font-medium tabular-nums text-stone-900 outline-none placeholder:text-stone-500 dark:text-stone-100 dark:placeholder:text-stone-400"
            />
          </span>
        </div>
        <FieldInputHints prep={prepMinutes} servings={servings} />

        <FieldLabelWithSplit splitLabel={ingredientsSplit.label} onSplit={ingredientsSplit.apply}>
          Suroviny
        </FieldLabelWithSplit>
        <textarea
          ref={ingredientsRef}
          value={ingredients}
          onChange={(event) => {
            ingredientsSplit.noteEdit();
            setIngredients(event.target.value);
          }}
          autoFocus={!isEdit}
          placeholder={
            'jedna surovina na řádek…\n\n# Na těsto (nadpis sekce)\n800 g brambor\n2 vejce\n100 g hladké mouky'
          }
          className={cx(FIELD, 'min-h-[20dvh] resize-none overflow-hidden p-4 text-[17px] leading-relaxed')}
        />

        <FieldLabelWithSplit splitLabel={instructionsSplit.label} onSplit={instructionsSplit.apply}>
          Postup
        </FieldLabelWithSplit>
        <textarea
          ref={instructionsRef}
          value={instructions}
          onChange={(event) => {
            instructionsSplit.noteEdit();
            setInstructions(event.target.value);
          }}
          placeholder={'jeden krok na řádek…\n\nBrambory nastrouhat najemno.\nOsmažit na sádle na prudkém ohni.'}
          className={cx(FIELD, 'min-h-[22dvh] resize-none overflow-hidden p-4 text-[17px] leading-relaxed')}
        />

        <label className={cx(LABEL, 'mt-4')}>Štítky</label>
        <div className="mt-1.5">
          <TagInput value={tags} onChange={setTags} suggestions={tagSuggestions} />
        </div>

        {/* Datum se při zachycení skoro nemění – stojí až za vším, co se diktuje. */}
        <div className="mt-4 flex text-sm text-stone-600 dark:text-stone-400">
          <span className={META_FIELD}>
            <label htmlFor="capturedOn">Datum</label>
            <input
              id="capturedOn"
              type="date"
              value={capturedOn}
              onChange={(event) => setCapturedOn(event.target.value)}
              className="bg-transparent font-medium text-stone-900 outline-none dark:text-stone-100"
            />
          </span>
        </div>

        <p className="py-3 text-center text-xs text-stone-600 dark:text-stone-400">
          Ukládá se průběžně. Uložit jde kdykoliv, obě pole jsou nepovinná.
        </p>
      </div>

      <ConfirmDialog
        open={confirmDiscard}
        title={isEdit ? 'Zahodit změny?' : 'Zahodit recept?'}
        confirmLabel="Zahodit"
        confirmRole="destructive"
        onConfirm={() => void handleDiscard()}
        onCancel={() => setConfirmDiscard(false)}
      >
        {isEdit ? 'Recept zůstane, jak byl před úpravou.' : 'Recept se přesune do koše.'}
      </ConfirmDialog>
    </div>
  );
}
