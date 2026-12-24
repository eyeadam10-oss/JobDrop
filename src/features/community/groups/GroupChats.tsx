import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Hash, Loader2, MessagesSquare, Plus, Search } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { EmptyState } from '@/components/ui/EmptyState';
import { RulesCard } from '@/components/ui/Rules';
import { cardClass, inputClass, primaryButtonClass } from '@/components/ui/styles';
import { HideFeedbackButton } from '@/features/feedback/feedbackContext';
import { cx, plural, timeAgo } from '@/lib/utils';
import type { ChatGroup } from '@/types';
import GroupForm from './GroupForm';
import GroupRoom from './GroupRoom';
import { GROUP_CHAT_RULES } from './groupRules';
import type { GroupChatsApi } from './useGroupChats';

interface Props {
  api: GroupChatsApi;
  onReport: (targetName: string) => void;
}

/** Community → Group chats: the list of groups on the left, the open group on the right. */
export default function GroupChats({ api, onReport }: Props) {
  const { profile } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** The form on the right: starting a new group, or changing the open one. */
  const [form, setForm] = useState<'new' | 'edit' | null>(null);
  const [search, setSearch] = useState('');
  const selected = api.groups.find((group) => group.id === selectedId) ?? null;

  // The open group's new messages are read straight away, so they don't count as unread.
  const { setOpenGroupId } = api;
  useEffect(() => {
    setOpenGroupId(selected?.id ?? null);
    return () => setOpenGroupId(null);
  }, [selected?.id, setOpenGroupId]);

  const { mine, others } = useMemo(() => {
    const words = search.trim().toLowerCase();
    const matching = words
      ? api.groups.filter((group) => group.name.toLowerCase().includes(words) || group.description.toLowerCase().includes(words))
      : api.groups;
    return { mine: matching.filter((group) => api.joinedIds.has(group.id)), others: matching.filter((group) => !api.joinedIds.has(group.id)) };
  }, [api.groups, api.joinedIds, search]);

  if (api.notSetUp) {
    return <EmptyState icon={MessagesSquare} title="Group chats are not switched on yet" text="An admin needs to run supabase/011_group_chats.sql in Supabase to turn on group chats." />;
  }
  if (!profile) return null;

  const open = (groupId: string) => {
    setForm(null);
    setSelectedId(groupId);
  };

  let panel;
  if (form === 'new') {
    panel = (
      <GroupForm
        isAdmin={profile.isAdmin}
        onCancel={() => setForm(null)}
        onSave={async (name, description, official) => open(await api.createGroup(name, description, official))}
      />
    );
  } else if (form === 'edit' && selected) {
    panel = (
      <GroupForm
        group={selected}
        isAdmin={profile.isAdmin}
        onCancel={() => setForm(null)}
        onSave={async (name, description) => {
          await api.updateGroup(selected.id, name, description);
          setForm(null);
        }}
      />
    );
  } else if (selected) {
    panel = (
      <GroupRoom
        key={selected.id}
        group={selected}
        api={api}
        userId={profile.id}
        onBack={() => setSelectedId(null)}
        onEdit={() => setForm('edit')}
        onDeleted={() => setSelectedId(null)}
        onReport={onReport}
      />
    );
  }

  return (
    <div className="space-y-4">
      <RulesCard title="Group chat rules" subtitle="Anyone logged in can read group chats. Please keep them friendly and about work." rules={GROUP_CHAT_RULES} />

      {/* The message box sits at the bottom right, where the Feedback button would cover Send. */}
      <HideFeedbackButton />
      <div className={cx(cardClass, 'grid h-[calc(100dvh-17rem)] min-h-[32rem] overflow-hidden lg:grid-cols-[20rem_1fr]')}>
        <aside className={cx('min-h-0 flex-col border-ink-200 dark:border-ink-800 lg:flex lg:border-r', panel ? 'hidden' : 'flex')} aria-label="Groups">
          <div className="space-y-2 border-b border-ink-200 p-3 dark:border-ink-800">
            <button type="button" onClick={() => setForm('new')} className={cx(primaryButtonClass, 'w-full px-4 py-2 text-sm')}>
              <Plus className="h-4 w-4" /> Start a group
            </button>
            <label className="relative block">
              <span className="sr-only">Search groups</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search groups" className={cx(inputClass, 'pl-9')} />
            </label>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {!api.loaded ? (
              <p className="flex items-center justify-center gap-2 py-10 text-sm text-ink-500 dark:text-ink-400">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading groups…
              </p>
            ) : (
              <>
                {api.loadError && <p className="px-4 py-3 text-xs font-medium text-red-600 dark:text-red-400">{api.loadError}</p>}
                <GroupList title="Your groups" groups={mine} empty={search ? 'None of your groups match.' : "You haven't joined any groups yet. Open one below and click Join."} api={api} selectedId={selectedId} onOpen={open} />
                <GroupList title="Find a group" groups={others} empty={search ? 'No other groups match.' : "You've joined every group. Why not start one?"} api={api} selectedId={selectedId} onOpen={open} />
              </>
            )}
          </div>
        </aside>

        {panel ?? (
          <div className="hidden flex-col items-center justify-center gap-2 p-8 text-center lg:flex">
            <MessagesSquare className="h-10 w-10 text-ink-300 dark:text-ink-600" />
            <p className="text-sm font-semibold text-ink-700 dark:text-ink-200">Choose a group</p>
            <p className="max-w-xs text-xs text-ink-500 dark:text-ink-400">Open a group on the left to read it. Join it to send messages and photos, or start your own.</p>
          </div>
        )}
      </div>
    </div>
  );
}

interface ListProps {
  title: string;
  groups: ChatGroup[];
  empty: string;
  api: GroupChatsApi;
  selectedId: string | null;
  onOpen: (groupId: string) => void;
}

function GroupList({ title, groups, empty, api, selectedId, onOpen }: ListProps) {
  return (
    <section>
      <h3 className="bg-ink-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-ink-500 dark:bg-ink-800/50 dark:text-ink-400">{title}</h3>
      {groups.length === 0 ? (
        <p className="px-4 py-3 text-xs text-ink-500 dark:text-ink-400">{empty}</p>
      ) : (
        <ul>
          {groups.map((group) => {
            const unread = api.joinedIds.has(group.id) && group.id !== selectedId ? (api.unread[group.id] ?? 0) : 0;
            const Icon = group.kind === 'official' ? BadgeCheck : Hash;
            return (
              <li key={group.id} className="border-b border-ink-100 dark:border-ink-800">
                <button
                  type="button"
                  onClick={() => onOpen(group.id)}
                  aria-current={group.id === selectedId ? 'true' : undefined}
                  className={cx('flex w-full gap-3 px-4 py-3 text-left transition', group.id === selectedId ? 'bg-accent-50 dark:bg-accent-500/10' : 'hover:bg-ink-50 dark:hover:bg-ink-800/60')}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-500/15 text-accent-700 dark:text-accent-400">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cx('truncate text-sm text-ink-900 dark:text-white', unread ? 'font-extrabold' : 'font-bold')}>{group.name}</span>
                      {group.lastMessageAt && <span className="shrink-0 text-[11px] text-ink-400 dark:text-ink-500">{timeAgo(group.lastMessageAt)}</span>}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className={cx('min-w-0 flex-1 truncate text-xs', unread ? 'font-semibold text-ink-900 dark:text-white' : 'text-ink-500 dark:text-ink-400')}>
                        {group.lastPreview || group.description || (group.kind === 'official' ? 'JobDrop room' : `Started by ${group.createdByName}`)}
                      </span>
                      {unread > 0 ? (
                        <span className="shrink-0 rounded-full bg-accent-600 px-1.5 py-px text-[10px] font-bold text-white dark:bg-accent-400 dark:text-ink-950">
                          {unread >= 99 ? '99+' : unread}
                          <span className="sr-only"> new</span>
                        </span>
                      ) : (
                        <span className="shrink-0 text-[10px] text-ink-400 dark:text-ink-500">{plural(group.memberCount, 'member')}</span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
