import { useEffect, useState } from 'react';

/** useState that is saved to localStorage under `key` and restored on load. */
export function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => readStoredValue(key, initial));

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage unavailable (private mode, quota): keep the state in memory only.
    }
  }, [key, value]);

  return [value, setValue] as const;
}

export function readStoredValue<T>(key: string, fallback: T): T {
  try {
    const stored = window.localStorage.getItem(key);
    if (stored) return JSON.parse(stored) as T;
  } catch {
    // Corrupt or unreadable value: use the fallback.
  }
  return fallback;
}
