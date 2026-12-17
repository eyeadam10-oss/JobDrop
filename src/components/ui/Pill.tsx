import type { ReactNode } from 'react';
import { cx } from '@/lib/utils';

type Tone = 'slate' | 'teal' | 'amber';
type Size = 'md' | 'sm';

const ACTIVE: Record<Tone, string> = {
  slate: 'bg-slate-900 text-white ring-slate-900 dark:bg-teal-500 dark:text-slate-950 dark:ring-teal-500',
  teal: 'bg-teal-700 text-white ring-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:ring-teal-500',
  amber: 'bg-amber-500 text-slate-900 ring-amber-500 dark:text-slate-950',
};

const INACTIVE_HOVER: Record<Tone, string> = {
  slate: 'hover:ring-teal-600 dark:hover:ring-teal-400',
  teal: 'hover:ring-teal-600 dark:hover:ring-teal-400',
  amber: 'hover:ring-amber-500 dark:hover:ring-amber-400',
};

const SIZE: Record<Size, string> = {
  md: 'px-4 py-2 text-sm font-medium',
  sm: 'px-3.5 py-1.5 text-xs font-semibold',
};

interface PillProps {
  active: boolean;
  onClick: () => void;
  tone?: Tone;
  size?: Size;
  children: ReactNode;
}

/** A rounded toggle button, used for choices and filters. */
export function Pill({ active, onClick, tone = 'slate', size = 'md', children }: PillProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'inline-flex items-center gap-2 rounded-full ring-1 transition-all',
        SIZE[size],
        active
          ? cx(ACTIVE[tone], size === 'md' && 'shadow-sm')
          : cx('bg-white text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-600', INACTIVE_HOVER[tone]),
      )}
    >
      {children}
    </button>
  );
}
