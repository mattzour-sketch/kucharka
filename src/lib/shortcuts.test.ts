import { describe, expect, it } from 'vitest';
import { isSearchShortcut, type ShortcutEventLike } from './shortcuts';

function key(overrides: Partial<ShortcutEventLike> = {}): ShortcutEventLike {
  return {
    key: '/',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    isComposing: false,
    defaultPrevented: false,
    target: { tagName: 'BODY', isContentEditable: false },
    ...overrides,
  };
}

describe('isSearchShortcut', () => {
  it('„/" mimo pole skočí do hledání', () => {
    expect(isSearchShortcut(key())).toBe(true);
    expect(isSearchShortcut(key({ target: { tagName: 'BUTTON' } }))).toBe(true);
  });

  it('„/" v textovém poli se normálně vloží', () => {
    expect(isSearchShortcut(key({ target: { tagName: 'INPUT' } }))).toBe(false);
    expect(isSearchShortcut(key({ target: { tagName: 'TEXTAREA' } }))).toBe(false);
    expect(isSearchShortcut(key({ target: { tagName: 'SELECT' } }))).toBe(false);
    expect(isSearchShortcut(key({ target: { tagName: 'input' } }))).toBe(false);
    expect(isSearchShortcut(key({ target: { tagName: 'DIV', isContentEditable: true } }))).toBe(false);
  });

  it('s Ctrl, Meta nebo Alt to není zkratka hledání', () => {
    expect(isSearchShortcut(key({ ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ metaKey: true }))).toBe(false);
    expect(isSearchShortcut(key({ altKey: true }))).toBe(false);
  });

  it('Shift je povolený (česká klávesnice píše „/" přes Shift)', () => {
    // Skutečná KeyboardEvent nese i shiftKey; funkce ho záměrně ignoruje.
    const withShift = { ...key(), shiftKey: true };
    expect(isSearchShortcut(withShift)).toBe(true);
  });

  it('při skládání znaku (IME) nebo už zpracované události nic', () => {
    expect(isSearchShortcut(key({ isComposing: true }))).toBe(false);
    expect(isSearchShortcut(key({ defaultPrevented: true }))).toBe(false);
  });

  it('bez cíle (target null) platí jako mimo pole', () => {
    expect(isSearchShortcut(key({ target: null }))).toBe(true);
  });

  it('jiná klávesa nic', () => {
    expect(isSearchShortcut(key({ key: '?' }))).toBe(false);
    expect(isSearchShortcut(key({ key: 'f' }))).toBe(false);
    expect(isSearchShortcut(key({ key: 'Enter' }))).toBe(false);
  });
});
