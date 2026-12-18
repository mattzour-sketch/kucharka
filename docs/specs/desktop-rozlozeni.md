# Rozložení pro široké okno (desktop PWA)

## Kontext

Martin si kuchařku nainstaloval jako PWA z Edge na Windows. Na monitoru vypadá jako roztažený
mobil:

- **Spodní lišta** (`src/components/TabLayout.tsx`) se táhne přes celou šířku okna, ale tři
  položky jsou stažené do `max-w-md` (448 px) uprostřed. Na 1920 px je to malý ostrůvek dole
  uprostřed, daleko od obsahu i od myši.
- **Detail receptu** (`RecipeDetailScreen`) je jeden sloupec `max-w-2xl` (672 px). Suroviny a
  postup jsou pod sebou, takže při vaření z PC se mezi nimi musí rolovat. Po stranách zůstává
  prázdné místo.
- **Režim Vaření** (`CookingModeScreen`) je taky jeden sloupec `max-w-2xl`. Suroviny a postup
  jsou na dvou záložkách (přepínač Suroviny / Postup), takže na monitoru je vidět vždycky jen
  jedna polovina receptu, i když je místa dost na obě.
- **Manifest** (`vite.config.ts`) má `orientation: 'portrait'`. Na desktopu se ignoruje, a podle
  rozhodnutí Martina zůstává (viz Rozhodnutí).

Co už dnes na širokém okně funguje (není potřeba měnit): seznam Receptů a Potravin
mají šířku `wide` (`max-w-5xl`) a mřížku 1 / 2 / 3 sloupce (`sm` / `lg`). Formuláře (Nový
recept, Upravit, Vložit), Kalorie, Nákup, Víc, Statistiky a Koš jsou jednosloupcové
`max-w-2xl`. Na čtení a vyplňování je to rozumná šířka.

V `docs/design/vizual-2026-11.md` je pod „Odloženo" bod „Desktop: spodní lišta jako boční
panel vlevo". Tato spec ho otevírá. Rozsah je záměrně malý, aby šel udělat jednou změnou.

**Breakpoint:** „široké okno" = šířka viewportu **≥ 1024 px** (Tailwind `lg`). Pod ní se nic
nemění. Mobil (360–430 px, SPEC NF-5), mobil na šířku i tablet do 1023 px vypadají stejně jako dnes.

Rozhraní: appka má jediné rozhraní, webovou PWA. Stejné chování platí v prohlížeči i v
nainstalované PWA. Rozhoduje šířka okna, ne typ zařízení.

## User stories

- Jako Martin u PC chci mít přepínání Recepty / Potraviny / Víc u levého okraje, kde začíná
  obsah, abych nemusel jezdit myší doprostřed spodku obrazovky.
- Jako Martin, který si recept prohlíží na monitoru, chci vidět suroviny a postup vedle sebe,
  abych mezi nimi nemusel rolovat.
- Jako Martin, který vaří s notebookem v kuchyni, chci mít v režimu Vaření suroviny i postup
  vidět najednou, abych nemusel přepínat záložky mastnýma rukama.
- Jako Martin na notebooku (1366 × 768) chci, aby fotka receptu nezabrala celou obrazovku a
  suroviny a postup byly vidět hned po otevření.
- Jako Martin u PC chci skočit do hledání receptu klávesou, abych nemusel klikat do pole.
- Jako Martin na mobilu chci, aby se nic z toho neprojevilo, protože appku na mobilu používám
  hlavně k rychlému zachycení receptu.

## Akceptační kritéria

### Navigace (obrazovky pod `TabLayout`: `/`, `/potraviny`, `/vic`)

- [ ] Given okno ≥ 1024 px, When otevřu Recepty, Potraviny nebo Víc, Then spodní lišta není
      vidět. Místo ní je u levého okraje okna svislý panel přes celou výšku se stejnými třemi
      položkami ve stejném pořadí: Recepty, Potraviny, Víc (ikona + popisek, stejné ikony).
- [ ] Given okno ≥ 1024 px, Then aktivní položka panelu je zvýrazněná stejně jako dnes ve
      spodní liště (tónovaná plocha pod ikonou + značková barva textu). Platí pro světlý i tmavý
      režim.
- [ ] Given záloha je stará (`useBackupReminder().due`), Then u položky Víc v panelu je jantarová
      tečka a text pro čtečku „(záloha je stará)", stejně jako ve spodní liště.
- [ ] Given okno ≥ 1024 px, Then panel nepřekrývá obsah: hlavička obrazovky (`ScreenHeader`) i
      obsah začínají vpravo od panelu a jsou vycentrované ve zbylé ploše. Dole pod obsahem
      nezůstává prázdný pruh po spodní liště (`pb-16`).
- [ ] Given okno ≥ 1024 px a obrazovka Recepty, Then mřížka karet má 3 sloupce jako dnes. Panel
      ji nesmí zúžit na 2 sloupce při šířce okna 1280 px.
- [ ] Given okno < 1024 px (např. 390 px a 800 px), Then je spodní lišta vidět a vypadá i funguje
      jako dnes. Boční panel není vidět.
- [ ] Given okno měním tažením přes 1024 px tam i zpět, Then se lišta a panel přepnou bez
      obnovení stránky. Hledání, filtry ani rozepsaný text se neztratí.
- [ ] Given ovládám appku klávesnicí, Then položky panelu jdou projít Tabem, mají viditelný
      focus ring a Enter přepne obrazovku.

### Plovoucí lišty (časovače, „Vrátit zpět")

- [ ] Given okno ≥ 1024 px, na obrazovce s panelem běží časovač, Then je lišta časovačů dole
      (bez odsazení na výšku spodní lišty) a nepřekrývá panel.
- [ ] Given okno ≥ 1024 px, na obrazovce s panelem se ukáže „Vrátit zpět", Then je lišta u
      spodního okraje (bez rezervy 80 px na spodní lištu, pokud neběží časovač) a nepřekrývá panel.
- [ ] Given okno < 1024 px, Then pozice lišty časovačů i „Vrátit zpět" je stejná jako dnes.

### Detail receptu (`/recept/:id`)

- [ ] Given okno ≥ 1024 px a recept, který má suroviny i postup, Then jsou suroviny a postup
      ve dvou sloupcích vedle sebe. Vlevo užší sloupec se surovinami (včetně počítadla porcí,
      „Pro kolik porcí?" a kompaktních kalorií s odkazem), vpravo postup.
- [ ] Given dvousloupcový detail a postup delší než okno, When roluji, Then sloupec surovin
      zůstává vidět u horního okraje (pod hlavičkou). Pokud je seznam surovin vyšší než okno,
      roluje se normálně se stránkou a nic se neořízne.
- [ ] Given dvousloupcový detail, Then název, metadata (čas, štítky, datum) a fotky jsou nad
      oběma sloupci. Poznámky, Historie vaření, tlačítka (fotka, Sdílet, Duplikovat, Do nákupu,
      Smazat recept) jsou pod nimi přes celou šířku detailu. Pořadí sekcí se nemění.
- [ ] Given okno ≥ 1024 px, Then hlavička detailu má stejnou šířku jako obsah (sdílený token
      šířky jako dnes).
- [ ] Given okno ≥ 1024 px a recept má jen suroviny, nebo jen postup, nebo jen starý text
      (`rawCapture`), nebo je prázdný, Then je detail jednosloupcový jako dnes (`max-w-2xl`),
      nevzniká prázdný sloupec.
- [ ] Given dvousloupcový detail, Then navažovací seznam surovin (sloupec množství, nadpisy
      sekcí) i číslované kroky vypadají stejně jako v jednom sloupci. Mění se jen umístění.
- [ ] Given okno < 1024 px, Then detail vypadá stejně jako dnes (jeden sloupec, stejné pořadí).

### Hlavní fotka v detailu

- [ ] Given okno ≥ 1024 px a recept s fotkou (jedno- i dvousloupcový detail), Then hlavní fotka
      není vyšší než menší z hodnot 400 px a 40 % výšky okna (`min(400px, 40vh)`). Fotka se
      ořízne (`object-cover`), nedeformuje se a dál se otvírá kliknutím na celou obrazovku.
- [ ] Given okno 1366 × 768 (PWA bez lišty prohlížeče), dvousloupcový detail s fotkou,
      jednořádkovým názvem a jedním řádkem metadat, When detail otevřu (bez rolování), Then jsou
      vidět nadpisy Suroviny a Postup i první surovina a první krok.
- [ ] Given okno 1920 × 1080, Then hlavní fotka má výšku nejvýš 400 px.
- [ ] Given okno < 1024 px, Then hlavní fotka vypadá stejně jako dnes (poměr `16/10`, od `sm`
      `21/9`, bez omezení výškou okna).

### Režim Vaření (`/recept/:id/varit`)

- [ ] Given okno ≥ 1024 px a recept, který má suroviny i postup, Then přepínač Suroviny / Postup
      není vidět. Suroviny jsou ve sloupci vlevo, postup ve sloupci vpravo, obě s nadpisem
      („Suroviny", „Postup"). Rozvržení odpovídá detailu: užší sloupec se surovinami, širší
      s postupem.
- [ ] Given dvousloupcové Vaření, Then počet odškrtnutého, který dnes ukazuje přepínač
      (`3/8`, `1/5`), je u nadpisů sloupců, aby nezmizel spolu s přepínačem.
- [ ] Given dvousloupcové Vaření a postup delší než okno, When roluji, Then sloupec surovin
      zůstává vidět u horního okraje (pod hlavičkou), stejně jako v detailu. Pokud je seznam
      surovin vyšší než okno, roluje se se stránkou a nic se neořízne.
- [ ] Given dvousloupcové Vaření, Then karta s poslední vařením a poznámkami, nabídka
      „Rozdělané vaření" a ukazatel „Hotovo N %" jsou nad oběma sloupci. Vlastní časovač,
      „Uložit do historie" a další ovládání pod seznamem jsou pod oběma sloupci. Pořadí se nemění.
- [ ] Given dvousloupcové Vaření, When odškrtnu surovinu nebo krok, vypnu, změním nebo nahradím
      surovinu, změním porce nebo spustím časovač z kroku, Then se to chová stejně jako dnes,
      ukládá se stejný stav sezení a do historie se zapíše totéž.
- [ ] Given dvousloupcové Vaření a odškrtnu všechny suroviny, Then se tlačítko „Na postup →"
      neukáže (postup je vidět vedle).
- [ ] Given dvousloupcové Vaření a otevřu u suroviny úpravu množství nebo náhradu, Then se
      ovládání vejde do sloupce surovin a nic se neořízne ani nepřetéká do sloupce postupu.
- [ ] Given okno ≥ 1024 px a recept má jen suroviny, nebo jen postup, Then je Vaření
      jednosloupcové jako dnes (bez přepínače, `max-w-2xl`).
- [ ] Given okno ≥ 1024 px, Then hlavička Vaření má stejnou šířku jako obsah.
- [ ] Given Vaření mezi 1024 px a 1279 px, Then velké písmo a dotykové cíle zůstávají jako dnes
      (řádky 56 px, přepínač se neukazuje). Text kroků se nezmenšuje kvůli místu.
- [ ] Given okno < 1024 px, Then Vaření vypadá a funguje jako dnes, včetně přepínače
      Suroviny / Postup a tlačítka „Na postup →".
- [ ] Given otevřené Vaření a změním šířku okna přes 1024 px tam i zpět, Then odškrtnuté
      suroviny, kroky, porce, odchylky ani časovače se neztratí. Pod 1024 px se ukáže záložka,
      která byla vybraná naposledy (výchozí Suroviny).

### Klávesová zkratka

- [ ] Given obrazovka Recepty a focus není v textovém poli, `textarea`, `select` ani
      `contenteditable`, When stisknu `/`, Then se focus přesune do pole hledání a znak `/`
      se do něj nevloží.
- [ ] Given focus je v libovolném poli (hledání, poznámka, formulář), When napíšu `/`, Then se
      znak normálně vloží a nic dalšího se nestane.
- [ ] Given seznam bez receptů (pole hledání není vidět), When stisknu `/`, Then se nic nestane
      (žádná chyba).

### Manifest

- [ ] Given `vite.config.ts`, Then manifest se nemění, `orientation: 'portrait'` zůstává
      (rozhodnutí Martina 2026-12-17: na telefonu má appka zůstat zamčená na výšku; desktop
      `orientation` ignoruje).

### Bez regrese

- [ ] `npm run lint` a `npm run test` projdou. Nepřibude žádná závislost v `package.json`.
- [ ] Dexie schéma (`src/db/index.ts`), formát zálohy ani tvar uloženého sezení vaření se nemění.
- [ ] Při 390 px šířky vypadají Recepty, Detail, Nový recept, Vložit a Vaření stejně jako před
      změnou (vizuální porovnání před/po).

## Okrajové případy a chybové stavy

| Situace | Očekávané chování |
|---|---|
| Okno přesně 1024 px | Platí široké rozložení (`≥ 1024`). |
| Okno 1023 px | Platí mobilní rozložení. |
| Telefon na šířku (např. 915 × 412) | Pod 1024 px, takže spodní lišta, jednosloupcový detail a Vaření s přepínačem. |
| Tablet na šířku ≥ 1024 px | Dostane boční panel, dvousloupcový detail i Vaření. Ovládání dotykem musí fungovat (cíle ≥ 40 px, řádky vaření 56 px). |
| Velmi široké okno (2560 px) | Panel zůstane u levého okraje, obsah drží svoji max-šířku a je vycentrovaný ve zbylé ploše. Nic se neroztahuje přes celou šířku. |
| Nízké okno (výška ~600 px) a dlouhý seznam surovin | Sloupec surovin se roluje se stránkou, nic není oříznuté ani nedosažitelné (detail i Vaření). |
| Nízké okno (výška ~500 px) a fotka | Fotka je nízká (40 % výšky), ale pořád vidět a klikací. |
| Fotka na výšku (portrét) | Ořízne se na šířku pruhu jako dnes, celá je vidět po kliknutí. |
| Recept se sekcemi surovin (nadpisy) | Nadpisy sekcí zůstávají ve sloupci surovin (detail i Vaření). |
| Ve dvousloupcovém detailu nebo Vaření změním porce | Přepočet surovin funguje stejně jako dnes. |
| Vaření: všechny suroviny vypnuté nebo nahrazené | Sloupec surovin zůstává (s vypnutými řádky), počet je `0/0` jako dnes v záložce. |
| Vaření: zvoní časovač na ≥ 1024 px | Lišta časovačů dole přes obsah jako dnes, nepřekryje trvale poslední krok (rezerva pod obsahem jako dnes). |
| Otevřený prohlížeč fotky (celoobrazovkový překryv) na ≥ 1024 px | Překryje i boční panel (stejně jako dnes spodní lištu). |
| ConfirmDialog na obrazovce s panelem | Dialog je nad panelem, panel nejde během dialogu ovládat. |
| Tmavý režim | Panel používá stejné barvy jako dnešní spodní lišta (`stone-950/95`, oddělení `stone-800`). Žádná nová barva. |
| Obrazovky bez lišty (detail, formuláře, Nákup, Vaření…) na ≥ 1024 px | Boční panel na nich není, stejně jako dnes spodní lišta. Zpět funguje přes tlačítko v hlavičce. |

## Mimo rozsah

- Boční panel na obrazovkách mimo `TabLayout` (detail, formuláře, Nákup, Statistiky, Koš, Vaření).
- Rozložení „seznam + detail vedle sebe" (master–detail) a jiné nové routy.
- Změny formulářů (Nový recept, Upravit, Vložit), obrazovky Kalorie, Nákupu, Víc, Statistik
  a Koše.
- Ve Vaření cokoli kromě rozložení: wake lock, velikost písma, nové ovládání, změna chování
  odškrtávání, časovačů nebo ukládání do historie.
- Další klávesové zkratky: Ctrl+Enter (uložení formuláře), Esc (zpět / zavřít), zkratky ve
  vaření, navigace šipkami, nový recept. Ani nápověda ke zkratce `/` (např. text v poli hledání).
- Hustší řádkový seznam Potravin (samostatný odložený bod).
- Hover stavy, kontextové menu, drag & drop fotek, vkládání fotky ze schránky.
- Vlastní písmo, nové barvy, změna ikon. Platí `docs/design/vizual-2026-11.md`.
- Změna manifestu (`orientation` zůstává).
- Přenos receptů mezi zařízeními.
- Jakákoli změna dat, Dexie schématu, zálohy nebo uloženého sezení vaření.

## Předpoklady

- PŘEDPOKLAD: Breakpoint je Tailwind `lg` (1024 px). Pod ním se zachová dnešní rozložení, protože
  je ověřené na mobilu i tabletu. `sm` (640 px) by se dotkl telefonu na šířku.
- PŘEDPOKLAD: Boční panel má stejné tři položky, ikony, popisky a indikátor zálohy jako spodní
  lišta. Logo, tlačítko „Nový recept" ani nic dalšího se do něj nepřidává, „Nový recept" zůstává
  v hlavičce Receptů (jedno `primary` na obrazovku).
- PŘEDPOKLAD: Panel je úzký (ikona nad popiskem, podobně jako dnešní položka lišty), ne široký
  panel s textem vedle ikony. Na monitoru 1280 px tak zůstane místo pro 3 sloupce receptů.
- PŘEDPOKLAD: Detail i Vaření se na ≥ 1024 px rozšíří z `narrow` na `wide` (`max-w-5xl`), ale jen
  když mají suroviny i postup. Sloupec surovin je zhruba třetina až dvě pětiny šířky.
- PŘEDPOKLAD: Kompaktní kalorie a odkaz „Spočítat kalorie" patří v detailu do sloupce surovin,
  protože se počítají ze surovin.
- PŘEDPOKLAD: Ve Vaření se stav vybrané záložky dál drží jen v paměti obrazovky (jako dnes) a
  na širokém okně se nepoužívá. Do sezení vaření se neukládá.
- PŘEDPOKLAD: Omezení fotky `min(400px, 40vh)` platí na ≥ 1024 px pro jedno- i dvousloupcový
  detail (jednotné pravidlo, jednodušší). 40 % je výchozí hodnota, která na 1366 × 768 splní AC
  „suroviny a postup vidět bez rolování". Pokud ho při ověření nesplní, procento se sníží,
  AC platí.
- PŘEDPOKLAD: Rozhoduje šířka okna (media query), ne `pointer: coarse` ani detekce PWA. Stejné
  chování v Edge, v Chrome i v nainstalované PWA.
- PŘEDPOKLAD: Klávesová zkratka je jen `/` na obrazovce Recepty. Je to běžný webový zvyk a jde
  udělat bez nové závislosti. Funguje při jakékoli šířce okna, na mobilu bez klávesnice se
  neprojeví.
- PŘEDPOKLAD: Žádné nové UI texty kromě případného `aria-label` panelu („Navigace"). Nadpisy
  „Suroviny" a „Postup" ve Vaření už v kódu existují (zobrazují se, když přepínač chybí).
- PŘEDPOKLAD: Ověřuje se ručně v prohlížeči při 390 px, 800 px, 1024 px, 1280 px a 1366 × 768.
  Projekt nemá testy komponent. Pokud jde něco ověřit čistou funkcí (např. rozhodnutí, jestli
  je detail nebo Vaření dvousloupcové), patří k ní test v `src/lib/`.

## Rozhodnutí

Martin, 2026-12-17:

1. **Otáčení na telefonu:** `orientation: 'portrait'` v manifestu zůstává. Bod o manifestu
   z této změny vypadl.
2. **Sloupec surovin:** zůstává při rolování postupu vidět (sticky), jak popisují AC detailu.

Martin, 2026-12-18:

3. **Vaření na širokém okně:** od 1024 px jsou suroviny a postup ve dvou sloupcích místo
   přepínače, suroviny jsou sticky jako v detailu. Pod 1024 px beze změny.
4. **Hlavní fotka:** na ≥ 1024 px je omezená i výškou okna (`min(400px, ~40vh)`), aby na
   notebooku 1366 × 768 byly suroviny a postup vidět bez rolování.
5. **Mimo rozsah zůstává:** Ctrl+Enter, nápověda ke zkratce `/`, Esc, wake lock.

Otevřené otázky nejsou.
