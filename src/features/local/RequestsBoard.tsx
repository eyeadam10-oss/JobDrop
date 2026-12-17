import { useMemo, useState } from 'react';
import { Inbox, Search } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canManage, canPost, canReport, canTakeWork } from '@/auth/permissions';
import { EmptyState, NoResults } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { primaryButtonClass } from '@/components/ui/styles';
import { TRADES } from '@/constants';
import { cx } from '@/lib/utils';
import type { NewWorker, ServiceRequest, Trade, Worker } from '@/types';
import RequestCard from './RequestCard';
import WorkerStrip from './WorkerStrip';

interface Props {
  requests: ServiceRequest[];
  workers: Worker[];
  highlightId: string | null;
  onAdvanceStatus: (id: string) => void;
  onRemoveRequest: (id: string) => void;
  onReport: (targetName: string) => void;
  onAddWorker: (worker: NewWorker) => Promise<void>;
  onGoToPost: () => void;
  /** Trade to filter by when the board opens, e.g. after clicking a trade on the front page. */
  initialTrade?: Trade | 'All';
}

export default function RequestsBoard({
  requests,
  workers,
  highlightId,
  onAdvanceStatus,
  onRemoveRequest,
  onReport,
  onAddWorker,
  onGoToPost,
  initialTrade = 'All',
}: Props) {
  const { profile, signedIn, openAuth } = useAuth();
  const [tradeFilter, setTradeFilter] = useState<Trade | 'All'>(initialTrade);
  const [search, setSearch] = useState('');

  const query = search.trim().toLowerCase();
  const hasActiveFilters = tradeFilter !== 'All' || query !== '';

  const filtered = useMemo(
    () =>
      requests
        .filter((request) => tradeFilter === 'All' || request.trade === tradeFilter)
        .filter((request) => !query || [request.location, request.details, request.trade].some((text) => text.toLowerCase().includes(query)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [requests, tradeFilter, query],
  );

  const loginToPickUp = () => openAuth('login', 'Log in or create a Worker account to pick up quick jobs.');

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="eyebrow text-accent-700 dark:text-accent-400">LocalBridge · Quick jobs</p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white sm:text-4xl">LocalBridge Dashboard</h1>
            <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">Quick jobs from local customers who need a hand.</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400 dark:text-ink-500" />
            <input
              type="search"
              aria-label="Search quick jobs"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search location or keyword…"
              className="w-full rounded-lg border border-ink-300 bg-white py-2 pl-9 pr-3 text-sm text-ink-900 placeholder:text-ink-400 focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-600/20 dark:border-ink-600 dark:bg-ink-900 dark:text-ink-100 dark:placeholder:text-ink-500 dark:focus:border-accent-400 dark:focus:ring-accent-400/20"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by trade">
          {(['All', ...TRADES] as const).map((trade) => (
            <Pill key={trade} size="sm" active={tradeFilter === trade} onClick={() => setTradeFilter(trade)}>
              {trade}
            </Pill>
          ))}
        </div>
      </section>

      {filtered.length === 0 ? (
        hasActiveFilters ? (
          <NoResults>No quick jobs match that filter or search yet.</NoResults>
        ) : (
          <EmptyState
            icon={Inbox}
            title="No quick jobs posted yet"
            text={canPost(profile) ? 'Be the first — post a job request and local pros will see it here.' : 'New quick jobs from local customers will appear here. Check back soon.'}
            action={
              canPost(profile) && (
                <button type="button" onClick={onGoToPost} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
                  Post a Request
                </button>
              )
            }
          />
        )
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {filtered.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              highlighted={highlightId === request.id}
              canManage={canManage(profile, request.posterId)}
              canReport={canReport(profile, request.posterId)}
              isGuest={!signedIn}
              onAdvanceStatus={() => onAdvanceStatus(request.id)}
              onRemove={() => onRemoveRequest(request.id)}
              onReport={() => onReport(request.name)}
              onLogin={loginToPickUp}
            />
          ))}
        </ul>
      )}

      {profile && <WorkerStrip workers={workers} canAdd={canTakeWork(profile)} onAddWorker={onAddWorker} />}
    </div>
  );
}
