/**
 * Zapsané úrovně max-šířky obsahu. Hlavička i `main` každé obrazovky sdílejí
 * tentýž token, aby měly identickou šířku.
 */
export const SCREEN_WIDTH = {
  wide: 'max-w-5xl', // mřížky karet: Recepty, Hledat, Potraviny
  narrow: 'max-w-2xl', // čtení/formuláře/jednosloupcové seznamy: vše ostatní (vč. Detailu)
  // Detail a Vaření se surovinami i postupem: pod 1024 px jako `narrow`, od `lg` dva sloupce.
  split: 'max-w-2xl lg:max-w-5xl',
} as const;

export type ScreenWidth = keyof typeof SCREEN_WIDTH;

/**
 * Boční panel navigace na širokém okně (≥ 1024 px, místo spodní lišty). Šířka je na
 * jednom místě, ať se panel, odsazení obsahu a plovoucí lišty (časovače, Vrátit zpět)
 * nerozjedou. Plné literály, ať je Tailwind najde.
 */
export const TAB_RAIL = {
  width: 'lg:w-20',
  contentPad: 'lg:pl-20',
  floatLeft: 'lg:left-20',
} as const;

/**
 * Odstup přilepeného (sticky) sloupce surovin od horního okraje: hlavička `ScreenHeader`
 * varianty `stack` má 61 px, zbytek je mezera. Při změně výšky hlavičky upravit obě hodnoty.
 */
export const STICKY_COLUMN_TOP_PX = 80;
export const STICKY_COLUMN_TOP_CLASS = 'lg:top-20';
