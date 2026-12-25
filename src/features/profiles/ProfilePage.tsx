import { useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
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
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canPost } from '@/auth/permissions';
import { EmptyState } from '@/components/ui/EmptyState';
import { PhotoGallery } from '@/components/ui/PhotoGallery';
import { cardClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { DAYS } from '@/constants';
import { isOpenForWork } from '@/hooks/useMemberProfiles';
import { cx, errorMessage } from '@/lib/utils';
import type { JobAdvert, MemberProfile } from '@/types';
import { ProfilePhoto, TradeChip } from './ProfileBits';
import { profilePhotoUrl } from './profilePhotos';
import { displayName, firstName, jobsAgreedText, memberSinceText, roleText, travelText } from './profileText';

interface Props {
  /** The profile, or null if the visitor can't see it (or it doesn't exist). */
  profile: MemberProfile | null;
  loaded: boolean;
  /** Live job adverts this member has posted, shown on a business's profile. */
  adverts: JobAdvert[];
  backLabel: string;
  onBack: () => void;
  /** Sends the first message and opens the chat. Missing while Chat is hidden from everyone (Admin Control → Site sections). */
  onMessage?: (memberId: string, note: string) => Promise<void>;
  onEdit: () => void;
  /** Missing while Quick Jobs is hidden from everyone (Admin Control → Site sections). */
  onPostJob?: () => void;
  onOpenAdvert: (advert: JobAdvert) => void;
  onReport: (targetName: string) => void;
  /** JobDrop team only. */
  onSetHidden: (memberId: string, hidden: boolean) => Promise<void>;
}

/** One member's profile: who they are, what they do and where, photos, and (for workers and businesses) a Message button. */
export default function ProfilePage({ profile, loaded, adverts, backLabel, onBack, onMessage, onEdit, onPostJob, onOpenAdvert, onReport, onSetHidden }: Props) {
  const { profile: viewer, signedIn, openAuth } = useAuth();

  const backButton = (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-600 transition hover:text-accent-700 dark:text-ink-300 dark:hover:text-accent-400">
      <ArrowLeft className="h-4 w-4" /> {backLabel}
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
          icon={UserRound}
          title="This profile isn't available"
          text={
            signedIn
              ? 'The profile may have been hidden, or the link is wrong.'
              : 'Some profiles can only be seen by JobDrop members. Log in or create a free account to see it.'
          }
          action={
            !signedIn && (
              <button type="button" onClick={() => openAuth('login', 'Log in or create a free account to see members’ profiles.')} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}>
                Log in
              </button>
            )
          }
        />
      </div>
    );
  }

  const isMine = viewer?.id === profile.userId;
  const isAdmin = viewer?.isAdmin ?? false;
  const isWorker = profile.role === 'worker';
  const name = displayName(profile);
  const first = firstName(profile.name);
  const travel = isWorker ? travelText(profile.travelMiles) : '';
  const photoUrls = profile.workPhotos.map(profilePhotoUrl);
  const unfinished = profile.completedAt === null;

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
                  {isWorker && canPost(viewer) && onPostJob && (
                    <button type="button" onClick={onPostJob} className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm')}>
                      Post a quick job
                    </button>
                  )}
                  {viewer && (
                    <button type="button" onClick={() => onReport(name)} title={`Report ${name}`} className={cx(secondaryButtonClass, 'px-3 py-2.5 text-sm text-red-700 dark:text-red-400')}>
                      <Flag className="h-4 w-4" />
                      <span className="sr-only">Report {name}</span>
                    </button>
                  )}
                </>
              )}
              {isAdmin && !isMine && <HideButton profile={profile} onSetHidden={onSetHidden} />}
            </div>
          </div>

          <h1 className="mt-4 font-display text-3xl font-semibold text-ink-900 dark:text-white">{name}</h1>
          <p className="mt-1 text-sm font-semibold text-accent-700 dark:text-accent-400">
            {roleText(profile)}
            {profile.isBusiness && <span className="font-medium text-ink-500 dark:text-ink-400"> · ask for {first}</span>}
          </p>
          {profile.headline && <p className="mt-2 text-base text-ink-600 dark:text-ink-300">{profile.headline}</p>}

          {isWorker && profile.trades.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2" aria-label="Trades">
              {profile.trades.map((trade) => (
                <li key={trade}>
                  <TradeChip trade={trade} />
                </li>
              ))}
            </ul>
          )}

          <dl className={cx('mt-5 grid gap-3 text-sm', isWorker ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
            <Fact icon={MapPin} label="Area">
              {profile.area || 'Not given yet'}
              {travel && <span className="block text-xs text-ink-500 dark:text-ink-400">{travel}</span>}
            </Fact>
            <Fact icon={isWorker ? HandCoins : CalendarDays} label="On JobDrop">
              {isWorker && (profile.jobsAgreed > 0 ? jobsAgreedText(profile.jobsAgreed) : 'No quick jobs agreed yet')}
              <span className={cx(isWorker && 'block text-xs text-ink-500 dark:text-ink-400')}>{memberSinceText(profile.memberSince)}</span>
            </Fact>
            {isWorker && (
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
            )}
          </dl>

          {unfinished && !isMine && <p className="mt-4 text-sm text-ink-500 dark:text-ink-400">{first} hasn&apos;t finished their profile yet.</p>}
        </div>
      </section>

      {!isMine && isOpenForWork(profile) && onMessage && <MessageBox profile={profile} name={profile.isBusiness ? name : first} onMessage={onMessage} />}

      {profile.about && (
        <section className={cx(cardClass, 'p-5 sm:p-7')}>
          <h2 className="font-display text-xl font-semibold text-ink-900 dark:text-white">About {profile.isBusiness ? name : first}</h2>
          <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-ink-700 dark:text-ink-200">{profile.about}</p>
        </section>
      )}

      {profile.isBusiness && adverts.length > 0 && (
        <section className={cx(cardClass, 'p-5 sm:p-7')}>
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink-900 dark:text-white">
            <BriefcaseBusiness className="h-5 w-5 text-accent-600 dark:text-accent-400" /> Jobs at {name}
          </h2>
          <ul className="mt-3 divide-y divide-ink-100 dark:divide-ink-800">
            {adverts.map((advert) => (
              <li key={advert.id}>
                <button type="button" onClick={() => onOpenAdvert(advert)} className="group flex w-full items-center justify-between gap-3 py-3 text-left">
                  <span>
                    <span className="block font-semibold text-ink-900 group-hover:text-accent-700 dark:text-white dark:group-hover:text-accent-400">{advert.title}</span>
                    <span className="text-xs text-ink-500 dark:text-ink-400">
                      {advert.jobType} · {advert.location}
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-400 group-hover:text-accent-600" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(photoUrls.length > 0 || (isMine && isOpenForWork(profile))) && (
        <section className={cx(cardClass, 'overflow-hidden')}>
          <h2 className="flex items-center gap-2 px-5 pt-5 font-display text-xl font-semibold text-ink-900 sm:px-7 dark:text-white">
            <Images className="h-5 w-5 text-accent-600 dark:text-accent-400" /> {isWorker ? `Photos of ${first}'s work` : 'Photos'}
          </h2>
          {photoUrls.length > 0 ? (
            <div className="mt-4">
              <PhotoGallery urls={photoUrls} alt={isWorker ? `Work by ${profile.name}` : `Photos from ${name}`} fallbackIcon={Images} />
            </div>
          ) : (
            <p className="px-5 pb-5 pt-2 text-sm text-ink-500 sm:px-7 dark:text-ink-400">Add photos on My profile so people can see what you do.</p>
          )}
        </section>
      )}

      {!isMine && isOpenForWork(profile) && (
        <p className="flex items-start gap-2 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-xs text-ink-600 dark:border-ink-800 dark:bg-ink-900 dark:text-ink-300">
          <ShieldCheck className="mt-px h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
          {isWorker
            ? "JobDrop doesn't check qualifications or insurance. Ask about them before work starts, agree the price in writing in Chat, and don't pay in full before the work is done."
            : "JobDrop doesn't check businesses. Never pay to apply for a job, and keep your bank details to yourself until you've been offered the job in writing."}
        </p>
      )}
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

/** The member (or the JobDrop team) sees who can see this profile. */
function ProfileStatus({ profile, isMine }: { profile: MemberProfile; isMine: boolean }) {
  if (profile.hiddenByAdmin) {
    return (
      <Notice tone="red" icon={EyeOff}>
        {isMine
          ? 'The JobDrop team has hidden your profile, so only you can see it. Email jobdrop.work@gmail.com to find out why.'
          : 'Hidden by the JobDrop team: only the member and the team can see this profile.'}
      </Notice>
    );
  }
  if (profile.visible) {
    return (
      <Notice tone="green" icon={Eye}>
        {isMine ? 'Everyone can see your profile, even people without an account. This is what they see.' : 'Shown to everyone, including visitors without an account.'}
      </Notice>
    );
  }
  if (!isMine) return null;
  return (
    <Notice tone="amber" icon={UserRound}>
      {isOpenForWork(profile)
        ? 'Logged-in members can see your profile. Tick "Show my profile to everyone" on My profile to show it to visitors too.'
        : 'Logged-in members can see your profile. This is what they see.'}
    </Notice>
  );
}

const NOTICE_TONES = {
  red: 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300',
  amber: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
} as const;

function Notice({ tone, icon: Icon, children }: { tone: keyof typeof NOTICE_TONES; icon: LucideIcon; children: ReactNode }) {
  return (
    <p role="status" className={cx('flex items-start gap-2 rounded-xl border px-4 py-3 text-sm font-medium', NOTICE_TONES[tone])}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      {children}
    </p>
  );
}

function HideButton({ profile, onSetHidden }: { profile: MemberProfile; onSetHidden: (memberId: string, hidden: boolean) => Promise<void> }) {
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

/** Write to a worker or business: the message starts a chat in Chat. Visitors are asked to log in first. */
function MessageBox({ profile, name, onMessage }: { profile: MemberProfile; name: string; onMessage: (memberId: string, note: string) => Promise<void> }) {
  const { signedIn, openAuth } = useAuth();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const question = profile.role === 'worker' ? `Want to ask ${name} about a job?` : `Want to ask ${name} something?`;

  if (!signedIn) {
    return (
      <section className={cx(cardClass, 'flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6')}>
        <p className="text-sm text-ink-700 dark:text-ink-200">
          <span className="font-semibold text-ink-900 dark:text-white">{question}</span> Log in or create a free account to send a message.
        </p>
        <button type="button" onClick={() => openAuth('login', `Log in or create a free account to message ${name}.`)} className={cx(primaryButtonClass, 'shrink-0 px-4 py-2.5 text-sm')}>
          <MessageCircle className="h-4 w-4" /> Message {name}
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
            <span className="mb-2 block text-sm font-semibold text-ink-800 dark:text-ink-200">Your message to {name}</span>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={4}
              maxLength={MESSAGE_MAX}
              autoFocus
              placeholder={profile.role === 'worker' ? `Hi ${name}, I need help with… (what, where and when)` : `Hi, I'd like to ask about…`}
              className={cx(inputClass, 'resize-y')}
            />
          </label>
          <p className="text-xs text-ink-500 dark:text-ink-400">It opens a chat in Chat, where {name} can reply. Your phone number and email stay private.</p>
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
            <span className="font-semibold text-ink-900 dark:text-white">{question}</span> Send a message: it opens a chat in Chat.
          </p>
          <button type="button" onClick={() => setOpen(true)} className={cx(primaryButtonClass, 'shrink-0 px-4 py-2.5 text-sm')}>
            <MessageCircle className="h-4 w-4" /> Message {name}
          </button>
        </div>
      )}
    </section>
  );
}
