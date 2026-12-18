import { useEffect, useState, type RefObject } from 'react';
import { canStickColumn } from '../lib/splitLayout';

/**
 * Smí sloupec (suroviny v detailu a ve Vaření) zůstat přilepený u horního okraje?
 * Měří výšku sloupce (ResizeObserver – zachytí i rozbalení úpravy suroviny) a okna
 * (`resize`); pravidlo je `canStickColumn` v `lib/splitLayout.ts`. Při `enabled === false`
 * nic neměří a vrací false. Sticky třídy mají prefix `lg:`, pod 1024 px se tak neuplatní.
 */
export function useStickyFit(ref: RefObject<HTMLElement>, topOffset: number, enabled: boolean): boolean {
  const [fits, setFits] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) {
      setFits(false);
      return;
    }
    const measure = () =>
      setFits(
        canStickColumn({
          columnHeight: element.getBoundingClientRect().height,
          viewportHeight: window.innerHeight,
          topOffset,
        }),
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [ref, topOffset, enabled]);

  return enabled && fits;
}
