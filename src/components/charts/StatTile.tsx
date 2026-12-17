import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useCountUp } from '@/hooks/useCountUp';
import { cx, formatCount } from '@/lib/utils';

interface Props {
  label: string;
  icon: LucideIcon;
  /** The real total, or null while loading / unavailable. */
  value: number | null;
  /** Below this the number stays hidden and `invitation` shows instead. */
  showFrom: number;
  invitation: string;
  /** Optional link or button under the invitation. */
  action?: ReactNode;
  /** Starts the count-up once true. */
  play: boolean;
  loading?: boolean;
}

/** A labelled total that counts up when it scrolls into view, or an invitation while the total is still small. */
export function StatTile({ label, icon: Icon, value, showFrom, invitation, action, play, loading = false }: Props) {
  const showNumber = value !== null && value >= showFrom;
  const animated = useCountUp(showNumber ? value : 0, play && showNumber);

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-ink-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-accent-400/60 hover:shadow-md dark:border-ink-800 dark:bg-ink-900 dark:hover:border-accent-500/40">
      <div className="flex items-center justify-between">
        <p className="eyebrow text-ink-500 dark:text-ink-400">{label}</p>
        <Icon className="h-4 w-4 text-accent-600 transition group-hover:scale-110 dark:text-accent-400" />
      </div>
      {loading ? (
        <div className="mt-4 h-9 w-24 animate-pulse rounded-lg bg-ink-100 dark:bg-ink-800" />
      ) : showNumber ? (
        <>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-ink-900 dark:text-white" aria-hidden="true">
            {formatCount(animated)}
          </p>
          <p className="sr-only">{formatCount(value)}</p>
        </>
      ) : (
        <div className="mt-3">
          <p className={cx('text-base font-semibold leading-snug text-ink-900 dark:text-white')}>{invitation}</p>
          {action && <div className="mt-2">{action}</div>}
        </div>
      )}
    </div>
  );
}
