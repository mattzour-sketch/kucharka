import { describe, expect, it } from 'vitest';
import { isSearchShortcut, type ShortcutEventLike } from './shortcuts';

function ev(overrides: Partial<ShortcutEventLike> = {}): ShortcutEventLike {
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

describe('isSearchShortcut – review', () => {
  it('AltGr (Windows hlásí Ctrl+Alt) zkratku nespustí', () => {
    expect(isSearchShortcut(ev({ ctrlKey: true, altKey: true }))).toBe(false);
  });

  it('contenteditable má přednost i u prvku, který není pole (SPAN, A)', () => {
    expect(isSearchShortcut(ev({ target: { tagName: 'SPAN', isContentEditable: true } }))).toBe(false);
    expect(isSearchShortcut(ev({ target: { tagName: 'A', isContentEditable: true } }))).toBe(false);
  });

  it('pole se smíšenou velikostí písmen v tagName (XHTML/SVG kontext) se pozná', () => {
    expect(isSearchShortcut(ev({ target: { tagName: 'Textarea' } }))).toBe(false);
    expect(isSearchShortcut(ev({ target: { tagName: 'select' } }))).toBe(false);
  });

  it('cíl bez tagName (např. window/document) = mimo pole', () => {
    expect(isSearchShortcut(ev({ target: {} }))).toBe(true);
  });

  it('podobné klávesy nejsou zkratka (Divide z numpadu dává key "/", ale "Divide" ne)', () => {
    expect(isSearchShortcut(ev({ key: 'Divide' }))).toBe(false);
    expect(isSearchShortcut(ev({ key: '\\' }))).toBe(false);
    expect(isSearchShortcut(ev({ key: '' }))).toBe(false);
  });
});
