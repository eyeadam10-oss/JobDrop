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
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center transition-colors dark:border-slate-700 dark:bg-slate-900">
      <Icon className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
      <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Shown when a search or filter matches nothing. */
export function NoResults({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500 transition-colors dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
      {children}
    </p>
  );
}
