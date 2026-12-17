import { useState, type FormEvent } from 'react';
import { Flag, Send, X } from 'lucide-react';
import { Field, FormError } from '@/components/ui/Field';
import { inputClass, primaryButtonClass } from '@/components/ui/styles';
import { REPORT_REASONS } from '@/constants';
import { cx, errorMessage } from '@/lib/utils';
import type { NewComplaintReport, ReportTarget } from '@/types';

const TARGET_OPTIONS: { value: ReportTarget; label: string }[] = [
  { value: 'worker', label: 'Reporting a Worker' },
  { value: 'customer', label: 'Reporting a Customer' },
];

interface Props {
  /** Pre-filled name of the person or post being reported; may be empty. */
  targetName: string;
  onClose: () => void;
  onSubmit: (report: NewComplaintReport) => Promise<void>;
}

export default function ReportModal({ targetName: initialTargetName, onClose, onSubmit }: Props) {
  const [target, setTarget] = useState<ReportTarget>('worker');
  const [targetName, setTargetName] = useState(initialTargetName);
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!targetName.trim() || details.trim().length < 10) {
      setError('Add who the report concerns and at least 10 characters of detail.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({ target, targetName: targetName.trim(), reason, details: details.trim() });
      onClose();
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report an issue or complaint"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-2xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-red-600 dark:text-red-400">
              <Flag className="h-4 w-4" /> Report / Complaint
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">Help us review an issue</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close report form" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-5 px-5 py-6 sm:px-6">
          <Field group label="What are you reporting?">
            <div className="grid grid-cols-2 gap-2">
              {TARGET_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTarget(option.value)}
                  aria-pressed={target === option.value}
                  className={cx(
                    'rounded-lg px-3 py-2.5 text-sm font-semibold ring-1 transition',
                    target === option.value
                      ? 'bg-teal-700 text-white ring-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:ring-teal-500'
                      : 'bg-white text-slate-700 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Name or post involved" required>
            <input value={targetName} onChange={(event) => setTargetName(event.target.value)} placeholder="Name, business, or advert title" className={inputClass} />
          </Field>
          <Field label="Reason">
            <select value={reason} onChange={(event) => setReason(event.target.value)} className={inputClass}>
              {REPORT_REASONS.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </Field>
          <Field label="What happened?" required>
            <textarea
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              rows={5}
              placeholder="Share enough detail for the team to understand and review the issue."
              className={inputClass}
            />
          </Field>
          <FormError message={error} />
          <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
            <Send className="h-4 w-4" /> {submitting ? 'Sending…' : 'Submit Report'}
          </button>
        </form>
      </div>
    </div>
  );
}
