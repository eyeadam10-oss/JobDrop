import { createContext, useContext } from 'react';
import type { Mode, PaletteId } from './palettes';

export interface ThemeContextValue {
  mode: Mode;
  palette: PaletteId;
  setMode: (mode: Mode) => void;
  toggleMode: () => void;
  setPalette: (palette: PaletteId) => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>.');
  return value;
}
