// Prices, sales and bundles as members see them: on the Sell and Advertise pages, My Listings and My Adverts.
import { useState } from 'react';
import { CreditCard, Loader2, Package, Tag } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { cardClass, primaryButtonClass } from '@/components/ui/styles';
import { startBundleCheckout, type BundleBackPage } from '@/lib/payments';
import { cx, errorMessage } from '@/lib/utils';
import { bundleSaving, formatPence, perPostText, postsText, saleEndText, saleText, usePostingFees, type PaidKind } from './postingFees';

/** What a post costs now, in bold; during a sale the normal price is crossed out beside it. */
export function FeePrice({ kind }: { kind: PaidKind }) {
  const fee = usePostingFees().fee(kind);
  return (
    <>
      <strong>{fee.price}</strong>
      {fee.onSale && (
        <>
          {' '}
          <span className="text-ink-400 line-through dark:text-ink-500">
            <span className="sr-only">usually </span>
            {fee.regularPrice}
          </span>{' '}
          ({saleText(fee)})
        </>
      )}
    </>
  );
}

/** A small "Sale" label with the sale's end, shown beside a price while a sale is on. */
export function SaleTag({ kind, className }: { kind: PaidKind; className?: string }) {
  const fee = usePostingFees().fee(kind);
  if (!fee.onSale) return null;
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
        className,
      )}
    >
      <Tag className="h-3 w-3" aria-hidden="true" />
      Sale: {fee.price} instead of {fee.regularPrice}
      {fee.saleEndsAt && ` until ${saleEndText(fee.saleEndsAt)}`}
    </span>
  );
}

/**
 * The member's bundle posts left, and the bundles on offer to buy, for one kind of post. Shows nothing
 * when there are neither, or while posting that kind is free. After paying, Stripe sends them back to `back`.
 */
export function BundleOffers({ kind, back }: { kind: PaidKind; back: BundleBackPage }) {
  const fees = usePostingFees();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const offers = fees.bundles.filter((bundle) => bundle.kind === kind && bundle.active).sort((a, b) => a.posts - b.posts);
  const left = fees.credits[kind];
  const regular = fees.settings[kind].pricePence;
  // While the team has switched the fee off, posting is free: no bundles are sold, and bundle posts are kept for later.
  if (fees.fee(kind).free || (offers.length === 0 && left === 0)) return null;

  const what = kind === 'advert' ? 'post an advert' : 'list an item';
  const headingId = `bundles-${kind}`;

  const buy = async (id: string) => {
    setBusy(id);
    setError('');
    try {
      await startBundleCheckout(id, back);
    } catch (problem) {
      setError(errorMessage(problem));
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby={headingId} className={cx(cardClass, 'p-5 sm:p-6')}>
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-500/15 text-accent-700 dark:text-accent-400">
          <Package className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id={headingId} className="font-bold text-ink-900 dark:text-white">
            {left > 0 ? `You have ${postsText(kind, left)} left in your bundle` : 'Posting more than one? Save with a bundle'}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-ink-400">
            {left > 0
              ? `Each one is already paid for: ${what} and it goes live straight away, with nothing to pay. Bundle posts never run out.`
              : 'Pay once by card, then post whenever you like. Bundle posts never run out.'}
          </p>
        </div>
      </div>

      {offers.length > 0 && (
        <>
          {left > 0 && <p className="mt-4 text-sm font-semibold text-ink-700 dark:text-ink-200">Need more? Buy another bundle:</p>}
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((bundle) => {
              const saving = bundleSaving(bundle, regular);
              return (
                <li key={bundle.id} className="flex flex-col rounded-2xl border border-ink-200 p-4 dark:border-ink-700">
                  <p className="text-sm font-semibold text-ink-900 dark:text-white">{postsText(kind, bundle.posts)}</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-ink-900 dark:text-white">{formatPence(bundle.pricePence)}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-500 dark:text-ink-400">
                    {perPostText(bundle)}
                    {saving > 0 && (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                        Save {saving}%
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => void buy(bundle.id)}
                    disabled={busy !== null}
                    className={cx(primaryButtonClass, 'mt-3 px-3.5 py-2 text-xs disabled:opacity-60')}
                  >
                    {busy === bundle.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CreditCard className="h-3.5 w-3.5" />}
                    {busy === bundle.id ? 'Opening secure payment…' : `Buy for ${formatPence(bundle.pricePence)}`}
                  </button>
                </li>
              );
            })}
          </ul>
          <FormError message={error} className="mt-3" />
          <p className="mt-3 text-xs leading-relaxed text-ink-500 dark:text-ink-400">
            You pay by card on Stripe's secure page, and the posts are added to your account as soon as the payment goes through. They're for
            your account only. Section 1.5 of the Terms explains bundles.
          </p>
        </>
      )}
    </section>
  );
}
