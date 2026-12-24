import { useState } from 'react';
import { Hammer, Mail, PackageSearch, Phone, Save, Trash2, UserRound } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { compactSelectClass, dangerOutlineButtonClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { BUILD_NEED_LABELS, BUILD_STATUSES } from '@/features/build/buildOptions';
import { useProfileLinks } from '@/features/profiles/profileContext';
import { cx, errorMessage, timeAgo } from '@/lib/utils';
import type { BuildProduct, BuildRequest, BuildStatus } from '@/types';
import { EmptyHub, SearchBox } from './AdminHubs';
import { BuildOfferPanel } from './BuildOfferPanel';
import type { BuildOrdersAdminApi } from './useBuildOrders';
import type { BuildRequestsApi } from './useBuildRequests';

/** Still being dealt with: not done and not declined. */
const isOpen = (request: BuildRequest) => request.status !== 'done' && request.status !== 'declined';

type Filter = 'open' | BuildStatus | 'all';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'open', label: 'Open' },
  ...BUILD_STATUSES.map((status) => ({ id: status.id as Filter, label: status.label })),
  { id: 'all', label: 'All' },
];

const matches = (request: BuildRequest, filter: Filter) =>
  filter === 'all' ? true : filter === 'open' ? isOpen(request) : request.status === filter;

const statusOf = (status: BuildStatus) => BUILD_STATUSES.find((item) => item.id === status) ?? BUILD_STATUSES[0];

const sentOn = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(
    new Date(iso),
  );

/** Admin Control → JobDrop Build → Requests: messages from businesses, to answer and keep track of. */
export function BuildRequestsHub({ api, orders, products }: { api: BuildRequestsApi; orders: BuildOrdersAdminApi; products: BuildProduct[] }) {
  const [filter, setFilter] = useState<Filter>('open');
  const [search, setSearch] = useState('');

  if (api.notSetUp) {
    return <EmptyHub icon={Hammer} text="JobDrop Build isn't set up in the database yet. Run supabase/016_jobdrop_build.sql in Supabase." />;
  }
  if (!api.loaded) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading requests…</p>;
  if (api.loadError) return <FormError message={`Requests couldn't load (${api.loadError}). Reload the page to try again.`} />;
  if (api.requests.length === 0) {
    return <EmptyHub icon={Hammer} text="No requests yet. When someone sends a message from the JobDrop Build page, it appears here and is emailed to jobdrop.work@gmail.com." />;
  }

  const query = search.trim().toLowerCase();
  const found = (request: BuildRequest) =>
    !query || [request.name, request.business, request.email, request.phone, request.message].some((text) => text.toLowerCase().includes(query));
  const shown = api.requests.filter((request) => matches(request, filter) && found(request));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Which requests">
        {FILTERS.map((option) => (
          <Pill key={option.id} size="sm" tone="accent" active={filter === option.id} onClick={() => setFilter(option.id)}>
            {option.label} <span className="opacity-70">{api.requests.filter((request) => matches(request, option.id)).length}</span>
          </Pill>
        ))}
      </div>
      <SearchBox value={search} onChange={setSearch} placeholder="Search by name, business, email or message" />
      <p className="text-xs text-ink-500 dark:text-ink-400">
        Each request is also emailed to jobdrop.work@gmail.com: reply to that email to answer them. Mark here where each one is up to; your notes are
        never shown to the sender.
      </p>

      {shown.length === 0 ? (
        <EmptyHub icon={Hammer} text={query ? 'No request matches that search.' : 'No requests in this view.'} />
      ) : (
        <ul className="space-y-3">
          {shown.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              api={api}
              orders={orders}
              product={products.find((product) => product.id === request.productId) ?? null}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function RequestCard({
  request,
  api,
  orders,
  product,
}: {
  request: BuildRequest;
  api: BuildRequestsApi;
  orders: BuildOrdersAdminApi;
  product: BuildProduct | null;
}) {
  const { open } = useProfileLinks();
  const [status, setStatus] = useState<BuildStatus>(request.status);
  const [note, setNote] = useState(request.staffNote);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const changed = status !== request.status || note !== request.staffNote;
  const badge = statusOf(request.status);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await api.update(request.id, status, note.trim());
      setNote(note.trim());
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await api.remove(request.id);
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  };

  const replySubject = encodeURIComponent('Your JobDrop Build request');

  return (
    <li className={cx('rounded-xl border p-4', request.status === 'new' ? 'border-accent-300 dark:border-accent-500/40' : 'border-ink-200 dark:border-ink-700')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-ink-900 dark:text-white">
            {request.name}
            {request.business && <span className="font-normal text-ink-500 dark:text-ink-400"> · {request.business}</span>}
          </p>
          <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400" title={sentOn(request.createdAt)}>
            Sent {timeAgo(request.createdAt)} · {sentOn(request.createdAt)}
          </p>
        </div>
        <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', badge.className)}>{badge.label}</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        <a href={`mailto:${request.email}?subject=${replySubject}`} className={cx(secondaryButtonClass, 'px-2.5 py-1.5')}>
          <Mail className="h-3.5 w-3.5" aria-hidden="true" /> {request.email}
        </a>
        {request.phone && (
          <a href={`tel:${request.phone.replace(/[^\d+]/g, '')}`} className={cx(secondaryButtonClass, 'px-2.5 py-1.5')}>
            <Phone className="h-3.5 w-3.5" aria-hidden="true" /> {request.phone}
          </a>
        )}
        {request.userId && (
          <button type="button" onClick={() => request.userId && open(request.userId)} className={cx(secondaryButtonClass, 'px-2.5 py-1.5')}>
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" /> JobDrop member: open profile
          </button>
        )}
      </div>

      {(request.needs.length > 0 || request.website) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          {request.needs.map((need) => (
            <span key={need} className="rounded-full bg-ink-100 px-2 py-0.5 font-semibold text-ink-700 dark:bg-ink-800 dark:text-ink-200">
              {BUILD_NEED_LABELS[need]}
            </span>
          ))}
          {request.website && <span className="text-ink-500 dark:text-ink-400">Website now: {request.website}</span>}
        </div>
      )}

      {request.productId && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-accent-800 dark:text-accent-300">
          <PackageSearch className="h-3.5 w-3.5" aria-hidden="true" />
          {product ? `About the ready-made product "${product.title}"` : 'About a ready-made product that has since been removed'}
        </p>
      )}

      <p className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-ink-50 p-3 text-sm leading-relaxed text-ink-800 dark:bg-ink-800 dark:text-ink-200">
        {request.message}
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-start">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-600 dark:text-ink-300">Where it is up to</span>
          <select value={status} onChange={(event) => setStatus(event.target.value as BuildStatus)} className={cx(compactSelectClass, 'w-full')}>
            {BUILD_STATUSES.map((option) => (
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
            maxLength={2000}
            rows={2}
            placeholder="e.g. Called on Monday, sending a quote for a website and rota tool"
            className={cx(inputClass, 'resize-y py-2 text-xs')}
          />
        </label>
      </div>

      <BuildOfferPanel request={request} product={product} offers={orders.offers.filter((offer) => offer.requestId === request.id)} api={orders} />

      <FormError message={error} className="mt-2" />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" disabled={!changed || busy} onClick={() => void save()} className={cx(primaryButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-50')}>
          <Save className="h-3.5 w-3.5" aria-hidden="true" /> Save
        </button>
        {confirming ? (
          <>
            <span className="text-xs font-semibold text-ink-700 dark:text-ink-200">Remove this request for good?</span>
            <button type="button" disabled={busy} onClick={() => void remove()} className={cx(dangerOutlineButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-60')}>
              Yes, remove
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
              Keep it
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className={cx(dangerOutlineButtonClass, 'px-3 py-1.5 text-xs')}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
          </button>
        )}
      </div>
    </li>
  );
}
