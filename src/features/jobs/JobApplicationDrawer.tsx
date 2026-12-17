import { useState, type FormEvent, type ReactNode } from 'react';
import { CheckCircle2, Send, X } from 'lucide-react';
import { Field, FormError } from '@/components/ui/Field';
import { fileInputClass, inputClass, primaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import type { JobAdvert, NewJobApplication } from '@/types';

interface Props {
  advert: JobAdvert;
  /** Pre-filled from the applicant's account. */
  defaultName: string;
  defaultContact: string;
  onClose: () => void;
  onSubmit: (application: NewJobApplication) => Promise<void>;
}

/** Side drawer for applying to an advert. Uploaded files are not stored; only their filenames are kept. */
export default function JobApplicationDrawer({ advert, defaultName, defaultContact, onClose, onSubmit }: Props) {
  const [fullName, setFullName] = useState(defaultName);
  const [contact, setContact] = useState(defaultContact);
  const [cvFileName, setCvFileName] = useState('');
  const [cvSummary, setCvSummary] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [coverFileName, setCoverFileName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const validationError = (): string => {
    if (!fullName.trim() || !contact.trim()) return 'Add your full name and an email address or phone number.';
    if (advert.requireCv && !cvFileName && !cvSummary.trim()) return 'This advert requires a CV file or a pasted CV summary.';
    if (advert.requireCoverLetter && !coverLetter.trim() && !coverFileName) return 'This advert requires a cover letter. Add text or upload a file.';
    return '';
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = validationError();
    setError(message);
    if (message) return;

    setSubmitting(true);
    try {
      await onSubmit({
        advertId: advert.id,
        advertTitle: advert.title,
        applicantName: fullName.trim(),
        contact: contact.trim(),
        cvFileName: cvFileName || undefined,
        cvSummary: cvSummary.trim() || undefined,
        coverLetter: coverLetter.trim() || undefined,
        coverFileName: coverFileName || undefined,
      });
      setSubmitted(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Apply for ${advert.title}`}>
      <aside className="ml-auto flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">Apply now</p>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{advert.title}</h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {advert.employer} · {advert.location}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application form"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 px-5 py-6 sm:px-7">
          {submitted ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Application submitted</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Your application has been recorded for this advert. The employer can now review your details.
              </p>
              <button type="button" onClick={onClose} className={cx(primaryButtonClass, 'mt-5 px-4 py-2.5 text-sm')}>
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{advert.description}</p>
              <Field label="Full Name" required>
                <input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" className={inputClass} />
              </Field>
              <Field label="Email / Phone" required>
                <input value={contact} onChange={(event) => setContact(event.target.value)} placeholder="How the employer can reach you" className={inputClass} />
              </Field>

              {advert.requireCv && (
                <RequirementBox title="CV required" hint="Upload a PDF, DOC, or DOCX, or paste a short summary.">
                  <FilePicker label="CV file" fileName={cvFileName} onChange={setCvFileName} />
                  <textarea
                    aria-label="CV summary"
                    value={cvSummary}
                    onChange={(event) => setCvSummary(event.target.value)}
                    rows={4}
                    placeholder="Optional CV summary"
                    className={inputClass}
                  />
                </RequirementBox>
              )}

              {advert.requireCoverLetter && (
                <RequirementBox title="Cover letter required" hint="Write a short cover letter or upload one.">
                  <textarea
                    aria-label="Cover letter"
                    value={coverLetter}
                    onChange={(event) => setCoverLetter(event.target.value)}
                    rows={6}
                    placeholder="Tell the employer why this role interests you…"
                    className={inputClass}
                  />
                  <FilePicker label="Cover letter file" fileName={coverFileName} onChange={setCoverFileName} />
                </RequirementBox>
              )}

              <FormError message={error} />
              <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
                <Send className="h-4 w-4" /> {submitting ? 'Sending…' : 'Submit Application'}
              </button>
            </form>
          )}
        </div>
      </aside>
    </div>
  );
}

function RequirementBox({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
      <div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{hint}</p>
      </div>
      {children}
    </div>
  );
}

function FilePicker({ label, fileName, onChange }: { label: string; fileName: string; onChange: (fileName: string) => void }) {
  return (
    <>
      <input
        type="file"
        aria-label={label}
        accept=".pdf,.doc,.docx"
        onChange={(event) => onChange(event.target.files?.[0]?.name ?? '')}
        className={fileInputClass}
      />
      {fileName && <p className="text-xs font-medium text-teal-700 dark:text-teal-400">Selected: {fileName}</p>}
    </>
  );
}
