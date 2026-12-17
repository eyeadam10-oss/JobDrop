import { STORAGE_KEYS } from '@/constants';
import { readStoredValue } from '@/hooks/useLocalStorage';

// Colour themes. Each one sets two Tailwind scales through CSS variables:
//   accent-*  the brand colour (buttons, links, highlights, charts)
//   ink-*     the neutrals (backgrounds, cards, borders, text)
// tailwind.config.js maps those classes to the variables; applyTheme() writes them.

export type Mode = 'light' | 'dark';
export type PaletteId = 'gold' | 'teal' | 'ocean' | 'violet' | 'forest' | 'sunset';

type Scale = [string, string, string, string, string, string, string, string, string, string, string];
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;

export interface Palette {
  id: PaletteId;
  name: string;
  description: string;
  accent: Scale;
  ink: Scale;
}

const SLATE: Scale = ['#f8fafc', '#f1f5f9', '#e2e8f0', '#cbd5e1', '#94a3b8', '#64748b', '#475569', '#334155', '#1e293b', '#0f172a', '#020617'];

export const PALETTES: Palette[] = [
  {
    id: 'gold',
    name: 'Night & Gold',
    description: 'Charcoal with warm gold highlights',
    accent: ['#fbf6ea', '#f5e9c8', '#ecd391', '#e2bb61', '#d9a845', '#c8902f', '#a97424', '#875a20', '#6f4a21', '#5e3f20', '#36210f'],
    ink: ['#f7f7f8', '#eeeff1', '#dcdee2', '#c0c4ca', '#959ba5', '#6c727d', '#50555f', '#383c45', '#252a32', '#171b22', '#0e1117'],
  },
  {
    id: 'teal',
    name: 'Teal & Amber',
    description: 'The original JobDrop colours',
    accent: ['#f0fdfa', '#ccfbf1', '#99f6e4', '#5eead4', '#2dd4bf', '#14b8a6', '#0d9488', '#0f766e', '#115e59', '#134e4a', '#042f2e'],
    ink: SLATE,
  },
  {
    id: 'ocean',
    name: 'Ocean Blue',
    description: 'Clean, bright and trustworthy',
    accent: ['#eff6ff', '#dbeafe', '#bfdbfe', '#93c5fd', '#60a5fa', '#3b82f6', '#2563eb', '#1d4ed8', '#1e40af', '#1e3a8a', '#172554'],
    ink: SLATE,
  },
  {
    id: 'violet',
    name: 'Violet Night',
    description: 'Bold purple on deep navy',
    accent: ['#f5f3ff', '#ede9fe', '#ddd6fe', '#c4b5fd', '#a78bfa', '#8b5cf6', '#7c3aed', '#6d28d9', '#5b21b6', '#4c1d95', '#2e1065'],
    ink: ['#f7f7fb', '#eeedf5', '#dddbe9', '#c2bfd6', '#9792b5', '#6b6690', '#4d4870', '#353052', '#231f3d', '#16132a', '#0d0b1a'],
  },
  {
    id: 'forest',
    name: 'Forest Green',
    description: 'Calm greens, fresh and natural',
    accent: ['#ecfdf5', '#d1fae5', '#a7f3d0', '#6ee7b7', '#34d399', '#10b981', '#059669', '#047857', '#065f46', '#064e3b', '#022c22'],
    ink: ['#f6f9f7', '#edf2ef', '#dbe3df', '#bfcac4', '#93a19a', '#66766f', '#47574f', '#2f3d38', '#1e2a26', '#121b18', '#0b1210'],
  },
  {
    id: 'sunset',
    name: 'Sunset Orange',
    description: 'Warm, energetic orange',
    accent: ['#fff7ed', '#ffedd5', '#fed7aa', '#fdba74', '#fb923c', '#f97316', '#ea580c', '#c2410c', '#9a3412', '#7c2d12', '#431407'],
    ink: ['#fafafa', '#f4f4f5', '#e4e4e7', '#d4d4d8', '#a1a1aa', '#71717a', '#52525b', '#3f3f46', '#27272a', '#18181b', '#09090b'],
  },
];

/** What a first-time visitor sees. */
export const DEFAULT_PALETTE: PaletteId = 'gold';
export const DEFAULT_MODE: Mode = 'dark';

export function getPalette(id: string): Palette {
  return PALETTES.find((palette) => palette.id === id) ?? PALETTES[0];
}

const toRgbTriplet = (hex: string) => {
  const value = parseInt(hex.slice(1), 16);
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
};

/** Applies the mode and colour theme to the whole page. */
export function applyTheme(mode: Mode, paletteId: string) {
  const root = document.documentElement;
  const palette = getPalette(paletteId);
  root.classList.toggle('dark', mode === 'dark');
  root.dataset.palette = palette.id;
  root.style.colorScheme = mode;
  STEPS.forEach((step, index) => {
    root.style.setProperty(`--accent-${step}`, toRgbTriplet(palette.accent[index]));
    root.style.setProperty(`--ink-${step}`, toRgbTriplet(palette.ink[index]));
  });
}

/** Applies the saved theme before React renders, so the page never flashes the wrong colours. */
export function applySavedTheme() {
  applyTheme(readStoredValue<Mode>(STORAGE_KEYS.theme, DEFAULT_MODE), readStoredValue<string>(STORAGE_KEYS.palette, DEFAULT_PALETTE));
}
