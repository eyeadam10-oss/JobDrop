import { CreditCard } from 'lucide-react';
import { cx, formatPrice } from '@/lib/utils';

/** Shown above a post button while posting costs money (Admin Control → Payments). */
export function PostingFeeNotice({ fee, what, className }: { fee: number; what: string; className?: string }) {
  return (
    <p
      className={cx(
        'flex items-start gap-2 rounded-xl border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-ink-700 dark:border-accent-500/30 dark:bg-accent-500/10 dark:text-ink-200',
        className,
      )}
    >
      <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" />
      <span>
        Posting a {what} costs <strong className="font-semibold text-ink-900 dark:text-white">{formatPrice(fee)}</strong>. You pay when you post.
      </span>
    </p>
  );
}
