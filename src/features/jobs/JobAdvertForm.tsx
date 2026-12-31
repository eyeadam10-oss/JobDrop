import { useState, type FormEvent } from 'react';
import { CreditCard, Package, Save, Send } from 'lucide-react';
import { CheckOption } from '@/components/ui/CheckOption';
import { FeeNote } from '@/components/ui/FeeNote';
import { Field, FormError } from '@/components/ui/Field';
import { AgreeCheckbox } from '@/components/ui/Rules';
import { cardClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { JOB_TYPES } from '@/constants';
import { FeePrice } from '@/features/fees/FeeParts';
import { postsText, usePostingFees } from '@/features/fees/postingFees';
import { POSTING_FEES } from '@/lib/listing';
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

interface Props {
  onSubmit: (advert: NewJobAdvert) => Promise<void>;
  /** Editing an advert already posted: the form starts with its details and saves without the rules tick box or payment. */
  initial?: NewJobAdvert;
  onCancel?: () => void;
}

export default function JobAdvertForm({ onSubmit, initial, onCancel }: Props) {
  const editing = initial !== undefined;
  const fees = usePostingFees();
  const now = fees.fee('advert');
  const fee = { ...POSTING_FEES.advert, free: now.free, price: now.price };
  /** Bundle posts left: a new advert is published with one of these instead of paying (see postAdvert in App.tsx). Not used while posting is free. */
  const bundleLeft = editing || fee.free ? 0 : fees.credits.advert;
  const [form, setForm] = useState<FormState>(() => (initial ? { ...initial, pay: initial.pay ?? '' } : EMPTY_FORM));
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
    const needsAgreement = !editing && !agreed;
    setAgreeError(needsAgreement ? 'Please tick the box to agree to the rules before you publish.' : '');
    if (detailsMissing || needsAgreement) return;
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
        <h2 className="text-lg font-bold text-ink-900 dark:text-white">{editing ? 'Edit job advert' : 'Post a Job Advert'}</h2>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
          {editing ? 'Changes are free and show straight away.' : 'Give applicants the details they need to decide if the role is right for them.'}
        </p>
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

      {!editing && (
        <div className="mt-5 space-y-4">
          <AgreeCheckbox checked={agreed} onChange={setAgreed} error={agreeError}>
            I have read and agree to the {ADVERTISE_RULES_TITLE.toLowerCase()} above.
          </AgreeCheckbox>
          {fee.free ? (
            <FeeNote>
              Posting a job advert is <strong>free</strong> right now. It goes live as soon as you publish it and stays live {fee.duration}. You can
              edit it for free while it's live.
            </FeeNote>
          ) : bundleLeft > 0 ? (
            <FeeNote>
              You have <strong>{postsText('advert', bundleLeft)}</strong> left in your bundle, so this one is already paid for: it goes live as
              soon as you post it and stays live {fee.duration}. You can edit it for free while it's live.
            </FeeNote>
          ) : (
            <FeeNote>
              Posting a job advert costs <FeePrice kind="advert" /> and it stays live {fee.duration}. You pay by card on Stripe's secure page,
              and your advert goes live as soon as the payment goes through. You can edit it for free while it's live. If you don't finish
              paying, it's saved as a draft in My Adverts.
            </FeeNote>
          )}
        </div>
      )}

      <FormError message={error} className="mt-4" />
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'px-5 py-3 text-sm disabled:opacity-60')}>
          {editing ? (
            <>
              <Save className="h-4 w-4" /> {submitting ? 'Saving…' : 'Save changes'}
            </>
          ) : bundleLeft > 0 ? (
            <>
              <Package className="h-4 w-4" /> {submitting ? 'Publishing…' : `Post with your bundle (${bundleLeft} left)`}
            </>
          ) : (
            <>
              {fee.free ? <Send className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
              {fee.free ? (submitting ? 'Publishing…' : 'Publish for free') : submitting ? 'Opening secure payment…' : `Continue to payment · ${fee.price}`}
            </>
          )}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={submitting} className={cx(secondaryButtonClass, 'px-5 py-3 text-sm')}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
