import { useMemo, useState } from 'react';
import { Inbox, Search } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canManage, canPost, canReport, canTakeWork } from '@/auth/permissions';
import { EmptyState, NoResults } from '@/components/ui/EmptyState';
import { Pill } from '@/components/ui/Pill';
import { RulesCard } from '@/components/ui/Rules';
import { TRADES } from '@/constants';
import { plural } from '@/lib/utils';
import type { Conversation, NewWorker, Profile, ServiceRequest, Trade, Worker } from '@/types';
import PickUpDialog from './PickUpDialog';
import { PICK_UP_DESCRIPTION, PICK_UP_RULES, PICK_UP_RULES_TITLE } from './quickJobRules';
import RequestCard, { type CardAction } from './RequestCard';
import WorkerStrip from './WorkerStrip';

interface Props {
  requests: ServiceRequest[];
  workers: Worker[];
  /** The logged-in person's chats, to show "Open chat" instead of "Pick up job". */
  conversations: Conversation[];
  highlightId: string | null;
  onPickUp: (requestId: string, amount: number | null, note: string) => Promise<void>;
  onOpenChat: (conversationId: string) => void;
  onRemoveRequest: (id: string) => void;
  onReport: (targetName: string) => void;
  onAddWorker: (worker: NewWorker) => Promise<void>;
  /** Opens a worker's profile, if they have one the visitor can see. */
  profileOpener: (userId: string) => (() => void) | null;
  /** Trade to filter by when the board opens, e.g. after clicking a trade on the front page. */
  initialTrade?: Trade | 'All';
}

const LIVE_CHAT = new Set(['open', 'accepted']);

/** What the logged-in person can do with one job; see CardAction. */
function cardAction(request: ServiceRequest, profile: Profile | null, signedIn: boolean, conversations: Conversation[]): CardAction {
  if (!signedIn) return { kind: 'login' };
  if (!profile) return null;

  if (profile.id === request.posterId) {
    const live = conversations.filter((conversation) => conversation.requestId === request.id && LIVE_CHAT.has(conversation.status));
    if (live.length === 0) return request.status === 'matched' ? null : { kind: 'note', text: 'No Workers yet' };
    const agreed = live.find((conversation) => conversation.status === 'accepted');
    return {
      kind: 'open-chat',
      conversationId: (agreed ?? live[0]).id,
      label: agreed ? `Open chat with ${agreed.workerName}` : `Open chat · ${plural(live.length, 'Worker')} interested`,
    };
  }

  if (!canTakeWork(profile)) return null;
  const mine = conversations.find((conversation) => conversation.requestId === request.id && conversation.workerId === profile.id);
  if (mine && LIVE_CHAT.has(mine.status)) {
    return { kind: 'open-chat', conversationId: mine.id, label: mine.status === 'accepted' ? 'You got this job · Open chat' : 'Open chat' };
  }
  if (request.status === 'matched') return { kind: 'note', text: 'Taken' };
  if (mine?.status === 'declined') return { kind: 'note', text: 'Customer chose not to go ahead' };
  return { kind: 'pick-up' };
}

export default function RequestsBoard({
  requests,
  workers,
  conversations,
  highlightId,
  onPickUp,
  onOpenChat,
  onRemoveRequest,
  onReport,
  onAddWorker,
  profileOpener,
  initialTrade = 'All',
}: Props) {
  const { profile, signedIn, openAuth } = useAuth();
  const [tradeFilter, setTradeFilter] = useState<Trade | 'All'>(initialTrade);
  const [search, setSearch] = useState('');
  const [pickingUp, setPickingUp] = useState<ServiceRequest | null>(null);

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
            <p className="eyebrow text-accent-700 dark:text-accent-400">Around the home</p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white sm:text-4xl">Quick Jobs</h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-600 dark:text-ink-400">{PICK_UP_DESCRIPTION}</p>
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

        <RulesCard title={PICK_UP_RULES_TITLE} subtitle="Read these before you pick up a job" rules={PICK_UP_RULES} />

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
            text={
              canPost(profile)
                ? 'Be the first. Use Post a Quick Job in the Quick Jobs menu and local pros will see it here.'
                : 'New quick jobs from local customers will appear here. Check back soon.'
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
              action={cardAction(request, profile, signedIn, conversations)}
              canManage={canManage(profile, request.posterId)}
              canReport={canReport(profile, request.posterId)}
              onLogin={loginToPickUp}
              onPickUp={() => setPickingUp(request)}
              onOpenChat={onOpenChat}
              onRemove={() => onRemoveRequest(request.id)}
              onReport={() => onReport(request.name)}
            />
          ))}
        </ul>
      )}

      {profile && <WorkerStrip workers={workers} canAdd={canTakeWork(profile)} onAddWorker={onAddWorker} profileOpener={profileOpener} />}

      {pickingUp && (
        <PickUpDialog
          request={pickingUp}
          onClose={() => setPickingUp(null)}
          onConfirm={async (amount, note) => {
            await onPickUp(pickingUp.id, amount, note);
            setPickingUp(null);
          }}
        />
      )}
    </div>
  );
}
