import { useEffect, type ReactNode } from 'react';
import { STORAGE_KEYS } from '@/constants';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { applyTheme, DEFAULT_MODE, DEFAULT_PALETTE, type Mode, type PaletteId } from './palettes';
import { ThemeContext } from './themeContext';

export default function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useLocalStorage<Mode>(STORAGE_KEYS.theme, DEFAULT_MODE);
  const [palette, setPalette] = useLocalStorage<PaletteId>(STORAGE_KEYS.palette, DEFAULT_PALETTE);

  useEffect(() => applyTheme(mode, palette), [mode, palette]);

  return (
    <ThemeContext.Provider
      value={{
        mode,
        palette,
        setMode,
        toggleMode: () => setMode((current) => (current === 'dark' ? 'light' : 'dark')),
        setPalette,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
