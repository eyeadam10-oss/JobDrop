import type { ReactNode } from 'react';
import { cx } from '@/lib/utils';

/** solid: dark when selected (accent in dark mode); accent: the theme colour; amber: warnings and highlights. */
type Tone = 'solid' | 'accent' | 'amber';
type Size = 'md' | 'sm';

const ACTIVE: Record<Tone, string> = {
  solid: 'bg-ink-900 text-white ring-ink-900 dark:bg-accent-500 dark:text-ink-950 dark:ring-accent-500',
  accent: 'bg-accent-700 text-white ring-accent-700 dark:bg-accent-500 dark:text-ink-950 dark:ring-accent-500',
  amber: 'bg-amber-500 text-ink-900 ring-amber-500 dark:text-ink-950',
};

const INACTIVE_HOVER: Record<Tone, string> = {
  solid: 'hover:ring-accent-600 dark:hover:ring-accent-400',
  accent: 'hover:ring-accent-600 dark:hover:ring-accent-400',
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
export function Pill({ active, onClick, tone = 'solid', size = 'md', children }: PillProps) {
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
          : cx('bg-white text-ink-700 ring-ink-300 dark:bg-ink-800 dark:text-ink-200 dark:ring-ink-600', INACTIVE_HOVER[tone]),
      )}
    >
      {children}
    </button>
  );
}
