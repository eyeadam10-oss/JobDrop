import { BadgePoundSterling } from 'lucide-react';
import { usePostingFees } from '@/features/sections/postingFees';

/** Marketplace: JobDrop only charges the listing fee (when it is switched on), never a cut of the sale. */
export function NoCommissionNote() {
  const fee = usePostingFees().fees.listing;
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-relaxed text-ink-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-ink-200"
    >
      <BadgePoundSterling aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
      <p>
        <span className="font-semibold text-ink-900 dark:text-white">No commission on sales.</span> JobDrop never takes a cut when your item sells.{' '}
        {fee.free ? 'Listing is free right now' : `You pay just ${fee.price} to list it`}, it stays on the Market until it sells or you remove it, and you
        keep the full price.
      </p>
    </div>
  );
}
