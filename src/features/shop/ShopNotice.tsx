import { Wrench } from 'lucide-react';

/** Shown at the top of the Shop pages while the JobDrop Shop is still being set up. */
export function ShopWorkInProgressNotice() {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-2xl border border-accent-200 bg-accent-50 p-4 text-sm leading-relaxed text-ink-700 dark:border-accent-500/30 dark:bg-accent-500/10 dark:text-ink-200"
    >
      <Wrench aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" />
      <p>
        <span className="font-semibold text-ink-900 dark:text-white">The JobDrop Shop is a work in progress.</span> We&apos;re still setting it up, so there may
        be few or no products for now and some parts may change. Check back soon.
      </p>
    </div>
  );
}
