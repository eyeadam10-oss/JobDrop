import { useState } from 'react';
import { CreditCard, Download, Loader2, LogIn, Wrench } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { FormError } from '@/components/ui/Field';
import { primaryButtonClass } from '@/components/ui/styles';
import { formatPence } from '@/features/shop/shopOptions';
import { cx, errorMessage } from '@/lib/utils';
import { startBuildCheckout } from './buildData';

interface Props {
  pricePence: number;
  /** The file buyers download straight after paying, if there is one. */
  downloadName: string | null;
  target: { productId: string } | { offerId: string };
  /** Why it can't be bought right now (e.g. an offer that has ended); hides the button. */
  unavailable?: string;
}

/** The price and the button to pay by card, with the agreement UK law needs before a download. */
export function BuyBox({ pricePence, downloadName, target, unavailable }: Props) {
  const { signedIn, openAuth } = useAuth();
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const buy = async () => {
    setError('');
    if (!signedIn) {
      openAuth('login', 'Log in or create a free account to buy from JobDrop Build. Your purchases and downloads are kept in My purchases.');
      return;
    }
    if (downloadName && !consent) {
      setError('Please tick the box to agree that your download can start straight away.');
      return;
    }
    setBusy(true);
    try {
      await startBuildCheckout(target, Boolean(downloadName) && consent);
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-ink-200 bg-ink-50 p-4 dark:border-ink-700 dark:bg-ink-800/60">
      <p className="font-display text-3xl font-semibold text-ink-900 dark:text-white">{formatPence(pricePence)}</p>
      <p className="flex items-start gap-2 text-sm text-ink-600 dark:text-ink-300">
        {downloadName ? (
          <>
            <Download className="mt-0.5 h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden="true" />
            <span>
              Includes <strong className="font-semibold text-ink-900 dark:text-white">{downloadName}</strong>, ready to download as soon as you have paid.
            </span>
          </>
        ) : (
          <>
            <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden="true" />
            <span>After you pay, the JobDrop team contacts you to set it up for your business and show you how to use it.</span>
          </>
        )}
      </p>

      {unavailable ? (
        <p className="rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">{unavailable}</p>
      ) : (
        <>
          {downloadName && signedIn && (
            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ink-700 dark:text-ink-300">
              <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-accent-600" />
              <span>
                I want to download it straight away. I understand that once the download starts, I lose my right to cancel and get a refund for
                it (unless it is faulty).
              </span>
            </label>
          )}
          <FormError message={error} />
          <button type="button" onClick={() => void buy()} disabled={busy} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : signedIn ? <CreditCard className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {busy ? 'Opening the payment page…' : signedIn ? `Buy for ${formatPence(pricePence)}` : 'Log in to buy'}
          </button>
          <p className="text-center text-[11px] text-ink-500 dark:text-ink-400">Pay securely by card through Stripe.</p>
        </>
      )}
    </div>
  );
}
