import { useState } from 'react';
import { Eye, EyeOff, UserRound } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { dangerOutlineButtonClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { ProfilePhoto } from '@/features/profiles/ProfileBits';
import { useProfileLinks } from '@/features/profiles/profileContext';
import { displayName, memberSinceText, roleText } from '@/features/profiles/profileText';
import { isOpenForWork, type MemberProfilesApi } from '@/hooks/useMemberProfiles';
import { cx, errorMessage } from '@/lib/utils';
import type { MemberProfile } from '@/types';
import { EmptyHub, SearchBox } from './AdminHubs';

type Filter = 'all' | 'worker' | 'customer' | 'business' | 'public' | 'hidden' | 'unfinished';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Everyone' },
  { id: 'worker', label: 'Workers / Job seekers' },
  { id: 'customer', label: 'Customers' },
  { id: 'business', label: 'Businesses / Employers' },
  { id: 'public', label: 'Shown to everyone' },
  { id: 'hidden', label: 'Hidden by JobDrop' },
  { id: 'unfinished', label: 'Not finished' },
];

/** Shown to visitors and search engines: a worker or business who chose to, and not hidden by the team. */
const isPublic = (profile: MemberProfile) => isOpenForWork(profile) && profile.visible && !profile.hiddenByAdmin;

function matches(profile: MemberProfile, filter: Filter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'worker':
      return profile.role === 'worker';
    case 'customer':
      return profile.role === 'customer' && !profile.isBusiness;
    case 'business':
      return profile.role === 'customer' && profile.isBusiness;
    case 'public':
      return isPublic(profile);
    case 'hidden':
      return profile.hiddenByAdmin;
    case 'unfinished':
      return profile.completedAt === null;
  }
}

/** Admin Control → People → Profiles: every member's profile, to check, open and hide. */
export function ProfilesHub({ members }: { members: MemberProfilesApi }) {
  const { open } = useProfileLinks();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  if (members.notSetUp) return <EmptyHub icon={UserRound} text="Profiles aren't set up in the database yet." />;
  if (!members.loaded) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading profiles…</p>;
  if (members.profiles.length === 0) return <EmptyHub icon={UserRound} text="No profiles yet." />;

  const query = search.trim().toLowerCase();
  const found = (profile: MemberProfile) =>
    !query || [profile.name, profile.businessName, profile.area, profile.headline, ...profile.trades].some((text) => text.toLowerCase().includes(query));
  const shown = members.profiles.filter((profile) => matches(profile, filter) && found(profile));

  const setHidden = async (profile: MemberProfile, hidden: boolean) => {
    setBusyId(profile.userId);
    setError('');
    try {
      await members.setHidden(profile.userId, hidden);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Which profiles">
        {FILTERS.map((option) => (
          <Pill key={option.id} size="sm" tone="accent" active={filter === option.id} onClick={() => setFilter(option.id)}>
            {option.label} <span className="opacity-70">{members.profiles.filter((profile) => matches(profile, option.id)).length}</span>
          </Pill>
        ))}
      </div>
      <SearchBox value={search} onChange={setSearch} placeholder="Search by name, business, area or trade" />
      <p className="text-xs text-ink-500 dark:text-ink-400">
        A hidden profile can be seen only by its owner and the JobDrop team. It disappears from Find a worker, Google and everyone else, until you show it again.
      </p>
      <FormError message={error} />

      {shown.length === 0 ? (
        <EmptyHub icon={UserRound} text={query ? 'Nobody matches that search.' : 'No profiles in this view.'} />
      ) : (
        <ul className="space-y-3">
          {shown.map((profile) => {
            const name = displayName(profile);
            const busy = busyId === profile.userId;
            return (
              <li key={profile.userId} className="rounded-xl border border-ink-200 p-3 dark:border-ink-700 sm:p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <ProfilePhoto profile={profile} />
                    <div className="min-w-0">
                      <p className="font-bold text-ink-900 dark:text-white">
                        {name}
                        {name !== profile.name && <span className="font-normal text-ink-500 dark:text-ink-400"> · {profile.name}</span>}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-600 dark:text-ink-300">
                        {roleText(profile)}
                        {profile.area && ` · ${profile.area}`}
                        {profile.trades.length > 0 && ` · ${profile.trades.join(', ')}`}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <VisibilityBadge profile={profile} />
                        {profile.completedAt === null && <Badge tone="amber">Not finished</Badge>}
                        <span className="text-[11px] text-ink-400 dark:text-ink-500">{memberSinceText(profile.memberSince)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button type="button" onClick={() => open(profile.userId)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
                      <UserRound className="h-3.5 w-3.5" aria-hidden="true" /> Open profile
                    </button>
                    {profile.hiddenByAdmin ? (
                      <button type="button" disabled={busy} onClick={() => void setHidden(profile, false)} className={cx(primaryButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-60')}>
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Show again
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void setHidden(profile, true)}
                        aria-label={`Hide ${name}'s profile`}
                        className={cx(dangerOutlineButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-60')}
                      >
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Hide
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function VisibilityBadge({ profile }: { profile: MemberProfile }) {
  if (profile.hiddenByAdmin) return <Badge tone="red">Hidden by JobDrop</Badge>;
  if (isPublic(profile)) return <Badge tone="green">Shown to everyone</Badge>;
  return <Badge tone="grey">Members only</Badge>;
}

const BADGE_TONES = {
  green: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  red: 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300',
  grey: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300',
} as const;

function Badge({ tone, children }: { tone: keyof typeof BADGE_TONES; children: string }) {
  return <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', BADGE_TONES[tone])}>{children}</span>;
}
