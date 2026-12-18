/**
 * Klávesová zkratka `/` = skok do hledání (běžný webový zvyk). Čistá funkce nad tvarem
 * události, ať jde otestovat bez prohlížeče; posluchač je v `hooks/useSearchShortcut.ts`.
 */
export interface ShortcutEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  isComposing: boolean;
  defaultPrevented: boolean;
  target: { tagName?: string; isContentEditable?: boolean } | null;
}

const TEXT_ENTRY_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/**
 * True jen pro `/` mimo textová pole. Shift je povolený – na české klávesnici se `/`
 * píše přes Shift. Ctrl/Meta/Alt patří jiným zkratkám (prohlížeč, systém).
 */
export function isSearchShortcut(event: ShortcutEventLike): boolean {
  if (event.key !== '/') return false;
  if (event.ctrlKey || event.metaKey || event.altKey) return false;
  if (event.isComposing || event.defaultPrevented) return false;
  const target = event.target;
  if (target) {
    if (target.isContentEditable) return false;
    if (target.tagName && TEXT_ENTRY_TAGS.has(target.tagName.toUpperCase())) return false;
  }
  return true;
}
