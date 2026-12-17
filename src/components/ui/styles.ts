// Tailwind class strings shared across components, so every input, card and button looks the same.
// Size and padding are added where each one is used.

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-400/20 [color-scheme:light] dark:[color-scheme:dark]';

export const compactSelectClass =
  'rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200';

export const fileInputClass =
  'block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white dark:text-slate-300 dark:file:bg-teal-500 dark:file:text-slate-950';

export const cardClass =
  'rounded-2xl border border-slate-200 bg-white shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900';

export const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400';

export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-white font-semibold text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-600 dark:hover:bg-slate-800';

export const dangerOutlineButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 font-semibold text-red-700 transition hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10';
