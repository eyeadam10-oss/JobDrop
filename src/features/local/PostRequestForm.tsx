import { useState, type FormEvent } from 'react';
import { CalendarDays, MapPin, MessageSquare, Send, Sparkles } from 'lucide-react';
import { Field, FormError } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { inputClass, primaryButtonClass } from '@/components/ui/styles';
import { CHANNELS, TIMINGS, TRADES, TRADE_STYLES } from '@/constants';
import { cx, errorMessage } from '@/lib/utils';
import type { ContactChannel, NewServiceRequest, Timing, Trade } from '@/types';

// The poster's name and contact details come from their account.
interface FormState {
  trade: Trade | '';
  location: string;
  details: string;
  timing: Timing | '';
  timingDate: string;
  channels: ContactChannel[];
}

type FormErrors = Partial<Record<keyof FormState, string>>;

const EMPTY_FORM: FormState = {
  trade: '',
  location: '',
  details: '',
  timing: '',
  timingDate: '',
  channels: [],
};

function validate(form: FormState): FormErrors {
  const errors: FormErrors = {};
  if (!form.trade) errors.trade = 'Pick a trade for the job.';
  if (!form.location.trim()) errors.location = 'Add a postcode or area so pros can be matched locally.';
  if (form.details.trim().length < 10) errors.details = 'Give a short summary (at least 10 characters).';
  if (!form.timing) errors.timing = 'Choose when you need the work done.';
  if (form.timing === 'Specific Date' && !form.timingDate) errors.timingDate = 'Pick the date you prefer.';
  if (form.channels.length === 0) errors.channels = 'Select at least one way for the matchmaker to reach you.';
  return errors;
}

const iconClass = 'h-4 w-4 text-accent-700 dark:text-accent-400';

export default function PostRequestForm({ onSubmit }: { onSubmit: (request: NewServiceRequest) => Promise<void> }) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const toggleChannel = (channel: ContactChannel) => {
    update('channels', form.channels.includes(channel) ? form.channels.filter((c) => c !== channel) : [...form.channels, channel]);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !form.trade || !form.timing) return;

    setSubmitting(true);
    setSubmitError('');
    try {
      await onSubmit({
        trade: form.trade,
        location: form.location.trim(),
        details: form.details.trim(),
        timing: form.timing,
        timingDate: form.timing === 'Specific Date' ? form.timingDate : undefined,
        channels: form.channels,
      });
      setForm(EMPTY_FORM);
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

      <Field group label="Preferred Contact Channels" required error={errors.channels}>
        <div className="flex flex-wrap gap-2">
          {CHANNELS.map((channel) => (
            <Pill key={channel} tone="amber" active={form.channels.includes(channel)} onClick={() => toggleChannel(channel)}>
              {channel}
            </Pill>
          ))}
        </div>
      </Field>

      <FormError message={submitError} />
      <button
        type="submit"
        disabled={submitting}
        className={cx(
          primaryButtonClass,
          'w-full px-5 py-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-accent-600 focus:ring-offset-2 disabled:opacity-60 dark:focus:ring-accent-400 dark:focus:ring-offset-ink-900 sm:w-auto',
        )}
      >
        <Send className="h-4 w-4" /> {submitting ? 'Posting…' : 'Post Request'}
      </button>
    </form>
  );
}
