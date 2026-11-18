import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db';
import { extractFoodQuery, pickerQuery } from '../../lib/foodMatch';

/**
 * Hledací pole výběru potraviny předvyplněné z textu suroviny. Hned název z textu,
 * po načtení potravin jen slova, která v databázi něco znamenají (`pickerQuery`).
 * Předvyplněný text je označený, ať ho první písmeno přepíše; co uživatel napsal, se nepřepisuje.
 */
export function usePickerQuery(rawText: string | undefined) {
  const [query, setQueryState] = useState(() => (rawText ? extractFoodQuery(rawText) : ''));
  const inputRef = useRef<HTMLInputElement>(null);
  const touched = useRef(false);
  const refined = useRef(false);
  const foods = useLiveQuery(() => db.foods.toArray(), []);

  useEffect(() => inputRef.current?.select(), []);
  useEffect(() => {
    if (!rawText || !foods || refined.current) return;
    refined.current = true;
    if (touched.current) return;
    setQueryState(pickerQuery(rawText, foods));
    // Po překreslení označit znovu (nová hodnota zruší výběr).
    requestAnimationFrame(() => {
      if (!touched.current) inputRef.current?.select();
    });
  }, [rawText, foods]);

  function setQuery(value: string) {
    touched.current = true;
    setQueryState(value);
  }

  return { query, setQuery, inputRef };
}
