import { useState } from 'react';
import { Eye, Inbox, Save, Trash2, UserRound } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { compactSelectClass, dangerOutlineButtonClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { FEEDBACK_KIND_ICONS } from '@/features/feedback/feedbackIcons';
import { FEEDBACK_KINDS, FEEDBACK_STATUSES, feedbackKindLabel } from '@/features/feedback/feedbackOptions';
import { useProfileLinks } from '@/features/profiles/profileContext';
import { displayName } from '@/features/profiles/profileText';
import { cx, errorMessage, timeAgo } from '@/lib/utils';
import type { FeedbackKind, FeedbackStatus, SiteFeedback } from '@/types';
import { EmptyHub, SearchBox } from './AdminHubs';
import type { FeedbackApi } from './useFeedback';

type StatusFilter = FeedbackStatus | 'all';
type KindFilter = FeedbackKind | 'all';

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [...FEEDBACK_STATUSES.map((status) => ({ id: status.id as StatusFilter, label: status.label })), { id: 'all', label: 'All' }];

const KIND_FILTERS: { id: KindFilter; label: string }[] = [{ id: 'all', label: 'Every kind' }, ...FEEDBACK_KINDS.map((kind) => ({ id: kind.id as KindFilter, label: kind.label }))];

const statusOf = (status: FeedbackStatus) => FEEDBACK_STATUSES.find((item) => item.id === status) ?? FEEDBACK_STATUSES[0];

const sentOn = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(
    new Date(iso),
  );

/** Admin Control → Website feedback: what people sent with the Feedback button. */
export function FeedbackHub({ api }: { api: FeedbackApi }) {
  const [status, setStatus] = useState<StatusFilter>('new');
  const [kind, setKind] = useState<KindFilter>('all');
  const [search, setSearch] = useState('');

  if (api.notSetUp) {
    return <EmptyHub icon={Inbox} text="Website feedback isn't set up in the database yet. Run supabase/018_feedback.sql in Supabase." />;
  }
  if (!api.loaded) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading feedback…</p>;
  if (api.loadError) return <FormError message={`Feedback couldn't load (${api.loadError}). Reload the page to try again.`} />;
  if (api.feedback.length === 0) {
    return (
      <EmptyHub
        icon={Inbox}
        text="No feedback yet. When someone uses the Feedback button at the bottom of the site, it appears here and is emailed to jobdrop.work@gmail.com."
      />
    );
  }

  const query = search.trim().toLowerCase();
  const ofKind = api.feedback.filter((item) => kind === 'all' || item.kind === kind);
  const shown = ofKind.filter(
    (item) => (status === 'all' || item.status === status) && (!query || [item.message, item.page, item.staffNote].some((text) => text.toLowerCase().includes(query))),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Where the feedback is up to">
        {STATUS_FILTERS.map((option) => (
          <Pill key={option.id} size="sm" tone="accent" active={status === option.id} onClick={() => setStatus(option.id)}>
            {option.label} <span className="opacity-70">{ofKind.filter((item) => option.id === 'all' || item.status === option.id).length}</span>
          </Pill>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of feedback">
        {KIND_FILTERS.map((option) => (
          <Pill key={option.id} size="sm" active={kind === option.id} onClick={() => setKind(option.id)}>
            {option.label}
          </Pill>
        ))}
      </div>
      <SearchBox value={search} onChange={setSearch} placeholder="Search the feedback, pages and your notes" />
      <p className="text-xs text-ink-500 dark:text-ink-400">
        Each piece of feedback is also emailed to jobdrop.work@gmail.com. Mark it as seen or dealt with here; your notes are never shown to the sender. If they
        were logged in, open their profile to message them.
      </p>

      {shown.length === 0 ? (
        <EmptyHub icon={Inbox} text={query ? 'No feedback matches that search.' : 'No feedback in this view.'} />
      ) : (
        <ul className="space-y-3">
          {shown.map((item) => (
            <FeedbackCard key={item.id} item={item} api={api} />
          ))}
        </ul>
      )}
    </div>
  );
}

function FeedbackCard({ item, api }: { item: SiteFeedback; api: FeedbackApi }) {
  const { profileOf, open } = useProfileLinks();
  const [status, setStatus] = useState<FeedbackStatus>(item.status);
  const [note, setNote] = useState(item.staffNote);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const changed = status !== item.status || note !== item.staffNote;
  const badge = statusOf(item.status);
  const KindIcon = FEEDBACK_KIND_ICONS[item.kind];
  const sender = item.userId ? profileOf(item.userId) : null;

  const save = async (nextStatus = status) => {
    setBusy(true);
    setError('');
    try {
      await api.update(item.id, nextStatus, note.trim());
      setStatus(nextStatus);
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
      await api.remove(item.id);
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  };

  return (
    <li className={cx('rounded-xl border p-4', item.status === 'new' ? 'border-accent-300 dark:border-accent-500/40' : 'border-ink-200 dark:border-ink-700')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-bold text-ink-900 dark:text-white">
            <KindIcon className="h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden="true" />
            {feedbackKindLabel(item.kind)}
          </p>
          <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
            Sent {timeAgo(item.createdAt)} · {sentOn(item.createdAt)}
            {item.page && <> · on the {item.page} page</>}
          </p>
        </div>
        <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', badge.className)}>{badge.label}</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {item.userId ? (
          <button type="button" onClick={() => item.userId && open(item.userId)} className={cx(secondaryButtonClass, 'px-2.5 py-1.5')}>
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" /> {sender ? `${displayName(sender)}: open profile` : 'JobDrop member: open profile'}
          </button>
        ) : (
          <span className="rounded-full bg-ink-100 px-2.5 py-1 font-semibold text-ink-600 dark:bg-ink-800 dark:text-ink-300">A visitor who was not logged in</span>
        )}
      </div>

      <p className="mt-3 max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-ink-50 p-3 text-sm leading-relaxed text-ink-800 dark:bg-ink-800 dark:text-ink-200">
        {item.message}
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-start">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ink-600 dark:text-ink-300">Where it is up to</span>
          <select value={status} onChange={(event) => setStatus(event.target.value as FeedbackStatus)} className={cx(compactSelectClass, 'w-full')}>
            {FEEDBACK_STATUSES.map((option) => (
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
            placeholder="e.g. Fixed on 3 January"
            className={cx(inputClass, 'resize-y py-2 text-xs')}
          />
        </label>
      </div>

      <FormError message={error} className="mt-2" />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {item.status === 'new' && !changed && (
          <button type="button" disabled={busy} onClick={() => void save('read')} className={cx(primaryButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-50')}>
            <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Mark as seen
          </button>
        )}
        {(item.status !== 'new' || changed) && (
          <button type="button" disabled={!changed || busy} onClick={() => void save()} className={cx(primaryButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-50')}>
            <Save className="h-3.5 w-3.5" aria-hidden="true" /> Save
          </button>
        )}
        {confirming ? (
          <>
            <span className="text-xs font-semibold text-ink-700 dark:text-ink-200">Remove this feedback for good?</span>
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
