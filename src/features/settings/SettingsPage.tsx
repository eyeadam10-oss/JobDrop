import { useState, type FormEvent, type ReactNode } from 'react';
import {
  Bell,
  Check,
  FileText,
  LogOut,
  Mail,
  MessageCircle,
  Moon,
  Phone,
  RotateCcw,
  ShieldCheck,
  Sun,
  TriangleAlert,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { CheckOption } from '@/components/ui/CheckOption';
import { Field, FormError } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, dangerOutlineButtonClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { CHANNELS, ROLE_LABELS, STORAGE_KEYS } from '@/constants';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { cx, errorMessage } from '@/lib/utils';
import type { AppSettings, ContactChannel, Profile, Theme } from '@/types';

const DEFAULT_SETTINGS: AppSettings = {
  emailAlerts: true,
  smsAlerts: false,
  jobMatchUpdates: true,
  defaultLocation: '',
  preferredContact: 'Website/App message',
};

interface Props {
  theme: Theme;
  onThemeToggle: () => void;
  onReport: () => void;
  onSignOut: () => void;
}

export default function SettingsPage({ theme, onThemeToggle, onReport, onSignOut }: Props) {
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

      <SettingsSection icon={Sun} title="Appearance" description="Choose how JobDrop looks on this device.">
        <button
          type="button"
          onClick={onThemeToggle}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-teal-500 sm:max-w-md"
        >
          <span className="flex items-center gap-3">
            {theme === 'dark' ? <Moon className="h-5 w-5 text-amber-400" /> : <Sun className="h-5 w-5 text-teal-700 dark:text-teal-400" />}
            <span>
              <span className="block text-sm font-bold text-slate-900 dark:text-white">{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">Synced with the sidebar toggle</span>
            </span>
          </span>
          <span className="rounded-full bg-teal-100 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:bg-teal-500/15 dark:text-teal-300">Active</span>
        </button>
      </SettingsSection>

      <SettingsSection icon={Bell} title="Notifications Preferences" description="Choose which updates are useful to you.">
        <div className="grid gap-3 sm:grid-cols-3">
          <CheckOption checked={settings.emailAlerts} onChange={(value) => update('emailAlerts', value)} icon={<Mail className="h-4 w-4" />} label="Email alerts" />
          <CheckOption checked={settings.smsAlerts} onChange={(value) => update('smsAlerts', value)} icon={<MessageCircle className="h-4 w-4" />} label="WhatsApp / SMS alerts" />
          <CheckOption checked={settings.jobMatchUpdates} onChange={(value) => update('jobMatchUpdates', value)} icon={<Bell className="h-4 w-4" />} label="Job match updates" />
        </div>
      </SettingsSection>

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
        <div className="rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Your account, posts, applications and reports are stored securely online so the people you work with can see them. Your phone number is not shown
          on public posts. Preferences on this page stay on this device. Files are not uploaded; only selected filenames are kept.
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
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-300 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-600"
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
            title="LocalBridge"
            text="Post genuine local service needs with clear details, accurate locations, and respectful contact information. Do not post spam, unsafe requests, or unrelated promotions."
          />
          <Guideline
            title="JobAlert"
            text="Advertise real employment opportunities with honest role details, clear expectations, and safe application information. Never request sensitive payment or identity details."
          />
        </div>
      </SettingsSection>
    </div>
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
      <dl className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">Email</dt>
          <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">{profile.email}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">Account type</dt>
          <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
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
        <Icon className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-400" />
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Guideline({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <p className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
        <Check className="h-4 w-4 text-teal-700 dark:text-teal-400" />
        {title}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{text}</p>
    </div>
  );
}
