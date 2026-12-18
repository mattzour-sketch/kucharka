import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { UndoContext, type UndoRequest } from './undoContext';
import Icon from './ui/Icon';
import { cx } from './ui/cx';
import { TAB_RAIL } from './ui/layout';
import { TAB_PATHS } from './TabLayout';

/**
 * Globální lišta „Vrátit zpět" po smazání. Je nad routerem, takže přežije i
 * přechod na jinou obrazovku (smazání receptu skočí na seznam, lišta zůstane).
 * Po chvíli sama zmizí a smazání platí.
 */

const UNDO_MS = 6000;
/**
 * Odstup lišty od spodku = max(výchozí odstup, inset docku časovačů + mezera). Výchozí
 * odstup je v třídách níže, protože se liší podle šířky okna:
 * - 80 px (`bottom-[max(80px,…)]`) = nad spodní lištou záložek; platí všude pod 1024 px
 *   a na širokém okně na obrazovkách bez lišty (beze změny proti dřívějšku),
 * - 12 px (`lg:bottom-[max(12px,…)]`) = na širokém okně na obrazovkách s bočním panelem,
 *   kde spodní lišta není.
 */
/** Mezera mezi lištou a tím, co je pod ní (dock časovačů). */
const INSET_GAP_PX = 8;

interface ActiveRequest extends UndoRequest {
  id: number;
}

export function UndoProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [request, setRequest] = useState<ActiveRequest | null>(null);
  const [bottomInset, setBottomInsetState] = useState(0);
  const timer = useRef<number | null>(null);
  const nextId = useRef(0);
  const currentId = useRef<number | null>(null);

  const clear = useCallback(() => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    currentId.current = null;
    setRequest(null);
  }, []);

  const showUndo = useCallback(
    (next: UndoRequest) => {
      if (timer.current) window.clearTimeout(timer.current);
      nextId.current += 1;
      const id = nextId.current;
      currentId.current = id;
      setRequest({ ...next, id });
      timer.current = window.setTimeout(() => {
        currentId.current = null;
        setRequest(null);
        timer.current = null;
      }, UNDO_MS);
      return () => {
        if (currentId.current === id) clear();
      };
    },
    [clear],
  );

  const setBottomInset = useCallback((px: number) => {
    setBottomInsetState(Math.max(0, Math.round(px)));
  }, []);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const handleUndo = useCallback(async () => {
    if (!request) return;
    const run = request.undo;
    clear();
    await run();
  }, [request, clear]);

  // Stabilní hodnota: změna insetu nepřekreslí všechny `useUndo()` obrazovky.
  const value = useMemo(() => ({ showUndo, setBottomInset }), [showUndo, setBottomInset]);
  // Inset jde do CSS proměnné; o výchozím odstupu (podle šířky okna) rozhodují třídy.
  const insetStyle: CSSProperties & Record<'--undo-inset', string> = {
    '--undo-inset': `${bottomInset + INSET_GAP_PX}px`,
  };
  const onTabScreen = TAB_PATHS.includes(pathname);

  return (
    <UndoContext.Provider value={value}>
      {children}
      {request ? (
        <div
          className={cx(
            'pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 bottom-[max(80px,var(--undo-inset))]',
            onTabScreen && cx('lg:bottom-[max(12px,var(--undo-inset))]', TAB_RAIL.floatLeft),
          )}
          style={insetStyle}
        >
          <div className="pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 rounded-2xl bg-stone-900 py-1.5 pl-4 pr-1.5 text-sm text-white shadow-lg dark:bg-stone-800 dark:ring-1 dark:ring-white/10">
            {/* Delší zpráva se zalomí na dva řádky, místo aby se ořízla. */}
            <span className="line-clamp-2 min-w-0 py-1 leading-snug">{request.message}</span>
            <div className="flex shrink-0 items-center gap-1">
              {request.action ? (
                <button
                  type="button"
                  onClick={() => {
                    const run = request.action?.run;
                    clear();
                    run?.();
                  }}
                  className="flex min-h-9 items-center rounded-lg px-2 font-semibold text-brand-light transition hover:bg-white/10"
                >
                  {request.action.label}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => void handleUndo()}
                className="flex min-h-9 items-center rounded-lg px-2 font-semibold text-brand-light transition hover:bg-white/10"
              >
                Vrátit zpět
              </button>
              <button
                type="button"
                onClick={clear}
                aria-label="Zavřít"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 transition hover:bg-white/10 hover:text-stone-200"
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </UndoContext.Provider>
  );
}
