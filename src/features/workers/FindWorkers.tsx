import { useMemo, useState } from 'react';
import { CalendarDays, EyeOff, HandCoins, Loader2, MapPin, Search, UserRoundPlus, UserSearch } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canTakeWork } from '@/auth/permissions';
import { EmptyState, NoResults } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, compactSelectClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { TRADES } from '@/constants';
import { isListedWorker } from '@/hooks/useMemberProfiles';
import { cx } from '@/lib/utils';
import { ProfilePhoto, TradeChip } from '@/features/profiles/ProfileBits';
import { FIND_WORKERS_DESCRIPTION, jobsAgreedText, memberSinceText, travelText } from '@/features/profiles/profileText';
import type { MemberProfile } from '@/types';

interface Props {
  profiles: MemberProfile[];
  loaded: boolean;
  notSetUp: boolean;
  loadError: string;
  onOpen: (workerId: string) => void;
  onEditMine: () => void;
}

/** Shown cards fit the search: name, headline, trades or area. */
function matches(profile: MemberProfile, words: string[]): boolean {
  const text = [profile.name, profile.headline, profile.area, ...profile.trades].join(' ').toLowerCase();
  return words.every((word) => text.includes(word));
}

/** Quick Jobs → Find a worker: every shown profile, with a trade filter and a search. */
export default function FindWorkers({ profiles, loaded, notSetUp, loadError, onOpen, onEditMine }: Props) {
  const { profile: viewer, signedIn, openAuth } = useAuth();
  const [trade, setTrade] = useState('All');
  const [search, setSearch] = useState('');
  const isAdmin = viewer?.isAdmin ?? false;

  // Workers who show their profile to everyone. The JobDrop team also sees the ones it has hidden, marked, so it can show them again.
  const listed = useMemo(() => profiles.filter((item) => isListedWorker(item) || (isAdmin && isListedWorker({ ...item, hiddenByAdmin: false }))), [profiles, isAdmin]);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = listed.filter((item) => (trade === 'All' || item.trades.includes(trade)) && matches(item, words));
  const mine = viewer ? profiles.find((item) => item.userId === viewer.id) : undefined;
  const iAmListed = mine ? isListedWorker(mine) : false;

  const workerAction = signedIn ? (
    canTakeWork(viewer) && (
      <button type="button" onClick={onEditMine} className={cx(primaryButtonClass, 'whitespace-nowrap px-4 py-2.5 text-sm')}>
        <UserRoundPlus className="h-4 w-4" /> {iAmListed ? 'Edit my profile' : 'Get listed here'}
      </button>
    )
  ) : (
    <button
      type="button"
      onClick={() => openAuth('signup', 'Create a free Worker account, then fill in your profile so customers can find you.', 'worker')}
      className={cx(secondaryButtonClass, 'whitespace-nowrap px-4 py-2.5 text-sm')}
    >
      <UserRoundPlus className="h-4 w-4" /> I'm a worker: show my work
    </button>
  );

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Quick Jobs" eyebrowIcon={<UserSearch />} title="Find a worker" description={FIND_WORKERS_DESCRIPTION} actions={workerAction || undefined} />

      {notSetUp ? (
        <p className={cx(cardClass, 'p-5 text-sm text-ink-600 dark:text-ink-300')}>
          Profiles are not switched on yet. An admin needs to run supabase/013_member_profiles.sql in Supabase.
        </p>
      ) : loadError ? (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          Worker profiles couldn't load ({loadError}). Check your connection and reload the page.
        </p>
      ) : !loaded ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading workers…
        </p>
      ) : listed.length === 0 ? (
        <EmptyState
          icon={UserSearch}
          title="No worker profiles yet"
          text="Workers appear here when they fill in their profile and choose to show it to everyone. Check back soon, or post a quick job and let workers come to you."
          action={workerAction}
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Search workers</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name, trade or area, e.g. Bristol"
                className={cx(inputClass, 'pl-9')}
              />
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-ink-700 dark:text-ink-300">
              Trade
              <select value={trade} onChange={(event) => setTrade(event.target.value)} className={cx(compactSelectClass, 'py-2 text-sm')}>
                <option value="All">All trades</option>
                {TRADES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="text-xs font-medium text-ink-500 dark:text-ink-400" aria-live="polite">
            {filtered.length === listed.length ? `${listed.length} ${listed.length === 1 ? 'worker' : 'workers'}` : `${filtered.length} of ${listed.length} workers`}
          </p>

          {filtered.length === 0 ? (
            <NoResults>No workers match that search yet. Try another trade or a nearby town.</NoResults>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => (
                <li key={item.userId}>
                  <WorkerCard profile={item} onOpen={() => onOpen(item.userId)} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function WorkerCard({ profile, onOpen }: { profile: MemberProfile; onOpen: () => void }) {
  const travel = travelText(profile.travelMiles);
  const shownTrades = profile.trades.slice(0, 3);
  const moreTrades = profile.trades.length - shownTrades.length;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cx(
        cardClass,
        'flex h-full w-full flex-col gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:border-accent-400 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 dark:hover:border-accent-500/60',
      )}
    >
      <span className="flex items-start gap-3">
        <ProfilePhoto profile={profile} />
        <span className="min-w-0">
          <span className="block truncate font-display text-lg font-semibold text-ink-900 dark:text-white">{profile.name}</span>
          {profile.headline && <span className="line-clamp-2 text-sm text-ink-600 dark:text-ink-300">{profile.headline}</span>}
        </span>
      </span>

      {profile.hiddenByAdmin && (
        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700 ring-1 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30">
          <EyeOff className="h-3 w-3" /> Hidden by the JobDrop team
        </span>
      )}

      <span className="flex flex-wrap gap-1.5">
        {shownTrades.map((trade) => (
          <TradeChip key={trade} trade={trade} size="sm" />
        ))}
        {moreTrades > 0 && <span className="self-center text-[11px] font-semibold text-ink-500 dark:text-ink-400">+{moreTrades} more</span>}
      </span>

      <span className="mt-auto space-y-1 text-xs text-ink-500 dark:text-ink-400">
        <span className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {profile.area}
            {travel && ` · ${travel}`}
          </span>
        </span>
        <span className="flex items-center gap-1.5">
          {profile.jobsAgreed > 0 ? (
            <>
              <HandCoins className="h-3.5 w-3.5 shrink-0" /> {jobsAgreedText(profile.jobsAgreed)}
            </>
          ) : (
            <>
              <CalendarDays className="h-3.5 w-3.5 shrink-0" /> {memberSinceText(profile.memberSince)}
            </>
          )}
        </span>
      </span>
    </button>
  );
}
