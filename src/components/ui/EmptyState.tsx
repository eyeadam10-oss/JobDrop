import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: ReactNode;
}

/** Shown when a section has nothing in it yet. Always invites the next step. */
export function EmptyState({ icon: Icon, title, text, action }: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-ink-300 bg-white px-6 py-14 text-center transition-colors dark:border-ink-700 dark:bg-ink-900">
      <Icon className="mx-auto h-10 w-10 text-ink-300 dark:text-ink-600" />
      <h3 className="mt-3 text-base font-bold text-ink-900 dark:text-white">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink-500 dark:text-ink-400">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Shown when a search or filter matches nothing. */
export function NoResults({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-ink-300 bg-white px-6 py-10 text-center text-sm text-ink-500 transition-colors dark:border-ink-700 dark:bg-ink-900 dark:text-ink-400">
      {children}
    </p>
  );
}
