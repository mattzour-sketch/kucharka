# Návrh: Rozložení pro široké okno (desktop PWA)

## Co řešíme

Spec: `docs/specs/desktop-rozlozeni.md` (včetně Rozhodnutí 2026-12-17: manifest se nemění,
sloupec surovin je sticky) a rozšíření schválené 2026-12-18 (dvousloupcové Vaření, výška hlavní
fotky `min(400px, 40vh)`). Od šířky okna 1024 px (`lg`) chceme boční panel místo spodní lišty,
detail receptu i režim Vaření ve dvou sloupcích a skok do hledání klávesou `/`. Pod 1024 px se nic
nemění.

## Výchozí stav (ověřeno v kódu)

- `src/components/TabLayout.tsx` – wrapper `min-h-dvh pb-16`, `<nav>` `fixed inset-x-0 bottom-0 z-20`,
  vnitřek `mx-auto flex max-w-md`, `NavLink` `flex-1` s pilulkou `h-8 w-16`. Exportuje `TAB_PATHS`.
- `src/features/recipes/CookingTimers.tsx` (`TimerDock`) – `fixed inset-x-0 z-30`, na `TAB_PATHS`
  třída `bottom-16`, jinak `bottom-0`. Hlásí `setBottomInset(innerHeight - section.top)`
  přes ResizeObserver + `resize` + změnu `pathname`. Neviditelný klon seznamu drží místo pod obsahem.
- `src/components/UndoProvider.tsx` – `BASE_BOTTOM_PX = 80` platí **na všech obrazovkách**
  (i bez lišty), `bottom = max(80, inset + 8)` jde inline stylem. Lišta je `fixed inset-x-0 z-50`.
  `UndoProvider` je uvnitř `BrowserRouter`, takže `useLocation` v něm jde použít.
- `src/components/ui/layout.ts` – tokeny `SCREEN_WIDTH.wide` (`max-w-5xl`) a `narrow` (`max-w-2xl`).
  `ScreenHeader` je `sticky top-0 z-10`; varianta `stack` je vysoká 61 px (`py-2.5` + `min-h-10` + border).
- `RecipeDetailScreen.tsx` – `main` má natvrdo `mx-auto max-w-2xl` (ne token). Pořadí: název,
  metadata, fotky, [kalorie], [Suroviny], [Postup], [legacy], [prázdný], Poznámky, Historie,
  fotka/Sdílet/Duplikovat/Do nákupu, Smazat. `hasIngredients = items.length > 0`,
  `hasSteps = instructions.trim() !== ''`. Hero fotka `aspect-[16/10] sm:aspect-[21/9] w-full`.
- `CookingModeScreen.tsx` – hlavička `stack` s titulkem (stejných 61 px), `main` natvrdo `max-w-2xl`.
  Stav záložky `tab: 'ingredients' | 'steps'` je jen React stav (není v uloženém sezení);
  `hasTabs = items.length > 0 && steps.length > 0` (`steps = cookingSteps(instructions)`).
  Sekce Suroviny a Postup se dnes vykreslují **podmíněně** (`shownTab === …`), takže neaktivní
  v DOM vůbec není. Při `hasTabs` chybí nadpisy `h2` (počty jsou v záložkách) a pod surovinami je
  „Na postup →" (`hasTabs && allIngredientsChecked`). `revealNextStep` hledá `#step-N` a scrolluje,
  když je krok mimo pás `120 px … innerHeight − 80 px`. Úprava množství a náhrada jsou inline pod
  řádkem suroviny; `FoodPicker` je `fixed inset-0` překryv (sloupec ho neomezuje).
- `RecipeListScreen.tsx` – `SearchField` je v `below` hlavičky jen při `recipes.length > 0`.
  `SearchField` nemá ref na `<input>`. Mřížka `lg:grid-cols-3` je podle **viewportu**, ne kontejneru.
- Tailwind 3.4 (arbitrary values i `max()` fungují), žádný `matchMedia` pro šířku v projektu.
- `ConfirmDialog` je `fixed z-50`, prohlížeč fotky `z-40` – oba nad lištou `z-20`, platí i pro panel.

## Zvažované varianty

### Přepínání lišta / panel

| Varianta | Pro | Proti |
|---|---|---|
| A. Jeden `<nav>`, tvar mění `lg:` třídy (čisté CSS) | Jedna sada odkazů v DOM (Tab i čtečka vidí jednu navigaci), přepnutí při tažení okna bez rerenderu, nic se neztratí, žádný JS | Delší řetězce tříd na jednom prvku |
| B. Dva `<nav>` (`lg:hidden` / `hidden lg:flex`) | Každá varianta čitelná zvlášť | Duplicitní markup položek a indikátoru zálohy, dva landmarky v DOM |
| C. JS `useMediaQuery` (`matchMedia('(min-width:1024px)')`) | Jednoduché podmínky v JSX | Rerender stromu při přechodu, riziko bliknutí při startu, další hook; spec to nepotřebuje |

### Plovoucí lišty (časovače, Vrátit zpět)

| Varianta | Pro | Proti |
|---|---|---|
| A. Třídy `lg:` podle `isTab` + CSS proměnná pro inset (`bottom-[max(80px,var(--undo-inset))] lg:bottom-[max(12px,…)]`) | Čisté CSS, JS ví jen cestu (už dnes), breakpoint řeší prohlížeč | Arbitrary třídy s `max()` jsou méně čitelné |
| B. JS media query a výpočet `bottom` v Reactu | Vše v jednom výrazu | Zavádí `matchMedia` jen kvůli tomu, nutný listener |

### Sticky sloupec surovin

| Varianta | Pro | Proti |
|---|---|---|
| A. Vždy `lg:sticky lg:top-20` | Nulový JS | Seznam vyšší než okno se ořízne – spodek je vidět až na konci postupu. Porušuje AC „nic se neořízne" |
| B. `sticky` + `max-h` + vlastní scroll sloupce | Čisté CSS | Spec chce rolování se stránkou, ne vnořený scroll |
| C. Sticky jen když sloupec se vejde do okna (ResizeObserver, rozhodnutí čistou funkcí) | Splní obě AC, pravidlo je testovatelné v `src/lib/` | Malý hook s měřením |

### Schování přepínače ve Vaření (≥ 1024 px)

| Varianta | Pro | Proti |
|---|---|---|
| A. Při `hasTabs` vykreslit **obě** sekce vždy; neaktivní má `hidden lg:block`, přepínač a „Na postup →" `lg:hidden`, nadpisy s počty `hidden lg:flex` | Čisté CSS, stav `tab` se při změně šířky nikdy neresetuje, pod 1024 px se vrátí naposledy vybraná záložka (AC) | Na mobilu je v DOM i neaktivní sekce (skrytá `display:none`) – vizuálně shodné, ale DOM se mění |
| B. JS media query, při `lg` ignorovat `tab` | DOM na mobilu přesně jako dnes | Zavádí `matchMedia` + listener, rerender při přechodu; to, co CSS umí samo |

Volím A. Skrytý prvek (`display:none`) není ve stromu přístupnosti ani v pořadí Tabu, takže čtečka
i klávesnice na mobilu vidí totéž co dnes.

### Detekce dvou sloupců / zkratky `/`

Rozhodnutí „split vs. single" i „má `/` skočit do hledání" jsou podmínky nad daty / událostí –
patří do `src/lib/` jako čisté funkce s testy, komponenta je jen použije.

## Zvolené řešení

- **Navigace: A (jeden `<nav>`, čisté CSS).** Pod `lg` jsou dnešní třídy beze změny, všechno nové
  je za prefixem `lg:`. Tím je mobil chráněný konstrukcí, ne disciplínou.
- **Plovoucí lišty: A.** Komponenty už znají `pathname`; o šířce rozhoduje CSS.
- **Sticky: C.** Sticky třídy se přidají jen když `canStickColumn(...)` vrátí true; pod `lg` se
  sticky neuplatní vůbec (třídy mají prefix `lg:`), takže měření na mobilu nic nemění.
- **Šířka detailu:** nový token `SCREEN_WIDTH.split = 'max-w-2xl lg:max-w-5xl'` – hlavička i `main`
  ho sdílejí, jako dnes `narrow`.
- **Vaření:** stejný vzor jako detail – `splitLayout()`, `SCREEN_WIDTH.split`, `useStickyFit`,
  stejný sticky `top` (hlavička Vaření je tatáž `ScreenHeader stack`, 61 px). Přepínání záložek
  řeší CSS (varianta A výše); stav sezení i chování odškrtávání se nedotkne.
- **Hlavní fotka:** `lg:max-h-[min(400px,40vh)]` na hero tlačítku detailu, při jednom i dvou sloupcích.
- **Zkratka `/`:** čistá funkce `isSearchShortcut(event)` + hook `useSearchShortcut(inputRef)`
  na `window` `keydown`; `SearchField` dostane volitelný `inputRef`.

Co obětujeme: na `lg` zůstává na obrazovkách **bez** panelu (detail, formuláře) rezerva 80 px pod
„Vrátit zpět" jako dnes – spec ji mění jen na obrazovkách s panelem. Jednoduchost hodnoty
`top` pro sticky (pevných 80 px místo měření hlavičky).

## Dopad na kód

- `src/components/ui/layout.ts`
  - `SCREEN_WIDTH.split: 'max-w-2xl lg:max-w-5xl'` (detail se suroviny i postupem).
  - `TAB_RAIL` – literály tříd pro šířku panelu na jednom místě, ať se `w-20`/`pl-20`/`left-20`
    nerozjedou: `{ width: 'lg:w-20', contentPad: 'lg:pl-20', floatLeft: 'lg:left-20' }`.
    (Tailwind skenuje `src/**/*.ts`, plné literály se vygenerují.)
  - `DETAIL_STICKY_TOP_PX = 80` + třída `'lg:top-20'` vedle sebe (hlavička `stack` má 61 px, zbytek je mezera).
- `src/components/TabLayout.tsx`
  - wrapper: `min-h-dvh pb-16 lg:pb-0` + `TAB_RAIL.contentPad`.
  - `<nav>`: přidat `aria-label="Navigace"`; k dnešním třídám `lg:inset-x-auto lg:inset-y-0 lg:left-0`
    + `TAB_RAIL.width` + `lg:border-t-0 lg:border-r` (stejná barva `stone-200/80` / `dark:stone-800`,
    stejné pozadí `bg-white/95 dark:bg-stone-950/95`).
  - vnitřní `div`: `lg:mx-0 lg:max-w-none lg:flex-col lg:gap-2 lg:pt-3`.
  - `NavLink`: `lg:flex-none lg:py-2` (cíl ~56 px vysoký, 80 px široký ≥ 40 px). Pilulka, ikona,
    jantarová tečka i `sr-only` text beze změny.
  - `TAB_PATHS` zůstává exportem odsud.
- `src/features/recipes/CookingTimers.tsx` (`TimerDock`)
  - na `aboveTabs`: `bottom-16 lg:bottom-0` + `TAB_RAIL.floatLeft` (dock nepřekryje panel,
    seznam `max-w-2xl mx-auto` se vycentruje ve zbylé ploše). Mimo tab obrazovky beze změny.
  - měření insetu: stávající listener `resize` při přechodu přes 1024 px přepočítá – nic nového.
- `src/components/UndoProvider.tsx`
  - `useLocation()` + `TAB_PATHS.includes(pathname)`.
  - místo `style={{ bottom }}` nastavit CSS proměnnou `style={{ '--undo-inset': \`${bottomInset + INSET_GAP_PX}px\` }}`
    (typ `CSSProperties & Record<'--undo-inset', string>`, bez `any`) a třídy:
    vždy `bottom-[max(80px,var(--undo-inset))]` (= dnešní `max(BASE_BOTTOM_PX, inset+8)`);
    na tab cestě navíc `lg:bottom-[max(12px,var(--undo-inset))]` + `TAB_RAIL.floatLeft`.
  - `BASE_BOTTOM_PX` zůstane jako komentovaná konstanta jen pokud ji jde držet v literálu; jinak
    komentář u třídy („80 px = výška spodní lišty + mezera"). Hodnota se nesmí měnit (mobil).
- `src/components/ui/ScreenHeader.tsx` – beze změny (bere `ScreenWidth`, nový klíč projde typem).
- `src/features/recipes/RecipeDetailScreen.tsx`
  - `const layout = splitLayout({ ingredientCount: items.length, stepCount: steps.length })`
    (`steps = cookingSteps(recipe.instructions)` už v komponentě je; prázdné/mezerové instrukce
    dají 0 kroků, tedy totéž co dnešní `hasSteps`).
  - hlavička `width={layout === 'split' ? 'split' : 'narrow'}`; `main` `cx('mx-auto px-4 py-4', SCREEN_WIDTH[...])`
    místo natvrdo `max-w-2xl` (i ve stavu Loading a `NotFound` – tam zůstane `narrow`).
  - sekce Kalorie + Suroviny obalit do `<div ref={ingredientsRef}>` (levý sloupec), Postup do
    druhého `<div>`; obal obou: při split `lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-x-10`.
    Při single se obaly vykreslí bez tříd (DOM jinak stejný, mobil se vizuálně nemění).
  - v pravém sloupci `lg:mt-0` u sekce Postup (dnes `mt-8`) a u Surovin první sekce `lg:mt-5` jak je;
    ověřit, že horní hrany sloupců lícují (Kalorie mají `mt-5`, Postup by měl dostat `lg:mt-5`).
  - sticky: `const stick = useStickyFit(ingredientsRef, DETAIL_STICKY_TOP_PX, layout === 'split')`;
    když `stick`, levý obal dostane `lg:sticky lg:top-20`.
  - hero fotka v `PhotoThumb` (jen větev `hero`): přidat `lg:max-h-[min(400px,40vh)]`. Šířka je
    `w-full` (určená), `aspect-ratio` dá výšku a `max-height` ji ořízne; `img` má `object-cover`,
    takže se fotka ořízne, nedeformuje. Klik na celou obrazovku beze změny. Pod `lg` nic (poměr
    `16/10`, od `sm` `21/9`). Platí pro jedno- i dvousloupcový detail.
  - pořadí sekcí v DOM se nemění (čtečka i mobil čtou stejně).
- `src/features/recipes/CookingModeScreen.tsx` (jen rozložení, žádná logika sezení)
  - `const layout = splitLayout({ ingredientCount: items.length, stepCount: steps.length })`;
    `layout === 'split'` je totéž co dnešní `hasTabs` – `hasTabs` z ní odvodit, ať je pravidlo jedno.
  - hlavička `width={split ? 'split' : 'narrow'}`, `main` přes `SCREEN_WIDTH[...]` (stav načítání
    a „nenalezeno" zůstává `narrow`).
  - karta posledního vaření/poznámek, „Rozdělané vaření" a „Hotovo N %" zůstávají nad mřížkou;
    `AdhocTimerForm`, „Uložit do historie" a zbytek pod ní. Pořadí v DOM se nemění.
  - přepínač (`role="tablist"`): přidat `lg:hidden`. Stav `tab` a `setTab` beze změny.
  - obal mřížky kolem sekcí Suroviny + Postup: při split stejné třídy jako detail
    (`lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-x-10`).
  - podmínka vykreslení: místo `shownTab === 'ingredients' && items.length > 0` vykreslit sekci
    vždy, když `items.length > 0`; při split a `tab !== 'ingredients'` dostane `hidden lg:block`.
    Totéž pro Postup (`steps.length > 0`, při split a `tab !== 'steps'` → `hidden lg:block`).
    Mimo split se nic nemění (žádná záložka, jedna sekce = jako dnes).
  - nadpisy: dnes při `hasTabs` chybí. Při split přidat `h2` „Suroviny {checked}/{units}" a
    „Postup {done}/{steps}" s `hidden lg:flex` (počet `text-sm tabular-nums` jako v záložce);
    řádek s `ServingsStepper` při split `justify-end lg:justify-between`. Mimo split beze změny.
  - „Na postup →": přidat `lg:hidden` (podmínka `hasTabs && allIngredientsChecked` zůstává).
  - sticky: `ref` na sekci Suroviny, `useStickyFit(ref, DETAIL_STICKY_TOP_PX, split)` → `lg:sticky lg:top-20`.
    ResizeObserver zachytí i rozbalení úpravy množství / náhrady (sloupec se může přepnout ze
    sticky na rolující, viz Rizika).
  - `revealNextStep` beze změny: na `lg` je postup vždy vidět, práh 120 px je pod sticky hlavičkou
    (61 px) – funguje stejně. Na mobilu se kroky odškrtávají jen na viditelné záložce.
  - šířka sloupce surovin při 1024 px je ~370 px (stejně jako telefon), takže inline úprava
    množství a náhrada (navržené pro 360–430 px) se vejdou bez zásahu; řádky 56 px a písmo
    `text-lg` zůstávají.
- `src/features/recipes/RecipeListScreen.tsx` – `const searchRef = useRef<HTMLInputElement>(null)`,
  `useSearchShortcut(searchRef)`, `<SearchField inputRef={searchRef} …/>`.
- `src/components/ui/SearchField.tsx` – volitelný prop `inputRef?: Ref<HTMLInputElement>` předaný
  na `<input>`; `aria-keyshortcuts` jen když je ref zadaný (Potraviny zkratku nemají). Bez nového
  viditelného textu.

### Nové soubory

- `src/lib/splitLayout.ts` + `splitLayout.test.ts` – `splitLayout({ ingredientCount, stepCount }): 'split' | 'single'`
  (split jen když obojí > 0); `canStickColumn({ columnHeight, viewportHeight, topOffset }): boolean`
  (`columnHeight + topOffset <= viewportHeight`). Používá ji detail i Vaření, aby se pravidlo
  „kdy dva sloupce" nerozjelo. (Dřív v návrhu `detailLayout`; přejmenováno, protože slouží oběma.)
- `src/lib/shortcuts.ts` + `shortcuts.test.ts` – `isSearchShortcut(e: ShortcutEventLike): boolean`,
  kde `ShortcutEventLike = { key; ctrlKey; metaKey; altKey; isComposing; defaultPrevented; target: { tagName?: string; isContentEditable?: boolean } | null }`.
  True jen pro `key === '/'`, bez Ctrl/Meta/Alt (Shift povolen – na české klávesnici je `/` přes Shift),
  ne při `isComposing`/`defaultPrevented`, a cíl není `INPUT`/`TEXTAREA`/`SELECT` ani `isContentEditable`.
- `src/hooks/useSearchShortcut.ts` – `keydown` na `window`; když `isSearchShortcut(e)` a
  `ref.current` existuje → `preventDefault()` + `ref.current.focus()`. Bez ref (prázdný seznam) nic.
- `src/hooks/useStickyFit.ts` – ResizeObserver na sloupec + `resize` okna; vrací
  `canStickColumn(...)`. Při `enabled === false` vrací false a nic neměří.

## Změny datového modelu

Žádné. Dexie schéma (`src/db/index.ts`), formát zálohy, tvar uloženého sezení vaření
(`CookSessionState` / `cookSessionRepo.ts` – stav záložky v něm není a nepřibude) ani
`vite.config.ts` (manifest, `orientation: 'portrait'`) se nemění. Žádná nová závislost, žádný localStorage.

## Plán implementace

1. **Čisté funkce + testy.** `src/lib/splitLayout.ts`, `src/lib/shortcuts.ts` a testy:
   split/single pro (obojí, jen suroviny, jen postup, nic); v detailu ověřit, že
   `cookingSteps('  \n ')` dá 0 kroků (stejně jako dnešní `hasSteps`);
   `canStickColumn` na hraně (rovno = true, o 1 px víc = false);
   `isSearchShortcut` pro `/` na `BODY`, `/` v `INPUT`/`TEXTAREA`/`SELECT`/contenteditable,
   s Ctrl/Meta/Alt, s Shift, `isComposing`, `target: null`, jiná klávesa.
   *Hotovo:* `npx vitest run src/lib/splitLayout.test.ts src/lib/shortcuts.test.ts` zelené.
2. **Tokeny.** `layout.ts`: `SCREEN_WIDTH.split`, `TAB_RAIL`, `DETAIL_STICKY_TOP_PX`.
   *Hotovo:* `npm run lint` prochází, aplikace beze změny vzhledu.
3. **Boční panel.** `TabLayout.tsx` podle „Dopad na kód".
   *Hotovo:* ručně při 390, 800, 1024, 1280 px: pod 1024 lišta jako dřív; od 1024 panel vlevo,
   aktivní položka s pilulkou (světlý i tmavý), tečka zálohy, Tab + Enter, Recepty mají při
   1280 px 3 sloupce, tažení okna přes 1024 nezahodí text v hledání.
4. **Plovoucí lišty.** `CookingTimers.tsx` a `UndoProvider.tsx`.
   *Hotovo:* na Receptech při 1280 px spustit časovač (z detailu, pak zpět) – dock dole, vpravo od
   panelu; smazat recept → „Vrátit zpět" u spodku (bez 80 px) a nad dockem, když běží. Při 390 px
   stejné pozice jako před změnou (porovnat screenshot).
5. **Detail ve dvou sloupcích.** `RecipeDetailScreen.tsx` (layout, šířkový token, obaly, hero
   `lg:max-h-[min(400px,40vh)]`), zatím bez sticky.
   *Hotovo:* 1280 px: recept se surovinami i postupem má 2 sloupce, hlavička stejně široká jako
   obsah; recept jen se surovinami / jen s postupem / se starým textem / prázdný je `max-w-2xl`;
   změna porcí přepočítá; 390 px beze změny.
6. **Sticky sloupec.** `useStickyFit.ts` + napojení v detailu (Vaření ho převezme v kroku 8).
   *Hotovo:* dlouhý postup – suroviny drží pod hlavičkou; okno ~600 px vysoké a dlouhý seznam
   surovin – sloupec roluje se stránkou, nic se neořízne; recept se sekcemi surovin OK.
7. **Fotka – ověření výšky.** Bez další změny kódu (třída je v kroku 5).
   *Hotovo:* 1920 × 1080: fotka ≤ 400 px; 1366 × 768 v nainstalované PWA: po otevření
   dvousloupcového detailu s fotkou (jednořádkový název, jeden řádek metadat) jsou bez rolování vidět
   nadpisy Suroviny a Postup, první surovina i první krok; okno ~500 px vysoké: fotka nízká, klikací;
   portrétní fotka oříznutá, ne deformovaná; 390 px: fotka jako dřív.
8. **Vaření ve dvou sloupcích.** `CookingModeScreen.tsx` podle „Dopad na kód" (šířka, mřížka, obě
   sekce s `hidden lg:block`, `lg:hidden` u přepínače a „Na postup →", nadpisy s počty, sticky).
   *Hotovo:* 1280 px: bez přepínače, Suroviny vlevo (sticky) a Postup vpravo s počty `x/y`;
   odškrtnutí, vypnutí, úprava množství, náhrada, porce, časovač z kroku i „Uložit do historie"
   fungují; po odškrtnutí všech surovin žádné „Na postup →"; v DevTools → Application → IndexedDB
   je záznam `cookSessions` stejného tvaru jako před změnou. Tažením okna 1280 → 800 → 1280 se nic
   neztratí a pod 1024 se ukáže naposledy vybraná záložka. 1024–1279 px: řádky 56 px, písmo beze
   změny. 390 px: přepínač i „Na postup →" jako dřív (screenshot před/po). Recept jen se surovinami
   / jen s postupem: jeden sloupec, `max-w-2xl`.
9. **Zkratka `/`.** `SearchField.tsx` (`inputRef`), `useSearchShortcut.ts`, `RecipeListScreen.tsx`.
   *Hotovo:* `/` na Receptech zaměří hledání bez vloženého znaku; `/` v hledání se vloží; na
   prázdném seznamu nic, žádná chyba v konzoli; Potraviny beze změny.
10. **Dokumentace.**
   - `docs/design/vizual-2026-11.md`: v „Odloženo" smazat řádek „Desktop: spodní lišta jako boční
     panel vlevo."; do pravidel přidat jednu odrážku „**Široké okno (≥ 1024 px)**: navigace je
     úzký panel vlevo (stejné položky a barvy jako spodní lišta); detail i Vaření se surovinami
     i postupem jsou dvousloupcové, suroviny sticky, ve Vaření bez přepínače záložek; hlavní fotka
     nejvýš `min(400px, 40vh)`. Pod 1024 px platí mobilní rozložení. Viz `desktop-rozlozeni.md`."
   - `docs/specs/use-cases-navrhy.md`, sekce „Jak dál": z věty „Odložené zůstává vlastní písmo, boční
     panel na desktopu a hustší řádkový seznam Potravin" vypustit boční panel a doplnit krátkou
     větu „Rozložení pro široké okno je hotové (`docs/specs/desktop-rozlozeni.md`)." – dává smysl,
     protože je to jediné místo backlogu, které bod vede jako odložený.
   - CLAUDE.md (sekce Architektura, „Věci rozprostřené přes víc souborů"): jedna odrážka – šířka
     panelu je `TAB_RAIL` v `layout.ts` a používají ji `TabLayout`, `TimerDock`, `UndoProvider`.
     (Změnu CLAUDE.md jen se souhlasem Martina.)
   *Hotovo:* `npm run lint` a `npm run test` zelené, `git diff package.json src/db vite.config.ts src/features/recipes/cookSessionRepo.ts src/features/backup` prázdný.

## Rizika a co může selhat

- **Mobilní regrese** – hlavní riziko. Pojistka: všechny nové třídy mají prefix `lg:`; výjimka je
  přepis inline `bottom` u „Vrátit zpět" na CSS proměnnou + `bottom-[max(80px,…)]`. Ověřit
  screenshotem při 390 px s běžícím časovačem i bez něj.
- **Arbitrary třída s `max()` a `var()`** – Tailwind 3.4 ji vygeneruje, ale překlep se projeví jen
  tichým chyběním třídy. Ověřit v DevTools, že pravidlo existuje.
- **Výška hlavičky natvrdo (80 px)** – když se `ScreenHeader stack` zvětší, sticky sloupec vjede
  pod hlavičku. Konstanta je u tokenů v `layout.ts` s komentářem.
- **Dock časovačů překryje spodek sticky sloupce** – `canStickColumn` počítá jen s výškou okna,
  ne s dockem. Při několika časovačích může spodní surovina zůstat pod dockem, dokud se nedoroluje
  na konec postupu. Přijatelné pro první krok; kdyby vadilo, `UndoContext` umí inset už dnes
  přijímat – stačí ho vystavit i ke čtení a přičíst.
- **`lg:grid-cols-3` je podle viewportu** – při 1024 px je obsah jen 944 px (1024 − 80 panel), karty
  budou užší (~300 px). Spec chce 3 sloupce při 1280 px, to platí; při 1024 je to ještě únosné.
  Kdyby ne, `lg:grid-cols-2 xl:grid-cols-3` je samostatná drobnost.
- **Zkratka a dialogy** – na Receptech dnes není otevřitelný modal, takže `/` nemůže skočit za
  dialog. Kdyby přibyl, hook musí kontrolovat i otevřený dialog.
- **Fokus po přepnutí přes breakpoint** – protože `<nav>` je jeden prvek, fokus na položce zůstane.

- **Vaření: DOM na mobilu se mění** – neaktivní sekce je nově v DOM (skrytá). Vizuálně i pro
  čtečku shodné, ale dvojí render postupu/surovin (včetně `StepTimerButton`) je navíc. Pro desítky
  řádků zanedbatelné. Ověřit screenshotem při 390 px na obou záložkách.
- **Vaření: dvojí podmínka `hasTabs`** – kdyby se `hasTabs` a `split` rozešly, ukázal by se přepínač
  i dva sloupce. Pojistka: `hasTabs` odvodit ze `splitLayout()`.
- **Vaření: sticky sloupec „skáče"** – rozbalení úpravy množství nebo náhrady zvětší sloupec; když
  přeroste okno, `useStickyFit` vypne sticky a sloupec se posune se stránkou. Funkčně správné (nic
  se neořízne), vizuálně trhnutí. Přijatelné; zmírnit lze jen složitějším měřením.
- **Fotka a 1366 × 768** – rozpočet výšky je těsný: hlavička 61 + název/metadata ~90 + fotka 307
  (40vh) + řádek náhledů/„Přidat fotku" ~48 + kalorie ~60–80 + nadpis Suroviny ~50 + první surovina
  ~44 ≈ 680–700 px proti ~735 px vnitřní výšky PWA okna (titulek okna Windows ~32 px). S kompaktními
  kaloriemi na dva řádky nebo zalomenými metadaty to přeteče. Ověřit v kroku 7; kdyby nestačilo,
  snížit na `35vh` – to je změna AC, ne implementace, takže by šla přes Martina.
- **`vh` v nainstalované PWA** – na desktopu je `vh` = vnitřní výška okna, OK. Na dotykovém tabletu
  ≥ 1024 px se `vh` může lišit o lištu prohlížeče; spec chce `40vh`, nechávám.

## Co tento návrh vědomě neřeší

- Panel na obrazovkách mimo `TabLayout`; master–detail; změny formulářů, Vaření, Nákupu, Víc,
  Statistik a Koše; hustší seznam Potravin; další zkratky; hover/drag & drop.
- Rezervu 80 px pod „Vrátit zpět" na obrazovkách bez lišty (i na desktopu) – zůstává jako dnes.
- Manifest (`orientation: 'portrait'` zůstává podle Rozhodnutí 1).
- Ve Vaření nic kromě rozložení: wake lock, písmo, ovládání, odškrtávání, časovače, ukládání.
- Testy komponent (projekt je nemá); vizuální stránka se ověřuje ručně podle kroků plánu.
