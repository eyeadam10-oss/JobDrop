import { useState } from 'react';
import { Bell, Check, Database, FileText, Mail, MessageCircle, Moon, Phone, ShieldCheck, Sun, TriangleAlert } from 'lucide-react';
import { CHANNELS, type AppSettings, type ContactChannel } from '../types';
import { useLocalStorage } from '../useLocalStorage';

const DEFAULT_SETTINGS: AppSettings = {
  emailAlerts: true,
  smsAlerts: false,
  jobMatchUpdates: true,
  defaultLocation: '',
  preferredContact: 'Website/App message',
  displayName: '',
};

const INPUT_CLASS = 'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-400/20';

interface Props {
  theme: 'light' | 'dark';
  onThemeToggle: () => void;
  onReport: () => void;
  onClearData: () => void;
}

export default function SettingsPage({ theme, onThemeToggle, onReport, onClearData }: Props) {
  const [settings, setSettings] = useLocalStorage<AppSettings>('jobdrop.settings', DEFAULT_SETTINGS);
  const [confirmClear, setConfirmClear] = useState(false);

  const update = <K extends keyof AppSettings>(field: K, value: AppSettings[K]) => {
    setSettings((current) => ({ ...current, [field]: value }));
  };

  const clearData = () => {
    onClearData();
    setSettings(DEFAULT_SETTINGS);
    setConfirmClear(false);
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="mb-2 text-sm font-semibold text-teal-700 dark:text-teal-400">System</p>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Manage your JobDrop preferences and local profile defaults.</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        <SectionHeading icon={<Sun className="h-5 w-5" />} title="Appearance" description="Choose how JobDrop looks on this device." />
        <button type="button" onClick={onThemeToggle} className="mt-5 flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-teal-400 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-teal-500 sm:max-w-md">
          <span className="flex items-center gap-3">
            {theme === 'dark' ? <Moon className="h-5 w-5 text-amber-400" /> : <Sun className="h-5 w-5 text-teal-700 dark:text-teal-400" />}
            <span>
              <span className="block text-sm font-bold text-slate-900 dark:text-white">{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">Synced with the sidebar toggle</span>
            </span>
          </span>
          <span className="rounded-full bg-teal-100 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:bg-teal-500/15 dark:text-teal-300">Active</span>
        </button>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        <SectionHeading icon={<Bell className="h-5 w-5" />} title="Notifications Preferences" description="Choose which updates are useful to you." />
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <PreferenceToggle checked={settings.emailAlerts} onChange={(value) => update('emailAlerts', value)} icon={<Mail className="h-4 w-4" />} label="Email alerts" />
          <PreferenceToggle checked={settings.smsAlerts} onChange={(value) => update('smsAlerts', value)} icon={<MessageCircle className="h-4 w-4" />} label="WhatsApp / SMS alerts" />
          <PreferenceToggle checked={settings.jobMatchUpdates} onChange={(value) => update('jobMatchUpdates', value)} icon={<Bell className="h-4 w-4" />} label="Job match updates" />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        <SectionHeading icon={<Phone className="h-5 w-5" />} title="Account & Profile Defaults" description="These defaults make future posts quicker. They stay on this browser." />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">Display name</span>
            <input value={settings.displayName} onChange={(event) => update('displayName', event.target.value)} placeholder="e.g. Alex Morgan" className={INPUT_CLASS} />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">Default location / postcode</span>
            <input value={settings.defaultLocation} onChange={(event) => update('defaultLocation', event.target.value)} placeholder="e.g. Bristol, BS7" className={INPUT_CLASS} />
          </label>
          <label className="block sm:col-span-2">
            <span className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">Preferred contact method</span>
            <select value={settings.preferredContact} onChange={(event) => update('preferredContact', event.target.value as ContactChannel)} className={`${INPUT_CLASS} sm:max-w-md`}>
              {CHANNELS.map((channel) => <option key={channel}>{channel}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        <SectionHeading icon={<ShieldCheck className="h-5 w-5" />} title="Privacy & Data" description="JobDrop currently stores your posts and preferences in this browser for this prototype." />
        <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Your requests, adverts, worker availability, settings, applications, and reports are kept locally on this device. Files are not uploaded; only selected filenames are used in the prototype.
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          {confirmClear ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-500/30 dark:bg-red-500/10">
              <span className="text-sm font-semibold text-red-700 dark:text-red-300">Clear all locally saved JobDrop data?</span>
              <button type="button" onClick={clearData} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700">Confirm clear</button>
              <button type="button" onClick={() => setConfirmClear(false)} className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-300 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-600">Cancel</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmClear(true)} className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10">
              <Database className="h-4 w-4" /> Clear Local Browser Data
            </button>
          )}
          <button type="button" onClick={onReport} className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400">
            <TriangleAlert className="h-4 w-4" /> Report an Issue or Complaint
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        <SectionHeading icon={<FileText className="h-5 w-5" />} title="Support & Posting Guidelines" description="A quick reminder for keeping JobDrop useful and welcoming." />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Guideline title="LocalBridge" text="Post genuine local service needs with clear details, accurate locations, and respectful contact information. Do not post spam, unsafe requests, or unrelated promotions." />
          <Guideline title="JobAlert" text="Advertise real employment opportunities with honest role details, clear expectations, and safe application information. Never request sensitive payment or identity details." />
        </div>
      </section>
    </div>
  );
}

function SectionHeading({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return <div className="flex items-start gap-3"><span className="mt-0.5 text-teal-700 dark:text-teal-400">{icon}</span><div><h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p></div></div>;
}

function PreferenceToggle({ checked, onChange, icon, label }: { checked: boolean; onChange: (value: boolean) => void; icon: React.ReactNode; label: string }) {
  return <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${checked ? 'border-teal-500 bg-teal-50 dark:border-teal-400 dark:bg-teal-500/10' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'}`}><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 accent-teal-600" /><span className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">{icon}{label}</span></label>;
}

function Guideline({ title, text }: { title: string; text: string }) {
  return <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><p className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white"><Check className="h-4 w-4 text-teal-700 dark:text-teal-400" />{title}</p><p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{text}</p></div>;
}
