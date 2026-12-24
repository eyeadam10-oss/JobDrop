import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Hammer, Loader2, PackageSearch } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormError } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { Photo } from '@/components/ui/Photo';
import { cardClass, primaryButtonClass } from '@/components/ui/styles';
import { formatPence } from '@/features/shop/shopOptions';
import { cx, errorMessage } from '@/lib/utils';
import type { BuildOrder, BuildOrderStatus } from '@/types';
import { buildPhotoUrl, confirmBuildPayment, openBuildDownload, useMyBuildOrders } from './buildData';
import { BUILD_EMAIL } from './buildOptions';

/** What each order status means to the buyer. */
const STATUS_TEXT: Record<BuildOrderStatus, { label: string; text: string; className: string }> = {
  paid: {
    label: 'Paid',
    text: 'The JobDrop team will contact you soon to set it up.',
    className: 'bg-accent-100 text-accent-800 dark:bg-accent-500/15 dark:text-accent-300',
  },
  in_progress: { label: 'Being set up', text: 'The team is setting it up for you.', className: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
  done: { label: 'Done', text: '', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' },
  cancelled: { label: 'Cancelled', text: '', className: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300' },
  refunded: { label: 'Refunded', text: 'Your money has been refunded.', className: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300' },
};

const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]+$/;

/** JobDrop Build → My purchases. Stripe sends buyers back here (?session_id=…) after paying. */
export default function MyPurchasesPage({ onBrowse }: { onBrowse: () => void }) {
  const { profile } = useAuth();
  const mine = useMyBuildOrders(profile);
  const [notice, setNotice] = useState<{ tone: 'green' | 'amber' | 'red'; text: string } | null>(null);
  const checked = useRef(false);
  const reload = mine.reload;

  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');
    if (!sessionId || !SESSION_ID.test(sessionId)) return;
    window.history.replaceState(null, '', window.location.pathname);
    setNotice({ tone: 'amber', text: 'Checking your payment…' });
    confirmBuildPayment(sessionId)
      .then((result) => {
        if (result.status === 'paid' || result.status === 'already_recorded') {
          setNotice({ tone: 'green', text: `Payment received, thank you! Your order${result.orderNumber ? ` B-${result.orderNumber}` : ''} is below.` });
          void reload();
        } else if (result.status === 'unpaid') {
          setNotice({ tone: 'amber', text: "Stripe hasn't confirmed your payment yet. Your order will appear here as soon as it does, usually within a few minutes." });
        } else {
          setNotice({ tone: 'red', text: `Your payment went through, but we couldn't find your order. Email ${BUILD_EMAIL} and we'll sort it out.` });
        }
      })
      .catch((error: unknown) => setNotice({ tone: 'red', text: errorMessage(error) }));
  }, [reload]);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="JobDrop Build" eyebrowIcon={<Hammer />} title="My purchases" description="Ready-made products and personal offers you have bought, with your downloads." />

      {notice && (
        <p
          role="status"
          className={cx(
            'flex items-center gap-2 rounded-2xl border p-4 text-sm font-medium',
            notice.tone === 'green' && 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
            notice.tone === 'amber' && 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
            notice.tone === 'red' && 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300',
          )}
        >
          {notice.tone === 'green' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
          {notice.text}
        </p>
      )}

      {mine.notSetUp ? (
        <p className={cx(cardClass, 'p-5 text-sm text-ink-600 dark:text-ink-300')}>Purchases are not switched on yet. Please check back soon.</p>
      ) : !mine.loaded ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading your purchases…
        </p>
      ) : mine.loadError ? (
        <FormError message={`Your purchases couldn't load (${mine.loadError}). Reload the page to try again.`} />
      ) : mine.orders.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title="Nothing bought yet"
          text="When you buy a ready-made product or pay for a personal offer, it appears here."
          action={
            <button type="button" onClick={onBrowse} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}>
              See ready-made products
            </button>
          }
        />
      ) : (
        <ul className="space-y-3">
          {mine.orders.map((order) => (
            <PurchaseRow key={order.id} order={order} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PurchaseRow({ order }: { order: BuildOrder }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const status = STATUS_TEXT[order.status];
  const canDownload = order.downloadPath && order.downloadName && order.status !== 'refunded';

  const download = async () => {
    if (!order.downloadPath || !order.downloadName) return;
    setBusy(true);
    setError('');
    try {
      await openBuildDownload(order.downloadPath, order.downloadName);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={cx(cardClass, 'flex flex-col gap-4 p-4 sm:flex-row sm:items-center')}>
      <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg bg-ink-100 dark:bg-ink-800">
        <Photo photo={{ src: order.photo ? buildPhotoUrl(order.photo) : '', alt: order.title }} fallbackIcon={Hammer} className="h-full w-full" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink-900 dark:text-white">{order.title}</p>
        <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
          Order B-{order.orderNumber} · {formatPence(order.amountPence)} · paid{' '}
          {order.paidAt ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(order.paidAt)) : ''}
          {order.offerId && ' · personal offer'}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
          <span className={cx('rounded-full px-2 py-0.5 font-semibold', status.className)}>{status.label}</span>
          {status.text && !(order.status === 'paid' && canDownload) && <span className="text-ink-600 dark:text-ink-300">{status.text}</span>}
        </p>
        <FormError message={error} className="mt-1.5" />
      </div>
      {canDownload && (
        <button type="button" onClick={() => void download()} disabled={busy} className={cx(primaryButtonClass, 'shrink-0 px-4 py-2.5 text-sm disabled:opacity-60')}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download {order.downloadName}
        </button>
      )}
    </li>
  );
}
