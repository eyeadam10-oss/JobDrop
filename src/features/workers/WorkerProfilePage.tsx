import { useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Eye,
  EyeOff,
  Flag,
  HandCoins,
  Images,
  Loader2,
  MapPin,
  MessageCircle,
  PencilLine,
  Send,
  ShieldCheck,
  UserSearch,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canPost } from '@/auth/permissions';
import { EmptyState } from '@/components/ui/EmptyState';
import { PhotoGallery } from '@/components/ui/PhotoGallery';
import { cardClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { DAYS } from '@/constants';
import { cx, errorMessage } from '@/lib/utils';
import type { WorkerProfile } from '@/types';
import { ProfilePhoto, TradeChip } from './WorkerBits';
import { workerPhotoUrl } from './workerPhotos';
import { jobsAgreedText, memberSinceText, travelText } from './workerText';

interface Props {
  /** The profile, or null if it isn't shown (or doesn't exist). */
  profile: WorkerProfile | null;
  loaded: boolean;
  onBack: () => void;
  /** Sends the first message and opens the chat. */
  onMessage: (workerId: string, note: string) => Promise<void>;
  onEdit: () => void;
  onPostJob: () => void;
  onReport: (targetName: string) => void;
  /** JobDrop team only. */
  onSetHidden: (workerId: string, hidden: boolean) => Promise<void>;
}

/** One Worker's profile: who they are, their trades and area, photos of their work, and a Message button. */
export default function WorkerProfilePage({ profile, loaded, onBack, onMessage, onEdit, onPostJob, onReport, onSetHidden }: Props) {
  const { profile: viewer } = useAuth();

  const backButton = (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 transition hover:text-accent-700 dark:text-ink-300 dark:hover:text-accent-400">
      <ArrowLeft className="h-4 w-4" /> All workers
    </button>
  );

  if (!loaded) {
    return (
      <p className="flex items-center justify-center gap-2 py-24 text-sm text-ink-500 dark:text-ink-400">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading profile…
      </p>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-6">
        {backButton}
        <EmptyState
          icon={UserSearch}
          title="This profile isn't available"
          text="The worker may have hidden their profile, or the link is wrong. Have a look at the other workers instead."
          action={
            <button type="button" onClick={onBack} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}>
              <UserSearch className="h-4 w-4" /> Find a worker
            </button>
          }
        />
      </div>
    );
  }

  const isMine = viewer?.id === profile.userId;
  const isAdmin = viewer?.isAdmin ?? false;
  const travel = travelText(profile.travelMiles);
  const firstName = profile.name.trim().split(/\s+/)[0] || profile.name;
  const photoUrls = profile.workPhotos.map(workerPhotoUrl);

  return (
    <div className="space-y-6">
      {backButton}

      {(isMine || isAdmin) && <ProfileStatus profile={profile} isMine={isMine} />}

      <section className={cx(cardClass, 'overflow-hidden')}>
        <div className="h-20 bg-gradient-to-r from-accent-600 via-accent-500 to-accent-400 sm:h-24 dark:from-accent-700 dark:via-accent-600 dark:to-accent-500" />
        <div className="px-5 pb-6 sm:px-7">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
            <ProfilePhoto profile={profile} size="lg" className="ring-4" />
            <div className="flex flex-wrap gap-2 sm:pb-1">
              {isMine ? (
                <button type="button" onClick={onEdit} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}>
                  <PencilLine className="h-4 w-4" /> Edit my profile
                </button>
              ) : (
                <>
                  {canPost(viewer) && (
                    <button type="button" onClick={onPostJob} className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm')}>
                      Post a quick job
                    </button>
                  )}
                  {viewer && (
                    <button type="button" onClick={() => onReport(profile.name)} title={`Report ${profile.name}`} className={cx(secondaryButtonClass, 'px-3 py-2.5 text-sm text-red-700 dark:text-red-400')}>
                      <Flag className="h-4 w-4" />
                      <span className="sr-only">Report {profile.name}</span>
                    </button>
                  )}
                </>
              )}
              {isAdmin && !isMine && <HideButton profile={profile} onSetHidden={onSetHidden} />}
            </div>
          </div>

          <h1 className="mt-4 font-display text-3xl font-semibold text-ink-900 dark:text-white">{profile.name}</h1>
          {profile.headline && <p className="mt-1 text-base text-ink-600 dark:text-ink-300">{profile.headline}</p>}

          {profile.trades.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Trades">
              {profile.trades.map((trade) => (
                <li key={trade}>
                  <TradeChip trade={trade} />
                </li>
              ))}
            </ul>
          )}

          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
            <Fact icon={MapPin} label="Area">
              {profile.area || 'Not given'}
              {travel && <span className="block text-xs text-ink-500 dark:text-ink-400">{travel}</span>}
            </Fact>
            <Fact icon={HandCoins} label="On JobDrop">
              {profile.jobsAgreed > 0 ? jobsAgreedText(profile.jobsAgreed) : 'No quick jobs agreed yet'}
              <span className="block text-xs text-ink-500 dark:text-ink-400">{memberSinceText(profile.memberSince)}</span>
            </Fact>
            <Fact icon={CalendarDays} label="Usually works">
              {profile.days.length > 0 ? (
                <span className="mt-0.5 flex flex-wrap gap-1">
                  {DAYS.map((day) => (
                    <span
                      key={day}
                      className={cx(
                        'rounded-md px-1.5 py-0.5 text-[11px] font-bold',
                        profile.days.includes(day) ? 'bg-accent-100 text-accent-800 dark:bg-accent-500/15 dark:text-accent-300' : 'text-ink-300 line-through dark:text-ink-600',
                      )}
                    >
                      {day}
                    </span>
                  ))}
                </span>
              ) : (
                'Ask in a message'
              )}
            </Fact>
          </dl>
        </div>
      </section>

      {!isMine && <MessageBox profile={profile} firstName={firstName} onMessage={onMessage} />}

      {profile.about && (
        <section className={cx(cardClass, 'p-5 sm:p-7')}>
          <h2 className="font-display text-xl font-semibold text-ink-900 dark:text-white">About {firstName}</h2>
          <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-ink-700 dark:text-ink-200">{profile.about}</p>
        </section>
      )}

      <section className={cx(cardClass, 'overflow-hidden')}>
        <h2 className="flex items-center gap-2 px-5 pt-5 font-display text-xl font-semibold text-ink-900 sm:px-7 dark:text-white">
          <Images className="h-5 w-5 text-accent-600 dark:text-accent-400" /> Photos of {firstName}&apos;s work
        </h2>
        {photoUrls.length > 0 ? (
          <div className="mt-4">
            <PhotoGallery urls={photoUrls} alt={`Work by ${profile.name}`} fallbackIcon={Images} />
          </div>
        ) : (
          <p className="px-5 pb-5 pt-2 text-sm text-ink-500 sm:px-7 dark:text-ink-400">{isMine ? 'Add photos of your work so customers can see what you do.' : 'No photos added yet.'}</p>
        )}
      </section>

      <p className="flex items-start gap-2 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-xs text-ink-600 dark:border-ink-800 dark:bg-ink-900 dark:text-ink-300">
        <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
        JobDrop doesn't check qualifications or insurance. Ask about them before work starts, agree the price in writing in Chat, and don't pay in full before the
        work is done.
      </p>
    </div>
  );
}

function Fact({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-ink-50 px-3.5 py-3 dark:bg-ink-800/60">
      <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-500 dark:text-ink-400">
        <Icon className="h-3.5 w-3.5" /> {label}
      </dt>
      <dd className="mt-1 font-semibold text-ink-900 dark:text-white">{children}</dd>
    </div>
  );
}

/** The Worker (or the JobDrop team) sees whether the profile is shown to everyone. */
function ProfileStatus({ profile, isMine }: { profile: WorkerProfile; isMine: boolean }) {
  if (profile.hiddenByAdmin) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
        <EyeOff className="mt-0.5 h-4 w-4 shrink-0" />
        {isMine
          ? 'The JobDrop team has hidden your profile, so only you can see it. Email jobdrop.work@gmail.com to find out why.'
          : 'Hidden by the JobDrop team: only the worker and the team can see this profile.'}
      </p>
    );
  }
  if (!profile.visible) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
        <EyeOff className="mt-0.5 h-4 w-4 shrink-0" />
        {isMine ? 'Only you can see this. Tick "Show my profile" on My worker profile to show it to everyone.' : 'The worker has not chosen to show this profile.'}
      </p>
    );
  }
  return isMine ? (
    <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
      <Eye className="mt-0.5 h-4 w-4 shrink-0" />
      Your profile is shown on Find a worker. This is what everyone sees.
    </p>
  ) : null;
}

function HideButton({ profile, onSetHidden }: { profile: WorkerProfile; onSetHidden: (workerId: string, hidden: boolean) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hide = !profile.hiddenByAdmin;

  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      await onSetHidden(profile.userId, hide);
    } catch (caught) {
      setError(errorMessage(caught));
    }
    setBusy(false);
  };

  return (
    <span className="flex flex-col items-end gap-1">
      <button type="button" disabled={busy} onClick={() => void toggle()} className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm disabled:opacity-60')}>
        {hide ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {hide ? 'Hide profile' : 'Show profile again'}
      </button>
      {error && <span className="text-xs font-medium text-red-600 dark:text-red-400">{error}</span>}
    </span>
  );
}

const MESSAGE_MAX = 2000;

/** Write to the Worker: the message starts a chat in Chat. Visitors are asked to log in first. */
function MessageBox({ profile, firstName, onMessage }: { profile: WorkerProfile; firstName: string; onMessage: (workerId: string, note: string) => Promise<void> }) {
  const { signedIn, openAuth } = useAuth();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  if (!signedIn) {
    return (
      <section className={cx(cardClass, 'flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6')}>
        <p className="text-sm text-ink-700 dark:text-ink-200">
          <span className="font-semibold text-ink-900 dark:text-white">Want to ask {firstName} about a job?</span> Log in or create a free account to send a message.
        </p>
        <button type="button" onClick={() => openAuth('login', `Log in or create a free account to message ${firstName}.`)} className={cx(primaryButtonClass, 'shrink-0 px-4 py-2.5 text-sm')}>
          <MessageCircle className="h-4 w-4" /> Message {firstName}
        </button>
      </section>
    );
  }

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const note = text.trim();
    if (!note) return setError('Write a message first.');
    setSending(true);
    setError('');
    try {
      await onMessage(profile.userId, note);
    } catch (caught) {
      setError(errorMessage(caught));
      setSending(false);
    }
  };

  return (
    <section className={cx(cardClass, 'p-5 sm:p-6')}>
      {open ? (
        <form onSubmit={send} noValidate className="space-y-3">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-ink-800 dark:text-ink-200">Your message to {firstName}</span>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={4}
              maxLength={MESSAGE_MAX}
              autoFocus
              placeholder={`Hi ${firstName}, I need help with… (what, where and when)`}
              className={cx(inputClass, 'resize-y')}
            />
          </label>
          <p className="text-xs text-ink-500 dark:text-ink-400">
            It opens a chat in Chat, where {firstName} can reply. Your phone number and email stay private.
          </p>
          {error && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={sending || !text.trim()} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm disabled:opacity-60')}>
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Send message
            </button>
            <button type="button" onClick={() => setOpen(false)} className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm')}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-700 dark:text-ink-200">
            <span className="font-semibold text-ink-900 dark:text-white">Want to ask {firstName} about a job?</span> Send a message: it opens a chat in Chat.
          </p>
          <button type="button" onClick={() => setOpen(true)} className={cx(primaryButtonClass, 'shrink-0 px-4 py-2.5 text-sm')}>
            <MessageCircle className="h-4 w-4" /> Message {firstName}
          </button>
        </div>
      )}
    </section>
  );
}
