import { useState, type FormEvent } from 'react';
import { Send } from 'lucide-react';
import { CheckOption } from '@/components/ui/CheckOption';
import { Field, FormError } from '@/components/ui/Field';
import { AgreeCheckbox } from '@/components/ui/Rules';
import { cardClass, inputClass, primaryButtonClass } from '@/components/ui/styles';
import { JOB_TYPES } from '@/constants';
import { cx, errorMessage } from '@/lib/utils';
import type { JobType, NewJobAdvert } from '@/types';
import { ADVERTISE_RULES_TITLE } from './jobAdvertRules';

type FormState = Omit<NewJobAdvert, 'pay'> & { pay: string };

const EMPTY_FORM: FormState = {
  title: '',
  employer: '',
  location: '',
  jobType: JOB_TYPES[0],
  pay: '',
  description: '',
  requireCv: false,
  requireCoverLetter: false,
};

export default function JobAdvertForm({ onSubmit }: { onSubmit: (advert: NewJobAdvert) => Promise<void> }) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState('');

  const update = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const detailsMissing = !form.title.trim() || !form.employer.trim() || !form.location.trim() || form.description.trim().length < 20;
    setError(detailsMissing ? 'Add a job title, employer, location, and a description of at least 20 characters.' : '');
    setAgreeError(agreed ? '' : 'Please tick the box to agree to the rules before you publish.');
    if (detailsMissing || !agreed) return;
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        ...form,
        title: form.title.trim(),
        employer: form.employer.trim(),
        location: form.location.trim(),
        pay: form.pay.trim() || undefined,
        description: form.description.trim(),
      });
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className={cx(cardClass, 'p-5 sm:p-7')}>
      <div className="mb-5">
        <h2 className="text-lg font-bold text-ink-900 dark:text-white">Post a Job Advert</h2>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">Give applicants the details they need to decide if the role is right for them.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Job Title" required>
          <input value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Weekend Shop Assistant" className={inputClass} />
        </Field>
        <Field label="Business / Employer Name" required>
          <input value={form.employer} onChange={(event) => update('employer', event.target.value)} placeholder="e.g. Greenway Market" className={inputClass} />
        </Field>
        <Field label="Location / Area" required>
          <input value={form.location} onChange={(event) => update('location', event.target.value)} placeholder="e.g. Manchester, M20" className={inputClass} />
        </Field>
        <Field label="Job Type" required>
          <select value={form.jobType} onChange={(event) => update('jobType', event.target.value as JobType)} className={inputClass}>
            {JOB_TYPES.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </Field>
        <Field label="Pay / Salary Range" hint="Optional">
          <input value={form.pay} onChange={(event) => update('pay', event.target.value)} placeholder="e.g. £12.50 per hour or £28k–£32k" className={inputClass} />
        </Field>
        <Field label="Job Description" required className="sm:col-span-2">
          <textarea
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            rows={5}
            placeholder="Describe the responsibilities, hours, experience, and what makes the role a good opportunity."
            className={inputClass}
          />
        </Field>
      </div>

      <fieldset className="mt-5">
        <legend className="text-sm font-semibold text-ink-800 dark:text-ink-200">What should applicants include?</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <CheckOption
            checked={form.requireCv}
            onChange={(checked) => update('requireCv', checked)}
            label="Require CV"
            description="Applicants must upload or summarise their CV."
          />
          <CheckOption
            checked={form.requireCoverLetter}
            onChange={(checked) => update('requireCoverLetter', checked)}
            label="Require Cover Letter"
            description="Applicants must include a short introduction."
          />
        </div>
      </fieldset>

      <div className="mt-5">
        <AgreeCheckbox checked={agreed} onChange={setAgreed} error={agreeError}>
          I have read and agree to the {ADVERTISE_RULES_TITLE.toLowerCase()} above.
        </AgreeCheckbox>
      </div>

      <FormError message={error} className="mt-4" />
      <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'mt-5 px-5 py-3 text-sm disabled:opacity-60')}>
        <Send className="h-4 w-4" /> {submitting ? 'Publishing…' : 'Publish Job Advert'}
      </button>
    </form>
  );
}
