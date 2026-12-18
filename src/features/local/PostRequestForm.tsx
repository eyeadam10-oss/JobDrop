import { useState, type FormEvent } from 'react';
import { Banknote, CalendarDays, CreditCard, MapPin, MessageSquare, Save, Sparkles } from 'lucide-react';
import { FeeNote } from '@/components/ui/FeeNote';
import { Field, FormError } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { AgreeCheckbox } from '@/components/ui/Rules';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { MAX_PRICE, TIMINGS, TRADES, TRADE_STYLES } from '@/constants';
import { POSTING_FEES } from '@/lib/listing';
import { cx, errorMessage, formatPrice, parsePrice } from '@/lib/utils';
import type { NewServiceRequest, Timing, Trade } from '@/types';
import { POSTING_RULES_TITLE } from './quickJobRules';

// The poster's name comes from their account. Workers reply in JobDrop's own Chat.
interface FormState {
  trade: Trade | '';
  location: string;
  details: string;
  timing: Timing | '';
  timingDate: string;
  /** Empty means "open to offers". */
  price: string;
}

type FormErrors = Partial<Record<keyof FormState, string>>;

const EMPTY_FORM: FormState = {
  trade: '',
  location: '',
  details: '',
  timing: '',
  timingDate: '',
  price: '',
};

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {};
  const price = parsePrice(form.price);
  if (!form.trade) errors.trade = 'Pick a trade for the job.';
  if (!form.location.trim()) errors.location = 'Add a postcode or area so pros can be matched locally.';
  if (form.details.trim().length < 10) errors.details = 'Give a short summary (at least 10 characters).';
  if (!form.timing) errors.timing = 'Choose when you need the work done.';
  if (form.timing === 'Specific Date' && !form.timingDate) errors.timingDate = 'Pick the date you prefer.';
  if (price !== null && (Number.isNaN(price) || price <= 0)) errors.price = 'Enter a price like 60 or 59.50, or leave it empty.';
  else if (price !== null && price > MAX_PRICE) errors.price = `Enter a price of up to ${formatPrice(MAX_PRICE)}.`;
  return errors;
}

const iconClass = 'h-4 w-4 text-accent-700 dark:text-accent-400';

const toFormState = (job: NewServiceRequest): FormState => ({
  trade: job.trade,
  location: job.location,
  details: job.details,
  timing: job.timing,
  timingDate: job.timingDate ?? '',
  price: job.price === null ? '' : String(job.price),
});

interface Props {
  onSubmit: (request: NewServiceRequest) => Promise<void>;
  /** Editing a job already posted: the form starts with its details and saves without the rules tick box or payment. */
  initial?: NewServiceRequest;
  onCancel?: () => void;
}

export default function PostRequestForm({ onSubmit, initial, onCancel }: Props) {
  const editing = initial !== undefined;
  const fee = POSTING_FEES.quick;
  const [form, setForm] = useState<FormState>(() => (initial ? toFormState(initial) : EMPTY_FORM));
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState('');

  const update = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    const needsAgreement = !editing && !agreed;
    setAgreeError(needsAgreement ? 'Please tick the box to agree to the rules before you post.' : '');
    if (Object.keys(nextErrors).length > 0 || needsAgreement || !form.trade || !form.timing) return;

    setSubmitting(true);
    setSubmitError('');
    try {
      await onSubmit({
        trade: form.trade,
        location: form.location.trim(),
        details: form.details.trim(),
        timing: form.timing,
        timingDate: form.timing === 'Specific Date' ? form.timingDate : undefined,
        price: parsePrice(form.price),
      });
    } catch (caught) {
      setSubmitError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <Field group label="Trade / Category" required icon={<Sparkles className="h-4 w-4 text-amber-600 dark:text-amber-400" />} error={errors.trade}>
        <div className="flex flex-wrap gap-2">
          {TRADES.map((trade) => (
            <Pill key={trade} active={form.trade === trade} onClick={() => update('trade', trade)}>
              <span aria-hidden>{TRADE_STYLES[trade].icon}</span>
              {trade}
            </Pill>
          ))}
        </div>
      </Field>

      <Field label="Location / Postcode or Area" required icon={<MapPin className={iconClass} />} error={errors.location}>
        <input
          type="text"
          value={form.location}
          onChange={(event) => update('location', event.target.value)}
          placeholder="e.g. Bristol, BS7"
          className={inputClass}
        />
      </Field>

      <Field label="Job Summary & Details" required icon={<MessageSquare className={iconClass} />} error={errors.details}>
        <textarea
          rows={4}
          value={form.details}
          onChange={(event) => update('details', event.target.value)}
          placeholder="Describe the job — what needs doing, the size of the task, anything the pro should know."
          className={inputClass}
        />
      </Field>

      <Field group label="Preferred Timing" required icon={<CalendarDays className={iconClass} />} error={errors.timing ?? errors.timingDate}>
        <div className="flex flex-wrap gap-2">
          {TIMINGS.map((timing) => (
            <Pill key={timing} tone="accent" active={form.timing === timing} onClick={() => update('timing', timing)}>
              {timing}
            </Pill>
          ))}
        </div>
        {form.timing === 'Specific Date' && (
          <input
            type="date"
            aria-label="Preferred date"
            value={form.timingDate}
            onChange={(event) => update('timingDate', event.target.value)}
            className={cx(inputClass, 'mt-2 max-w-xs')}
          />
        )}
      </Field>

      <Field label="Your price" hint="optional" icon={<Banknote className={iconClass} />} error={errors.price}>
        <div className="relative max-w-[12rem]">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-500 dark:text-ink-400">£</span>
          <input
            value={form.price}
            onChange={(event) => update('price', event.target.value)}
            inputMode="decimal"
            placeholder="e.g. 60"
            className={cx(inputClass, 'pl-7')}
          />
        </div>
        <span className="mt-1.5 block text-xs text-ink-500 dark:text-ink-400">
          What you'll pay for the job. Leave it empty if you're open to offers. Workers can take your price or offer their own, and you agree the price in Chat.
        </span>
      </Field>

      {!editing && (
        <>
          <AgreeCheckbox checked={agreed} onChange={setAgreed} error={agreeError}>
            I have read and agree to the {POSTING_RULES_TITLE.toLowerCase()} above.
          </AgreeCheckbox>
          <FeeNote>
            Posting a quick job costs <strong>{fee.price}</strong>. You pay by card on Stripe's secure page, and your job goes live as soon as
            the payment goes through. It stays live {fee.duration}. If you don't finish paying, it's saved as a draft in My Quick Jobs.
          </FeeNote>
        </>
      )}

      <FormError message={submitError} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={submitting}
          className={cx(
            primaryButtonClass,
            'w-full px-5 py-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-accent-600 focus:ring-offset-2 disabled:opacity-60 dark:focus:ring-accent-400 dark:focus:ring-offset-ink-900 sm:w-auto',
          )}
        >
          {editing ? (
            <>
              <Save className="h-4 w-4" /> {submitting ? 'Saving…' : 'Save changes'}
            </>
          ) : (
            <>
              <CreditCard className="h-4 w-4" /> {submitting ? 'Opening secure payment…' : `Continue to payment · ${fee.price}`}
            </>
          )}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={submitting} className={cx(secondaryButtonClass, 'w-full px-5 py-3 text-sm sm:w-auto')}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
