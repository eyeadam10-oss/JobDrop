import { useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, BriefcaseBusiness, CheckCircle2, ClipboardList, Loader2, Save } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { inputClass, primaryButtonClass } from '@/components/ui/styles';
import type { PaymentSettingsApi } from '@/hooks/usePaymentSettings';
import { PAYMENT_PROVIDER_CONNECTED } from '@/lib/payments';
import { cx, errorMessage, formatPrice, parsePrice } from '@/lib/utils';

const MAX_FEE = 1000;

/** Admin Control → Payments: one switch for charging to post quick jobs and job adverts. */
export function PaymentsHub({ payments }: { payments: PaymentSettingsApi }) {
  if (!payments.loaded) {
    return (
      <p className="flex items-center gap-2 py-10 text-sm text-ink-500 dark:text-ink-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading payment settings…
      </p>
    );
  }
  // The fee boxes start from the saved fees, so they are filled in only once those have loaded.
  return <PaymentsSettings payments={payments} />;
}

function PaymentsSettings({ payments }: { payments: PaymentSettingsApi }) {
  const { settings, setUp, save } = payments;
  const [quickJobFee, setQuickJobFee] = useState(settings.quickJobFee ? String(settings.quickJobFee) : '');
  const [jobAdvertFee, setJobAdvertFee] = useState(settings.jobAdvertFee ? String(settings.jobAdvertFee) : '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [busy, setBusy] = useState(false);

  if (!setUp) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        Payment settings are not set up yet. Run <code className="font-mono">supabase/005_payments.sql</code> in the Supabase SQL Editor, then reload this page.
        Until then, posting is free.
      </div>
    );
  }

  const readFee = (text: string): number | null => {
    const fee = parsePrice(text) ?? 0;
    if (Number.isNaN(fee) || fee < 0 || fee > MAX_FEE) return null;
    return fee;
  };

  const run = async (enabled: boolean, message: string) => {
    const quick = readFee(quickJobFee);
    const advert = readFee(jobAdvertFee);
    if (quick === null || advert === null) return setError(`Enter each fee as an amount from £0 to ${formatPrice(MAX_FEE)}, like 5 or 4.99.`);
    setBusy(true);
    setError('');
    setSaved('');
    try {
      await save({ enabled, quickJobFee: quick, jobAdvertFee: advert });
      setSaved(message);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const saveFees = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void run(settings.enabled, 'Fees saved.');
  };

  const toggle = () => void run(!settings.enabled, settings.enabled ? 'Payments are off: posting is free.' : 'Payments are on.');

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-bold text-ink-900 dark:text-white">Payments</h2>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
          Choose whether people pay to post a quick job on LocalBridge or a job advert on JobAlert. The change applies to everyone straight away.
        </p>
      </div>

      <div
        className={cx(
          'flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between',
          settings.enabled ? 'border-accent-300 bg-accent-50 dark:border-accent-500/40 dark:bg-accent-500/10' : 'border-ink-200 dark:border-ink-700',
        )}
      >
        <div>
          <p className="font-bold text-ink-900 dark:text-white">Charge to post</p>
          <p className="mt-0.5 text-sm text-ink-600 dark:text-ink-300">
            {settings.enabled ? 'On: posters pay the fees below before their post goes live.' : 'Off: posting quick jobs and job adverts is free.'}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.enabled}
          aria-label="Charge to post"
          disabled={busy}
          onClick={toggle}
          className={cx(
            'relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition disabled:opacity-60',
            settings.enabled ? 'bg-accent-700 dark:bg-accent-500' : 'bg-ink-300 dark:bg-ink-600',
          )}
        >
          <span className={cx('inline-block h-6 w-6 rounded-full bg-white shadow transition', settings.enabled ? 'translate-x-7' : 'translate-x-1')} />
        </button>
      </div>

      {settings.enabled && !PAYMENT_PROVIDER_CONNECTED && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            No payment provider is connected yet, so while this is on nobody can post in a section with a fee above £0. Turn it off to let everyone post for free
            again.
          </span>
        </div>
      )}

      <form onSubmit={saveFees} className="space-y-4">
        <h3 className="text-sm font-bold text-ink-900 dark:text-white">Fees</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <FeeField icon={<ClipboardList className="h-4 w-4" />} label="Quick job (LocalBridge)" value={quickJobFee} onChange={setQuickJobFee} />
          <FeeField icon={<BriefcaseBusiness className="h-4 w-4" />} label="Job advert (JobAlert)" value={jobAdvertFee} onChange={setJobAdvertFee} />
        </div>
        <p className="text-xs text-ink-500 dark:text-ink-400">A fee of £0 keeps that section free even while payments are on.</p>
        <FormError message={error} />
        {saved && (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" /> {saved}
          </p>
        )}
        <button type="submit" disabled={busy} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm disabled:opacity-60')}>
          <Save className="h-4 w-4" /> Save fees
        </button>
      </form>
    </div>
  );
}

function FeeField({ icon, label, value, onChange }: { icon: ReactNode; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold text-ink-800 dark:text-ink-200">
        <span className="text-accent-700 dark:text-accent-400">{icon}</span>
        {label}
      </span>
      <div className="relative max-w-[12rem]">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-500 dark:text-ink-400">£</span>
        <input value={value} onChange={(event) => onChange(event.target.value)} inputMode="decimal" placeholder="0" className={cx(inputClass, 'pl-7')} />
      </div>
    </label>
  );
}
