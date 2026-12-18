import { useState, type FormEvent, type ReactNode } from 'react';
import { CheckCircle2, Send, X } from 'lucide-react';
import { Field, FormError } from '@/components/ui/Field';
import { AgreeCheckbox, RulesBox } from '@/components/ui/Rules';
import { fileInputClass, inputClass, primaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import { checkApplicationFile, MAX_APPLICATION_FILE_MB } from '@/lib/applicationFiles';
import type { ApplicationFiles, JobAdvert, NewJobApplication } from '@/types';
import { APPLY_RULES, APPLY_RULES_TITLE } from './jobAdvertRules';

interface Props {
  advert: JobAdvert;
  /** Pre-filled from the applicant's account. */
  defaultName: string;
  defaultContact: string;
  onClose: () => void;
  onSubmit: (application: NewJobApplication, files: ApplicationFiles) => Promise<void>;
}

/** Side drawer for applying to an advert. CV and cover letter files are uploaded privately when the application is sent. */
export default function JobApplicationDrawer({ advert, defaultName, defaultContact, onClose, onSubmit }: Props) {
  const [fullName, setFullName] = useState(defaultName);
  const [contact, setContact] = useState(defaultContact);
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [cvSummary, setCvSummary] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState('');

  const validationError = (): string => {
    if (!fullName.trim() || !contact.trim()) return 'Add your full name and an email address or phone number.';
    if (advert.requireCv && !cvFile && !cvSummary.trim()) return 'This advert requires a CV file or a pasted CV summary.';
    if (advert.requireCoverLetter && !coverLetter.trim() && !coverFile) return 'This advert requires a cover letter. Add text or upload a file.';
    return '';
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = validationError();
    setError(message);
    setAgreeError(agreed ? '' : 'Please tick the box to agree to the rules before you apply.');
    if (message || !agreed) return;

    setSubmitting(true);
    try {
      await onSubmit({
        advertId: advert.id,
        advertTitle: advert.title,
        applicantName: fullName.trim(),
        contact: contact.trim(),
        cvFileName: cvFile?.name,
        cvSummary: cvSummary.trim() || undefined,
        coverLetter: coverLetter.trim() || undefined,
        coverFileName: coverFile?.name,
      }, { cv: cvFile ?? undefined, cover: coverFile ?? undefined });
      setSubmitted(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 bg-ink-950/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Apply for ${advert.title}`}>
      <aside className="ml-auto flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl dark:bg-ink-900">
        <div className="flex items-start justify-between border-b border-ink-200 px-5 py-4 dark:border-ink-800 sm:px-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-accent-700 dark:text-accent-400">Apply now</p>
            <h2 className="mt-1 text-lg font-bold text-ink-900 dark:text-white">{advert.title}</h2>
            <p className="mt-0.5 text-sm text-ink-500 dark:text-ink-400">
              {advert.employer} · {advert.location}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close application form"
            className="rounded-lg p-2 text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 px-5 py-6 sm:px-7">
          {submitted ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              <h3 className="mt-3 text-lg font-bold text-ink-900 dark:text-white">Application submitted</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-600 dark:text-ink-300">
                Your application has been recorded for this advert. The employer can now review your details.
              </p>
              <button type="button" onClick={onClose} className={cx(primaryButtonClass, 'mt-5 px-4 py-2.5 text-sm')}>
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <p className="text-sm leading-relaxed text-ink-600 dark:text-ink-300">{advert.description}</p>
              <Field label="Full Name" required>
                <input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" className={inputClass} />
              </Field>
              <Field label="Email / Phone" required>
                <input value={contact} onChange={(event) => setContact(event.target.value)} placeholder="How the employer can reach you" className={inputClass} />
              </Field>

              {advert.requireCv && (
                <RequirementBox title="CV required" hint="Upload a PDF, DOC, or DOCX, or paste a short summary.">
                  <FilePicker label="CV file" file={cvFile} onChange={setCvFile} />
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
                  <FilePicker label="Cover letter file" file={coverFile} onChange={setCoverFile} />
                </RequirementBox>
              )}

              <RulesBox title={APPLY_RULES_TITLE} rules={APPLY_RULES} />
              <AgreeCheckbox checked={agreed} onChange={setAgreed} error={agreeError}>
                I have read and agree to the {APPLY_RULES_TITLE.toLowerCase()}.
              </AgreeCheckbox>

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
        <p className="text-sm font-semibold text-ink-900 dark:text-white">{title}</p>
        <p className="mt-1 text-xs text-ink-600 dark:text-ink-400">{hint}</p>
      </div>
      {children}
    </div>
  );
}

/** A PDF or Word file of up to 5 MB. A file that can't be used is refused straight away, with the reason. */
function FilePicker({ label, file, onChange }: { label: string; file: File | null; onChange: (file: File | null) => void }) {
  const [problem, setProblem] = useState('');

  const choose = (input: HTMLInputElement) => {
    const chosen = input.files?.[0] ?? null;
    const reason = chosen ? checkApplicationFile(chosen) : '';
    setProblem(reason);
    if (reason) input.value = '';
    onChange(reason ? null : chosen);
  };

  return (
    <>
      <input type="file" aria-label={label} accept=".pdf,.doc,.docx" onChange={(event) => choose(event.target)} className={fileInputClass} />
      {problem ? (
        <p className="text-xs font-medium text-red-600 dark:text-red-400">{problem}</p>
      ) : file ? (
        <p className="text-xs font-medium text-accent-700 dark:text-accent-400">Selected: {file.name}</p>
      ) : (
        <p className="text-xs text-ink-500 dark:text-ink-400">
          PDF or Word, up to {MAX_APPLICATION_FILE_MB} MB. Only this employer and the JobDrop team can open it.
        </p>
      )}
    </>
  );
}
