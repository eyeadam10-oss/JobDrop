import { useEffect } from 'react';
import { STORAGE_KEYS } from '@/constants';
import type { Theme } from '@/types';
import { readStoredValue, useLocalStorage } from './useLocalStorage';

/** Sets the `dark` class on <html>. main.tsx calls it before the first render so dark mode never flashes. */
export function applyTheme(theme: Theme = readStoredValue<Theme>(STORAGE_KEYS.theme, 'light')) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
}

export function useTheme() {
  const [theme, setTheme] = useLocalStorage<Theme>(STORAGE_KEYS.theme, 'light');

  useEffect(() => applyTheme(theme), [theme]);

  const toggleTheme = () => setTheme((current) => (current === 'dark' ? 'light' : 'dark'));

  return { theme, toggleTheme };
}
