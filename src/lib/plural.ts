/**
 * Český plurál podle počtu: 1 → one, 2–4 → few, jinak (0, 5+) → many.
 * Vrací jen tvar slova (bez čísla). Čistá funkce — jedno místo pro pravidlo,
 * volající dodá tři tvary.
 */
export function czechPlural(n: number, [one, few, many]: [string, string, string]): string {
  const abs = Math.abs(n);
  if (abs === 1) return one;
  if (abs >= 2 && abs <= 4) return few;
  return many;
}

// Čísla, jejichž 2. pád začíná na s/z/š/ž nebo souhláskovou skupinou → „ze“
// (ze dvou, ze tří, ze čtyř, ze šesti, ze sedmi, ze dvanácti…).
const ZE_UNDER_20 = new Set([2, 3, 4, 6, 7, 12, 13, 14, 16, 17]);
const ZE_TENS = new Set([2, 3, 4, 6, 7]); // dvaceti, třiceti, čtyřiceti, šedesáti, sedmdesáti

/**
 * Předložka „z“ / „ze“ před číslem napsaným číslicí („6 ze 7 surovin“, „3 z 5“).
 * Rozhoduje výslovnost 2. pádu číslovky; stovky („ze sta“) a víc → „ze“/„z“ podle
 * první číslovky stejně jako u desítek.
 */
export function czechFrom(n: number): 'z' | 'ze' {
  const abs = Math.floor(Math.abs(n));
  if (abs >= 100 && abs < 200) return 'ze'; // ze sta…
  if (abs >= 200) return czechFrom(Math.floor(abs / 100)); // ze dvou set, z pěti set
  if (abs < 20) return ZE_UNDER_20.has(abs) ? 'ze' : 'z';
  return ZE_TENS.has(Math.floor(abs / 10)) ? 'ze' : 'z';
}
