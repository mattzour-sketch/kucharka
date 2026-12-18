import { useEffect, type RefObject } from 'react';
import { isSearchShortcut } from '../lib/shortcuts';

/**
 * Klávesa `/` mimo textové pole přesune focus do pole hledání (znak se nevloží).
 * Když pole není vidět (prázdný seznam, `ref.current` je null), nic se nestane.
 * Pravidlo, kdy jde o zkratku, je v `lib/shortcuts.ts`.
 */
export function useSearchShortcut(ref: RefObject<HTMLInputElement>): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const input = ref.current;
      if (!input) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        !isSearchShortcut({
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          isComposing: event.isComposing,
          defaultPrevented: event.defaultPrevented,
          target: target ? { tagName: target.tagName, isContentEditable: target.isContentEditable } : null,
        })
      ) {
        return;
      }
      event.preventDefault();
      input.focus();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [ref]);
}
