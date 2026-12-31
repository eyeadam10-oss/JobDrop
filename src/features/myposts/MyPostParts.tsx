// Pieces shared by My Quick Jobs and My Adverts.
import { useState, type ReactNode } from 'react';
import { CheckCircle2, Clock3, CreditCard, FileClock, Loader2, Package, Send, Trash2 } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { dangerOutlineButtonClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { formatLongDate, type ListingState } from '@/lib/listing';
import { cx, errorMessage } from '@/lib/utils';

const BADGES: Record<ListingState, { classes: string; icon: typeof Clock3 }> = {
  draft: {
    classes: 'bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
    icon: FileClock,
  },
  live: {
    classes: 'bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
    icon: CheckCircle2,
  },
  expired: {
    classes: 'bg-ink-100 text-ink-600 ring-ink-200 dark:bg-ink-800 dark:text-ink-300 dark:ring-ink-700',
    icon: Clock3,
  },
};

/**
 * "Draft · not paid yet" (or "not published yet", for free posts), "Live until 1 January 2027" or "Ended 1 January 2027".
 * `untilSold`: a Marketplace item, which has no end date: "Live until it sells".
 */
export function ListingBadge({ state, expiresAt, free = false, untilSold = false }: { state: ListingState; expiresAt: string | null; free?: boolean; untilSold?: boolean }) {
  const { classes, icon: Icon } = BADGES[state];
  const text =
    state === 'draft'
      ? free
        ? 'Draft · not published yet'
        : 'Draft · not paid yet'
      : state === 'live'
        ? expiresAt
          ? `Live until ${formatLongDate(expiresAt)}`
          : untilSold
            ? 'Live until it sells'
            : 'Live'
        : `Ended ${expiresAt ? formatLongDate(expiresAt) : ''}`;
  return (
    <span className={cx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1', classes)}>
      <Icon className="h-3.5 w-3.5" aria-hidden /> {text}
    </span>
  );
}

/** The outline of one post on the My… pages. */
export function MyPostCard({ highlighted, children }: { highlighted?: boolean; children: ReactNode }) {
  return (
    <li
      className={cx(
        'rounded-2xl border bg-white p-5 shadow-sm transition-colors dark:bg-ink-900',
        highlighted ? 'border-accent-400 ring-2 ring-accent-400/30 dark:border-accent-500' : 'border-ink-200 dark:border-ink-800',
      )}
    >
      {children}
    </li>
  );
}

/**
 * Opens Stripe's payment page; or, for a free quick job (`free`) or a post paid with a bundle post
 * (`bundle`), publishes it here. Stripe's page replaces this one, so a card payment only ever has to
 * show a failure.
 */
export function PayButton({ label, onPay, free = false, bundle = false }: { label: string; onPay: () => Promise<void>; free?: boolean; bundle?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const publishesHere = free || bundle;

  const pay = async () => {
    setBusy(true);
    setError('');
    try {
      await onPay();
      if (publishesHere) setBusy(false);
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  };

  const Icon = busy ? Loader2 : free ? Send : bundle ? Package : CreditCard;
  return (
    <div className="flex flex-col gap-2">
      <button type="button" onClick={() => void pay()} disabled={busy} className={cx(primaryButtonClass, 'px-3.5 py-2 text-xs disabled:opacity-60')}>
        <Icon className={cx('h-3.5 w-3.5', busy && 'animate-spin')} />
        {busy ? (publishesHere ? 'Publishing…' : 'Opening secure payment…') : label}
      </button>
      <FormError message={error} />
    </div>
  );
}

/**
 * Publish for free while the fee is switched off (onPay then publishes for free); otherwise pay by card,
 * or, while the member has bundle posts of this kind left, publish with one of those instead.
 */
export function PostPayButton({
  free = false,
  freeLabel,
  payLabel,
  bundleLabel,
  bundleLeft,
  onPay,
  onUseBundle,
}: {
  free?: boolean;
  freeLabel: string;
  payLabel: string;
  bundleLabel: string;
  bundleLeft: number;
  onPay: () => Promise<void>;
  onUseBundle?: () => Promise<void>;
}) {
  if (free) return <PayButton free label={freeLabel} onPay={onPay} />;
  return bundleLeft > 0 && onUseBundle ? (
    <PayButton bundle label={`${bundleLabel} (${bundleLeft} left)`} onPay={onUseBundle} />
  ) : (
    <PayButton label={payLabel} onPay={onPay} />
  );
}

/** Remove, with a second click to confirm. */
export function RemovePostButton({ what, note, onRemove }: { what: string; note?: string; onRemove: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await onRemove();
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  };

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={cx(dangerOutlineButtonClass, 'px-3 py-2 text-xs')}>
        <Trash2 className="h-3.5 w-3.5" /> Remove
      </button>
    );
  }

  return (
    <div className="w-full rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-500/30 dark:bg-red-500/10">
      <p className="text-sm font-semibold text-red-700 dark:text-red-300">Remove this {what}? This can't be undone.</p>
      {note && <p className="mt-1 text-xs text-red-700/80 dark:text-red-300/80">{note}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void remove()}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
        >
          <Trash2 className="h-3.5 w-3.5" /> {busy ? 'Removing…' : 'Yes, remove it'}
        </button>
        <button type="button" onClick={() => setConfirming(false)} disabled={busy} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
          Keep it
        </button>
      </div>
      <FormError message={error} className="mt-2" />
    </div>
  );
}
