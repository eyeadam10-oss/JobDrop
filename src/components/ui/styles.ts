// Tailwind class strings shared across components, so every input, card and button looks the same.
// Size and padding are added where each one is used.

export const inputClass =
  'w-full rounded-lg border border-ink-300 bg-white px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/20 dark:border-ink-600 dark:bg-ink-800 dark:text-ink-100 dark:placeholder:text-ink-500 dark:focus:border-accent-400 dark:focus:ring-accent-400/20 [color-scheme:light] dark:[color-scheme:dark]';

export const compactSelectClass =
  'rounded-lg border border-ink-300 bg-white px-2 py-1.5 text-xs font-semibold text-ink-700 dark:border-ink-600 dark:bg-ink-800 dark:text-ink-200';

export const fileInputClass =
  'block w-full text-xs text-ink-600 file:mr-3 file:rounded-md file:border-0 file:bg-ink-900 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white dark:text-ink-300 dark:file:bg-accent-500 dark:file:text-ink-950';

export const cardClass =
  'rounded-2xl border border-ink-200 bg-white shadow-sm transition-colors dark:border-ink-800 dark:bg-ink-900';

export const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-accent-700 font-semibold text-white shadow-sm shadow-accent-900/10 transition hover:bg-accent-800 active:scale-[0.98] dark:bg-accent-500 dark:text-ink-950 dark:hover:bg-accent-400';

export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-white font-semibold text-ink-700 ring-1 ring-ink-300 transition hover:bg-ink-50 dark:bg-ink-900 dark:text-ink-300 dark:ring-ink-600 dark:hover:bg-ink-800';

export const dangerOutlineButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 font-semibold text-red-700 transition hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10';
