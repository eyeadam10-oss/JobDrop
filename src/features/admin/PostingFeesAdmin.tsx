import { useState } from 'react';
import { BadgePoundSterling, CreditCard, Gift } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { CHARGEABLE_POSTS, usePostingFees, type ChargeableKind } from '@/features/sections/postingFees';
import { cx, errorMessage, timeAgo } from '@/lib/utils';
import { EmptyHub } from './AdminHubs';

/** Admin Control → Staff → Posting fees: charge for Job Adverts and Marketplace items, or let people post them for free. */
export function PostingFeesHub() {
  const api = usePostingFees();
  const [busy, setBusy] = useState<ChargeableKind | null>(null);
  const [error, setError] = useState('');

  if (api.notSetUp) {
    return (
      <EmptyHub
        icon={BadgePoundSterling}
        text="The fee switches aren't set up in the database yet, so Job Adverts and Marketplace items are still charged. Run supabase/024_posting_fees.sql in Supabase."
      />
    );
  }
  if (!api.loaded) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading the switches…</p>;

  const change = async (kind: ChargeableKind, charged: boolean) => {
    setBusy(kind);
    setError('');
    try {
      await api.setCharged(kind, charged);
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-ink-600 dark:text-ink-300">
        Turn a fee off to let people post for free: a new post goes live straight away, without Stripe, and drafts can be published for free from
        My Adverts or My Listings. Turn it back on to charge again: new posts then wait for payment, as before. Posts already live stay live
        either way, and nobody is charged for a post made while the fee was off. Quick Jobs are always free. Visitors see a change the next time
        they open JobDrop.
      </p>
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        Before you switch a fee back to Charged: the Terms (section 1.5) promise to announce it on JobDrop at least 7 days before it comes back on.
      </p>
      <FormError message={error} />
      <ul className="space-y-3">
        {CHARGEABLE_POSTS.map((post) => {
          const state = api.switches[post.kind];
          const charged = state.charged;
          const labelId = `posting-fee-${post.kind}`;
          return (
            <li
              key={post.kind}
              className={cx(
                'flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:p-5',
                charged ? 'border-ink-200 dark:border-ink-700' : 'border-emerald-200 dark:border-emerald-500/30',
              )}
            >
              <div className="min-w-0 flex-1">
                <p id={labelId} className="flex items-center gap-2 font-bold text-ink-900 dark:text-white">
                  {charged ? (
                    <CreditCard className="h-4 w-4 text-accent-700 dark:text-accent-400" aria-hidden="true" />
                  ) : (
                    <Gift className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  )}
                  {post.name}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-ink-400">When charged: {post.includes}</p>
                <p className={cx('mt-2 text-xs font-semibold', charged ? 'text-ink-600 dark:text-ink-300' : 'text-emerald-700 dark:text-emerald-400')}>
                  {charged ? 'Charged: posters pay with Stripe' : 'Free: posts go live without payment'}
                  {state.updatedAt && ` · changed ${timeAgo(state.updatedAt)}`}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={charged}
                aria-labelledby={labelId}
                disabled={busy !== null}
                onClick={() => void change(post.kind, !charged)}
                className="flex shrink-0 items-center gap-3 self-start rounded-full text-sm font-semibold text-ink-700 disabled:opacity-60 sm:self-center dark:text-ink-200"
              >
                <span
                  aria-hidden="true"
                  className={cx('relative inline-flex h-7 w-12 items-center rounded-full transition', charged ? 'bg-accent-700 dark:bg-accent-500' : 'bg-ink-300 dark:bg-ink-600')}
                >
                  <span className={cx('inline-block h-5 w-5 rounded-full bg-white shadow transition', charged ? 'translate-x-6' : 'translate-x-1')} />
                </span>
                <span className="w-24 text-left">{busy === post.kind ? 'Saving…' : charged ? 'Charged' : 'Free'}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
