import type { ReactNode } from 'react';
import { cx, formatCount } from '@/lib/utils';

export interface BarItem {
  key: string;
  label: string;
  value: number;
  icon?: ReactNode;
  /** Makes the row a button, e.g. to open the jobs for that trade. */
  onClick?: () => void;
  /** Screen-reader name for the button. */
  actionLabel?: string;
}

interface Props {
  items: BarItem[];
  /** Read out as the list's name. */
  title: string;
  /** Grows the bars from zero once true. */
  play?: boolean;
}

/** Horizontal bars with the value at each bar's tip. Every value is visible text, so no separate table is needed. */
export function BarList({ items, title, play = true }: Props) {
  const max = Math.max(1, ...items.map((item) => item.value));

  return (
    <ul aria-label={title} className="space-y-1">
      {items.map((item, index) => {
        const percent = (item.value / max) * 100;
        const content = (
          <>
            <span className="flex min-w-0 items-center gap-2 text-sm text-ink-700 dark:text-ink-200">
              {item.icon}
              <span className="truncate">{item.label}</span>
            </span>
            <span className="relative block h-6 pr-12">
              <span className="relative block h-full">
                <span
                  className={cx(
                    'absolute left-0 top-1.5 h-3 rounded-r transition-[width,background-color] duration-700 ease-out',
                    item.onClick ? 'bg-accent-600 group-hover:bg-accent-500 dark:bg-accent-400 dark:group-hover:bg-accent-300' : 'bg-accent-600 dark:bg-accent-400',
                  )}
                  style={{ width: `${play ? percent : 0}%`, transitionDelay: `${index * 60}ms` }}
                />
                <span
                  className="absolute top-1 text-xs font-semibold text-ink-700 transition-[left] duration-700 ease-out dark:text-ink-200"
                  style={{ left: `calc(${play ? percent : 0}% + 8px)`, transitionDelay: `${index * 60}ms` }}
                >
                  {formatCount(item.value)}
                </span>
              </span>
            </span>
          </>
        );
        const rowClass = 'grid w-full grid-cols-[minmax(0,8.5rem)_1fr] items-center gap-3 rounded-lg px-2 py-1 text-left';
        return (
          <li key={item.key}>
            {item.onClick ? (
              <button
                type="button"
                onClick={item.onClick}
                aria-label={item.actionLabel}
                className={cx(rowClass, 'group transition hover:bg-ink-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500/60 dark:hover:bg-ink-800/60')}
              >
                {content}
              </button>
            ) : (
              <div className={rowClass}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
