import type { ReactNode } from 'react';
import { Lock } from 'lucide-react';

/** The posting fee, shown just above a "Continue to payment" button. */
export function FeeNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 rounded-xl border border-accent-200 bg-accent-50 px-4 py-3 text-sm leading-relaxed text-ink-700 dark:border-accent-500/30 dark:bg-accent-500/10 dark:text-ink-200">
      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
