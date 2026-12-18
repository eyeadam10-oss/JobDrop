import { cx } from '@/lib/utils';

/** "Maria Lopez" → "ML". */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** A round badge with someone's initials. */
export function Avatar({ name, size = 'md', className }: { name: string; size?: 'sm' | 'md'; className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-accent-100 font-bold text-accent-800 ring-1 ring-accent-200 dark:bg-accent-500/15 dark:text-accent-300 dark:ring-accent-500/30',
        size === 'sm' ? 'h-8 w-8 text-[11px]' : 'h-10 w-10 text-xs',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
