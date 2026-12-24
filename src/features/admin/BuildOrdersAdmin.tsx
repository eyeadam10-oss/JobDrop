import { useState } from 'react';
import { Download, Mail, Phone, ReceiptText, Save, UserRound } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { Photo } from '@/components/ui/Photo';
import { Pill } from '@/components/ui/Pill';
import { compactSelectClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { buildPhotoUrl, openBuildDownload } from '@/features/build/buildData';
import { useProfileLinks } from '@/features/profiles/profileContext';
import { formatPence } from '@/features/shop/shopOptions';
import { cx, errorMessage, timeAgo } from '@/lib/utils';
import type { BuildOrder, BuildOrderStatus } from '@/types';
import { EmptyHub, SearchBox } from './AdminHubs';
import type { BuildOrdersAdminApi } from './useBuildOrders';

/** What each order status means to the team. */
const BUILD_ORDER_STATUSES: { id: BuildOrderStatus; label: string; className: string }[] = [
  { id: 'paid', label: 'New: paid', className: 'bg-accent-100 text-accent-800 dark:bg-accent-500/15 dark:text-accent-300' },
  { id: 'in_progress', label: 'Being set up', className: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
  { id: 'done', label: 'Done', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' },
  { id: 'cancelled', label: 'Cancelled', className: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300' },
  { id: 'refunded', label: 'Refunded', className: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300' },
];

type Filter = 'open' | BuildOrderStatus | 'all';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'open', label: 'To do' },
  ...BUILD_ORDER_STATUSES.map((status) => ({ id: status.id as Filter, label: status.label })),
  { id: 'all', label: 'All' },
];

const isOpen = (order: BuildOrder) => order.status === 'paid' || order.status === 'in_progress';
const matches = (order: BuildOrder, filter: Filter) => (filter === 'all' ? true : filter === 'open' ? isOpen(order) : order.status === filter);
const statusOf = (status: BuildOrderStatus) => BUILD_ORDER_STATUSES.find((item) => item.id === status) ?? BUILD_ORDER_STATUSES[0];

const paidOn = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

/** Admin Control → JobDrop Build → Orders: paid ready-made products and personal offers, to set up for the buyer. */
export function BuildOrdersHub({ api }: { api: BuildOrdersAdminApi }) {
  const [filter, setFilter] = useState<Filter>('open');
  const [search, setSearch] = useState('');

  if (api.notSetUp) return <EmptyHub icon={ReceiptText} text="Orders aren't set up in the database yet. Run supabase/017_build_products.sql in Supabase." />;
  if (!api.loaded) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading orders…</p>;
  if (api.loadError) return <FormError message={`Orders couldn't load (${api.loadError}). Reload the page to try again.`} />;
  if (api.orders.length === 0) {
    return <EmptyHub icon={ReceiptText} text="No orders yet. When someone pays for a ready-made product or a personal price, it appears here and is emailed to jobdrop.work@gmail.com." />;
  }

  const query = search.trim().toLowerCase();
  const found = (order: BuildOrder) =>
    !query ||
    [order.title, order.buyerName, order.buyerEmail, order.phone ?? '', `b-${order.orderNumber}`, String(order.orderNumber)].some((text) =>
      text.toLowerCase().includes(query),
    );
  const shown = api.orders.filter((order) => matches(order, filter) && found(order));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Which orders">
        {FILTERS.map((option) => (
          <Pill key={option.id} size="sm" tone="accent" active={filter === option.id} onClick={() => setFilter(option.id)}>
            {option.label} <span className="opacity-70">{api.orders.filter((order) => matches(order, option.id)).length}</span>
          </Pill>
        ))}
      </div>
      <SearchBox value={search} onChange={setSearch} placeholder="Search by order number, product, buyer or email" />
      <p className="text-xs text-ink-500 dark:text-ink-400">
        Contact each buyer to set up what they bought, then mark it done. To give money back, refund the payment in Stripe first, then mark the order
        "Refunded": the buyer can then no longer download its file. Your notes are never shown to the buyer.
      </p>

      {shown.length === 0 ? (
        <EmptyHub icon={ReceiptText} text={query ? 'No order matches that search.' : 'No orders in this view.'} />
      ) : (
        <ul className="space-y-3">
          {shown.map((order) => (
            <OrderCard key={order.id} order={order} api={api} />
          ))}
        </ul>
      )}
    </div>
  );
}

function OrderCard({ order, api }: { order: BuildOrder; api: BuildOrdersAdminApi }) {
  const { open } = useProfileLinks();
  const [status, setStatus] = useState<BuildOrderStatus>(order.status);
  const [note, setNote] = useState(order.staffNote);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changed = status !== order.status || note.trim() !== order.staffNote;
  const badge = statusOf(order.status);
  const subject = encodeURIComponent(`Your JobDrop Build order B-${order.orderNumber}`);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await api.updateOrder(order.id, status, note.trim());
      setNote(note.trim());
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    if (!order.downloadPath || !order.downloadName) return;
    setError('');
    try {
      await openBuildDownload(order.downloadPath, order.downloadName);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <li className={cx('rounded-xl border p-4', order.status === 'paid' ? 'border-accent-300 dark:border-accent-500/40' : 'border-ink-200 dark:border-ink-700')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="h-12 w-14 shrink-0 overflow-hidden rounded-lg bg-ink-100 dark:bg-ink-800">
            <Photo photo={{ src: order.photo ? buildPhotoUrl(order.photo) : '', alt: '' }} fallbackIcon={ReceiptText} className="h-full w-full" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-ink-900 dark:text-white">
              B-{order.orderNumber} · {order.title}
            </p>
            <p className="mt-0.5 text-xs text-ink-600 dark:text-ink-300">
              {formatPence(order.amountPence)} {order.offerId ? '· personal price' : '· ready-made product'}
              {order.paidAt && (
                <span title={paidOn(order.paidAt)}>
                  {' '}
                  · paid {timeAgo(order.paidAt)} ({paidOn(order.paidAt)})
                </span>
              )}
            </p>
          </div>
        </div>
        <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', badge.className)}>{badge.label}</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-ink-700 dark:text-ink-200">{order.buyerName || 'Buyer'}</span>
        {order.buyerEmail && (
          <a href={`mailto:${order.buyerEmail}?subject=${subject}`} className={cx(secondaryButtonClass, 'px-2.5 py-1.5')}>
            <Mail className="h-3.5 w-3.5" aria-hidden="true" /> {order.buyerEmail}
          </a>
        )}
        {order.phone && (
          <a href={`tel:${order.phone.replace(/[^\d+]/g, '')}`} className={cx(secondaryButtonClass, 'px-2.5 py-1.5')}>
            <Phone className="h-3.5 w-3.5" aria-hidden="true" /> {order.phone}
          </a>
        )}
        {order.userId && (
          <button type="button" onClick={() => order.userId && open(order.userId)} className={cx(secondaryButtonClass, 'px-2.5 py-1.5')}>
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" /> Open profile
          </button>
        )}
        {order.downloadPath && order.downloadName && (
          <button type="button" onClick={() => void download()} className={cx(secondaryButtonClass, 'px-2.5 py-1.5')}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> File bought: {order.downloadName}
          </button>
        )}
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-start">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-600 dark:text-ink-300">Where it is up to</span>
          <select value={status} onChange={(event) => setStatus(event.target.value as BuildOrderStatus)} className={cx(compactSelectClass, 'w-full')}>
            {BUILD_ORDER_STATUSES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-600 dark:text-ink-300">Team notes (only the team sees these)</span>
          <textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="e.g. Training booked for Tuesday 10am"
            className={cx(inputClass, 'resize-y py-2 text-xs')}
          />
        </label>
      </div>

      <FormError message={error} className="mt-2" />

      <div className="mt-3">
        <button type="button" disabled={!changed || busy} onClick={() => void save()} className={cx(primaryButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-50')}>
          <Save className="h-3.5 w-3.5" aria-hidden="true" /> Save
        </button>
      </div>
    </li>
  );
}
