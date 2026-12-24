import { useState, type FormEvent, type ReactNode } from 'react';
import {
  Bell,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  FileText,
  Loader2,
  LogOut,
  MessageCircle,
  Palette,
  Phone,
  RotateCcw,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canPost } from '@/auth/permissions';
import { CheckOption } from '@/components/ui/CheckOption';
import { Field, FormError } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, dangerOutlineButtonClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { CHANNELS, PRIVACY_PATH, ROLE_LABELS, STORAGE_KEYS } from '@/constants';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { cx, errorMessage } from '@/lib/utils';
import { ThemeOptions } from '@/theme/ThemePicker';
import type { AppSettings, ContactChannel, EmailPrefs, Profile } from '@/types';

const DEFAULT_SETTINGS: AppSettings = {
  defaultLocation: '',
  preferredContact: 'Website/App message',
};

interface Props {
  onReport: () => void;
  onSignOut: () => void;
}

export default function SettingsPage({ onReport, onSignOut }: Props) {
  const { profile } = useAuth();
  const [settings, setSettings] = useLocalStorage<AppSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  const [confirmReset, setConfirmReset] = useState(false);

  const update = <K extends keyof AppSettings>(field: K, value: AppSettings[K]) => {
    setSettings((current) => ({ ...current, [field]: value }));
  };

  const resetPreferences = () => {
    setSettings(DEFAULT_SETTINGS);
    setConfirmReset(false);
  };

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="System" title="Settings" description="Manage your JobDrop account and preferences." />

      {profile && (
        <SettingsSection icon={UserRound} title="Your Account" description="Your login details and the name and phone number people you work with will see.">
          <AccountForm profile={profile} onSignOut={onSignOut} />
        </SettingsSection>
      )}

      <SettingsSection icon={Palette} title="Appearance" description="Choose light or dark mode and a colour theme. Your choice is saved on this device.">
        <ThemeOptions columns={3} />
      </SettingsSection>

      {profile && (
        <SettingsSection
          icon={Bell}
          title="Email notifications"
          description={`Choose which emails JobDrop sends to ${profile.email}. Your choices are saved with your account.`}
        >
          <EmailNotifications profile={profile} />
        </SettingsSection>
      )}

      <SettingsSection icon={Phone} title="Posting Defaults" description="These defaults make future posts quicker. They stay on this device.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Default location / postcode">
            <input value={settings.defaultLocation} onChange={(event) => update('defaultLocation', event.target.value)} placeholder="e.g. Bristol, BS7" className={inputClass} />
          </Field>
          <Field label="Preferred contact method">
            <select value={settings.preferredContact} onChange={(event) => update('preferredContact', event.target.value as ContactChannel)} className={inputClass}>
              {CHANNELS.map((channel) => (
                <option key={channel}>{channel}</option>
              ))}
            </select>
          </Field>
        </div>
      </SettingsSection>

      <SettingsSection icon={ShieldCheck} title="Privacy & Data" description="Where JobDrop keeps your information.">
        <div className="rounded-xl bg-ink-50 p-4 text-sm leading-relaxed text-ink-600 dark:bg-ink-800 dark:text-ink-300">
          Your account, posts, applications and reports are stored securely online so the people you work with can see them. Your phone number is not shown
          on public posts or in Chat, unless you tick &quot;Show my phone number&quot; on a Marketplace item: then logged-in members can see it on that item
          while it is for sale. Chats can only be read by the two people in them, and deleting a chat hides it for you only. Community posts, group chat messages and their pictures can be seen by logged-in members, and
          Marketplace photos by anyone viewing the item. Your profile can be seen by logged-in members; if you are a worker or a business and tick
          &quot;Show my profile to everyone&quot;, anyone can see it and its photos. Your phone number and email are never on it. Appearance and posting defaults stay on this device; your email choices are saved with your account. Notification emails are sent through our email provider and never include what people wrote. CV and cover letter files are stored privately: only you, the employer you applied to and
          the JobDrop team can open them. Posting fees and JobDrop Shop orders are paid on Stripe's secure page; JobDrop never sees your card details. The
          JobDrop team uses your name, delivery address and phone number only to send or hand over your Shop order.
          {' '}
          <a href={PRIVACY_PATH} className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-800 dark:text-accent-400 dark:hover:text-accent-300">
            Read the full Privacy Policy
          </a>
          .
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-500/30 dark:bg-red-500/10">
              <span className="text-sm font-semibold text-red-700 dark:text-red-300">Reset the preferences on this device?</span>
              <button type="button" onClick={resetPreferences} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700">
                Confirm reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-ink-300 dark:bg-ink-900 dark:text-ink-300 dark:ring-ink-600"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmReset(true)} className={cx(dangerOutlineButtonClass, 'px-4 py-2.5 text-sm')}>
              <RotateCcw className="h-4 w-4" /> Reset Preferences
            </button>
          )}
          <button type="button" onClick={onReport} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}>
            <TriangleAlert className="h-4 w-4" /> Report an Issue or Complaint
          </button>
        </div>
      </SettingsSection>

      <SettingsSection icon={FileText} title="Support & Posting Guidelines" description="A quick reminder for keeping JobDrop useful and welcoming.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Guideline
            title="Quick Jobs"
            text="Post genuine local service needs with clear details, accurate locations, and respectful contact information. Do not post spam, unsafe requests, or unrelated promotions."
          />
          <Guideline
            title="Job Adverts"
            text="Advertise real employment opportunities with honest role details, clear expectations, and safe application information. Never request sensitive payment or identity details."
          />
        </div>
      </SettingsSection>

      {/* Staff accounts are managed by the owner in Admin Control → Team, so only members can delete theirs here. */}
      {profile && profile.role !== 'staff' && (
        <SettingsSection icon={Trash2} title="Delete Account" description="Leaving JobDrop? You can permanently delete your account and everything in it.">
          <DeleteAccount onDeleted={onSignOut} />
        </SettingsSection>
      )}
    </div>
  );
}

const EMAIL_OPTIONS: { key: keyof EmailPrefs; icon: LucideIcon; label: string; description: string; forPosters?: boolean }[] = [
  {
    key: 'messages',
    icon: MessageCircle,
    label: 'Chat messages & offers',
    description: "When someone messages you or makes an offer. One email per chat until you've opened it.",
  },
  {
    key: 'applications',
    icon: BriefcaseBusiness,
    label: 'Job applications',
    description: 'When someone applies to one of your job adverts. At most one email an hour for each advert.',
    forPosters: true,
  },
  {
    key: 'reminders',
    icon: CalendarClock,
    label: 'Posts ending soon',
    description: 'About 2 days before something you posted comes off JobDrop, so you can keep it up if you still need it.',
  },
];

/** Email choices, saved to the account as soon as they are ticked or unticked. */
function EmailNotifications({ profile }: { profile: Profile }) {
  const { updateEmailPrefs } = useAuth();
  const [saving, setSaving] = useState<keyof EmailPrefs | null>(null);
  const [status, setStatus] = useState<{ kind: 'idle' | 'saved' } | { kind: 'error'; message: string }>({ kind: 'idle' });

  const change = async (key: keyof EmailPrefs, value: boolean) => {
    setSaving(key);
    setStatus({ kind: 'idle' });
    try {
      await updateEmailPrefs({ [key]: value });
      setStatus({ kind: 'saved' });
    } catch (caught) {
      setStatus({ kind: 'error', message: errorMessage(caught) });
    } finally {
      setSaving(null);
    }
  };

  const options = EMAIL_OPTIONS.filter((option) => !option.forPosters || canPost(profile));
  return (
    <div>
      <div className={cx('grid gap-3', options.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2')}>
        {options.map(({ key, icon: Icon, label, description }) => (
          <CheckOption
            key={key}
            checked={profile.emailPrefs[key]}
            onChange={(value) => {
              if (saving === null) void change(key, value);
            }}
            icon={saving === key ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Icon className="h-4 w-4" aria-hidden />}
            label={label}
            description={description}
          />
        ))}
      </div>
      <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">
        Emails never include what someone wrote: read and reply on JobDrop. Account emails, such as verification codes and password resets, are always sent.
      </p>
      <div aria-live="polite">
        {status.kind === 'saved' && <p className="mt-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">Your email choices are saved.</p>}
        {status.kind === 'error' && <FormError message={status.message} className="mt-3" />}
      </div>
    </div>
  );
}

const DELETED_ITEMS = [
  'Your account, name and phone number',
  'Quick jobs, job adverts and Marketplace items you posted, with their photos',
  'Your profile and its photos',
  'Your job applications',
  'Your chats, which also disappear for the other person',
  'Your Community posts, group chat messages, pictures, comments and likes',
  'Your review of JobDrop and any reports you sent',
];

function DeleteAccount({ onDeleted }: { onDeleted: () => void }) {
  const { deleteAccount } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  const cancel = () => {
    setOpen(false);
    setPassword('');
    setUnderstood(false);
    setError('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!password) return setError('Enter your password to confirm it is you.');
    if (!understood) return setError('Tick the box to confirm you understand this cannot be undone.');
    setDeleting(true);
    setError('');
    try {
      await deleteAccount(password);
      onDeleted();
    } catch (caught) {
      setError(errorMessage(caught));
      setDeleting(false);
    }
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={cx(dangerOutlineButtonClass, 'px-4 py-2.5 text-sm')}>
        <Trash2 className="h-4 w-4" /> Delete my account
      </button>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10 sm:p-5">
      <div>
        <p className="text-sm font-bold text-red-800 dark:text-red-300">This permanently deletes:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-900/80 dark:text-red-200/80">
          {DELETED_ITEMS.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-red-900/80 dark:text-red-200/80">
          Quick jobs you were chosen for go back to New, so the customer can find someone else. Group chats you started stay open for their members. Records of things you bought in the JobDrop Shop are kept,
          without your account, because the law requires sales records. Deleted accounts can't be brought back.
        </p>
      </div>

      <Field label="Your password">
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" className={inputClass} />
      </Field>

      <label className="flex items-start gap-2.5 text-sm font-medium text-ink-800 dark:text-ink-200">
        <input type="checkbox" checked={understood} onChange={(event) => setUnderstood(event.target.checked)} className="mt-0.5 h-4 w-4 accent-red-600" />
        I understand my account and everything above will be deleted, and this can't be undone.
      </label>

      <FormError message={error} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="submit" disabled={deleting} className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60">
          <Trash2 className="h-4 w-4" /> {deleting ? 'Deleting…' : 'Delete my account permanently'}
        </button>
        <button type="button" onClick={cancel} disabled={deleting} className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm')}>
          Keep my account
        </button>
      </div>
    </form>
  );
}

function AccountForm({ profile, onSignOut }: { profile: Profile; onSignOut: () => void }) {
  const { updateProfile } = useAuth();
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [status, setStatus] = useState<{ kind: 'idle' | 'saving' | 'saved' } | { kind: 'error'; message: string }>({ kind: 'idle' });

  const unchanged = fullName.trim() === profile.fullName && phone.trim() === profile.phone;

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!fullName.trim()) {
      setStatus({ kind: 'error', message: 'Your name cannot be empty.' });
      return;
    }
    if (phone.replace(/\D/g, '').length < 7) {
      setStatus({ kind: 'error', message: 'Add a phone number so people you work with can call you.' });
      return;
    }
    setStatus({ kind: 'saving' });
    try {
      await updateProfile({ fullName: fullName.trim(), phone: phone.trim() });
      setStatus({ kind: 'saved' });
    } catch (caught) {
      setStatus({ kind: 'error', message: errorMessage(caught) });
    }
  };

  return (
    <form onSubmit={save} noValidate>
      <dl className="grid gap-3 rounded-xl bg-ink-50 p-4 text-sm dark:bg-ink-800 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold text-ink-500 dark:text-ink-400">Email</dt>
          <dd className="mt-0.5 font-medium text-ink-900 dark:text-white">{profile.email}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink-500 dark:text-ink-400">Account type</dt>
          <dd className="mt-0.5 font-medium text-ink-900 dark:text-white">
            {ROLE_LABELS[profile.role]}
            {profile.isAdmin && ' · Admin'}
          </dd>
        </div>
      </dl>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Full name">
          <input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" className={inputClass} />
        </Field>
        <Field label="Phone number">
          <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" className={inputClass} />
        </Field>
      </div>

      {status.kind === 'error' && <FormError message={status.message} className="mt-4" />}
      {status.kind === 'saved' && <p className="mt-4 text-sm font-medium text-emerald-700 dark:text-emerald-400">Your details are saved.</p>}

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <button type="submit" disabled={unchanged || status.kind === 'saving'} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm disabled:opacity-50')}>
          <Check className="h-4 w-4" /> {status.kind === 'saving' ? 'Saving…' : 'Save changes'}
        </button>
        <button type="button" onClick={onSignOut} className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm')}>
          <LogOut className="h-4 w-4" /> Log out
        </button>
      </div>
    </form>
  );
}

function SettingsSection({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description: string; children: ReactNode }) {
  return (
    <section className={cx(cardClass, 'p-5 sm:p-7')}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-accent-700 dark:text-accent-400" />
        <div>
          <h2 className="text-lg font-bold text-ink-900 dark:text-white">{title}</h2>
          <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Guideline({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-ink-200 p-4 dark:border-ink-700">
      <p className="flex items-center gap-2 text-sm font-bold text-ink-900 dark:text-white">
        <Check className="h-4 w-4 text-accent-700 dark:text-accent-400" />
        {title}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-ink-600 dark:text-ink-400">{text}</p>
    </div>
  );
}
