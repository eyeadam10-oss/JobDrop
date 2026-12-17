import { useMemo, useState, type FormEvent } from 'react';
import {
  BriefcaseBusiness,
  CheckCircle2,
  FileText,
  Flag,
  MapPin,
  Plus,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { JOB_TYPES, type JobAdvert, type JobApplication, type JobType, type JobView } from '../types';

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-400/20 [color-scheme:light] dark:[color-scheme:dark]';

const REMOVAL_REASONS = ['Spam / Off-topic', 'Incomplete details', 'Against policy', 'Duplicate'];

interface NewAdvert {
  title: string;
  employer: string;
  location: string;
  jobType: JobType;
  pay: string;
  description: string;
  requireCv: boolean;
  requireCoverLetter: boolean;
}

interface Props {
  adverts: JobAdvert[];
  onAddAdvert: (advert: Omit<JobAdvert, 'id' | 'applicationCount' | 'createdAt'>) => void;
  onRemoveAdvert: (id: string, reason: string) => void;
  onApply: (application: Omit<JobApplication, 'id' | 'createdAt'>) => void;
  onReport: (targetName: string) => void;
  view: JobView;
  onViewChange: (view: JobView) => void;
}

export default function JobAdverts({ adverts, onAddAdvert, onRemoveAdvert, onApply, onReport, view, onViewChange }: Props) {
  const [selectedJob, setSelectedJob] = useState<JobAdvert | null>(null);
  const [search, setSearch] = useState('');

  const filteredAdverts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...adverts]
      .filter((advert) =>
        !query ||
        advert.title.toLowerCase().includes(query) ||
        advert.employer.toLowerCase().includes(query) ||
        advert.location.toLowerCase().includes(query) ||
        advert.description.toLowerCase().includes(query),
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [adverts, search]);

  const handleAddAdvert = (advert: Omit<JobAdvert, 'id' | 'applicationCount' | 'createdAt'>) => {
    onAddAdvert(advert);
    onViewChange('dashboard');
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-teal-700 dark:text-teal-400">
            <BriefcaseBusiness className="h-5 w-5" />
            <span className="text-sm font-semibold">Employment &amp; Hiring</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {view === 'dashboard' ? 'JobAlert Dashboard' : 'Advertise a Job'}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {view === 'dashboard' ? 'Browse live roles from local businesses and employers.' : 'Share an employment opportunity with local applicants.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onViewChange(view === 'dashboard' ? 'advertise' : 'dashboard')}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          {view === 'dashboard' ? <Plus className="h-4 w-4" /> : <X className="h-4 w-4" />}
          {view === 'dashboard' ? 'Advertise a Job' : 'Back to Dashboard'}
        </button>
      </section>

      {view === 'advertise' ? (
        <JobAdvertForm onSubmit={handleAddAdvert} />
      ) : (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Live Job Adverts</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{adverts.length} {adverts.length === 1 ? 'advert' : 'adverts'} currently live</p>
            </div>
            {adverts.length > 0 && (
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search jobs, business, or area…"
                className={`${INPUT_CLASS} sm:max-w-xs`}
              />
            )}
          </div>

          {filteredAdverts.length === 0 ? (
            search ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                No job adverts match that search yet.
              </p>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
                <BriefcaseBusiness className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
                <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">No job adverts posted yet</h3>
                <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                  Be the first to share an opportunity with local applicants.
                </p>
                <button
                  type="button"
                  onClick={() => onViewChange('advertise')}
                  className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                >
                  <Plus className="h-4 w-4" /> Post the first advert
                </button>
              </div>
            )
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {filteredAdverts.map((advert) => (
                <JobAdvertCard
                  key={advert.id}
                  advert={advert}
                  onApply={() => setSelectedJob(advert)}
                  onRemove={(reason) => onRemoveAdvert(advert.id, reason)}
                  onReport={() => onReport(advert.employer)}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {selectedJob && (
        <JobApplicationDrawer
          advert={selectedJob}
          onClose={() => setSelectedJob(null)}
          onSubmit={(application) => {
            onApply(application);
          }}
        />
      )}
    </div>
  );
}

function JobAdvertForm({ onSubmit }: { onSubmit: (advert: Omit<JobAdvert, 'id' | 'applicationCount' | 'createdAt'>) => void }) {
  const [form, setForm] = useState<NewAdvert>({
    title: '',
    employer: '',
    location: '',
    jobType: JOB_TYPES[0],
    pay: '',
    description: '',
    requireCv: false,
    requireCoverLetter: false,
  });
  const [error, setError] = useState('');

  const update = <K extends keyof NewAdvert>(field: K, value: NewAdvert[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.title.trim() || !form.employer.trim() || !form.location.trim() || form.description.trim().length < 20) {
      setError('Add a job title, employer, location, and a description of at least 20 characters.');
      return;
    }
    onSubmit({
      title: form.title.trim(),
      employer: form.employer.trim(),
      location: form.location.trim(),
      jobType: form.jobType,
      pay: form.pay.trim() || undefined,
      description: form.description.trim(),
      requireCv: form.requireCv,
      requireCoverLetter: form.requireCoverLetter,
    });
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
      <div className="mb-5">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Post a Job Advert</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Give applicants the details they need to decide if the role is right for them.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Job Title" required>
          <input value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="e.g. Weekend Shop Assistant" className={INPUT_CLASS} />
        </Field>
        <Field label="Business / Employer Name" required>
          <input value={form.employer} onChange={(event) => update('employer', event.target.value)} placeholder="e.g. Greenway Market" className={INPUT_CLASS} />
        </Field>
        <Field label="Location / Area" required>
          <input value={form.location} onChange={(event) => update('location', event.target.value)} placeholder="e.g. Manchester, M20" className={INPUT_CLASS} />
        </Field>
        <Field label="Job Type" required>
          <select value={form.jobType} onChange={(event) => update('jobType', event.target.value as JobType)} className={INPUT_CLASS}>
            {JOB_TYPES.map((type) => <option key={type}>{type}</option>)}
          </select>
        </Field>
        <Field label="Pay / Salary Range" hint="Optional">
          <input value={form.pay} onChange={(event) => update('pay', event.target.value)} placeholder="e.g. £12.50 per hour or £28k–£32k" className={INPUT_CLASS} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Job Description" required>
            <textarea value={form.description} onChange={(event) => update('description', event.target.value)} rows={5} placeholder="Describe the responsibilities, hours, experience, and what makes the role a good opportunity." className={INPUT_CLASS} />
          </Field>
        </div>
      </div>
      <fieldset className="mt-5">
        <legend className="text-sm font-semibold text-slate-800 dark:text-slate-200">What should applicants include?</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <CheckOption checked={form.requireCv} onChange={(checked) => update('requireCv', checked)} label="Require CV" description="Applicants must upload or summarise their CV." />
          <CheckOption checked={form.requireCoverLetter} onChange={(checked) => update('requireCoverLetter', checked)} label="Require Cover Letter" description="Applicants must include a short introduction." />
        </div>
      </fieldset>
      {error && <p className="mt-4 text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
      <button type="submit" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400">
        <Send className="h-4 w-4" /> Publish Job Advert
      </button>
    </form>
  );
}

function Field({ label, required, hint, children }: { label: string; required?: boolean; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">
        {label} {required && <span className="text-red-500">*</span>} {hint && <span className="font-normal text-slate-400">({hint})</span>}
      </span>
      {children}
    </label>
  );
}

function CheckOption({ checked, onChange, label, description }: { checked: boolean; onChange: (checked: boolean) => void; label: string; description: string }) {
  return (
    <label className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${checked ? 'border-teal-500 bg-teal-50 dark:border-teal-400 dark:bg-teal-500/10' : 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800'}`}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 h-4 w-4 accent-teal-600" />
      <span>
        <span className="block text-sm font-semibold text-slate-900 dark:text-white">{label}</span>
        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{description}</span>
      </span>
    </label>
  );
}

function JobAdvertCard({ advert, onApply, onRemove, onReport }: { advert: JobAdvert; onApply: () => void; onRemove: (reason: string) => void; onReport: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState(REMOVAL_REASONS[0]);

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">{advert.title}</h3>
          <p className="mt-1 text-sm font-medium text-teal-700 dark:text-teal-400">{advert.employer}</p>
        </div>
        <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">{advert.jobType}</span>
      </div>
      <div className="mt-4 flex flex-wrap gap-3 text-sm text-slate-600 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-teal-700 dark:text-teal-400" />{advert.location}</span>
        {advert.pay && <span className="inline-flex items-center gap-1.5"><span className="font-bold text-emerald-600 dark:text-emerald-400">£</span>{advert.pay}</span>}
      </div>
      <p className="mt-4 line-clamp-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{advert.description}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${advert.requireCv ? 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30' : 'bg-slate-50 text-slate-500 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700'}`}>
          <FileText className="h-3.5 w-3.5" /> {advert.requireCv ? 'CV required' : 'CV not required'}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${advert.requireCoverLetter ? 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30' : 'bg-slate-50 text-slate-500 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700'}`}>
          <FileText className="h-3.5 w-3.5" /> {advert.requireCoverLetter ? 'Cover letter required' : 'Cover letter not required'}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
        <p className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"><Users className="h-3.5 w-3.5" /> {advert.applicationCount} {advert.applicationCount === 1 ? 'application' : 'applications'}</p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onReport} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10">
            <Flag className="h-3.5 w-3.5" /> Report
          </button>
          <button type="button" onClick={() => setConfirming(!confirming)} className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${confirming ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50 dark:bg-slate-800 dark:text-red-400 dark:ring-red-500/30 dark:hover:bg-red-500/10'}`}>
            {confirming ? <X className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />} {confirming ? 'Cancel' : 'Remove'}
          </button>
          <button type="button" onClick={onApply} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400">
            Apply Now
          </button>
        </div>
      </div>
      {confirming && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
          <p className="text-sm font-semibold text-red-700 dark:text-red-300">Remove this job advert?</p>
          <p className="mt-1 text-xs text-red-600/90 dark:text-red-300/80">Pick a reason (optional) and confirm. This cannot be undone.</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {REMOVAL_REASONS.map((option) => (
              <button key={option} type="button" onClick={() => setReason(option)} className={`rounded-full px-3 py-1 text-xs font-medium ring-1 transition ${reason === option ? 'bg-red-600 text-white ring-red-600' : 'bg-white text-red-700 ring-red-200 hover:bg-red-100 dark:bg-slate-900 dark:text-red-300 dark:ring-red-500/40 dark:hover:bg-red-500/15'}`}>{option}</button>
            ))}
          </div>
          <button type="button" onClick={() => onRemove(reason)} className="mt-3 rounded-lg bg-red-600 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-red-700">Confirm Remove</button>
        </div>
      )}
    </li>
  );
}

function JobApplicationDrawer({ advert, onClose, onSubmit }: { advert: JobAdvert; onClose: () => void; onSubmit: (application: Omit<JobApplication, 'id' | 'createdAt'>) => void }) {
  const [fullName, setFullName] = useState('');
  const [contact, setContact] = useState('');
  const [cvFileName, setCvFileName] = useState('');
  const [cvSummary, setCvSummary] = useState('');
  const [coverLetter, setCoverLetter] = useState('');
  const [coverFileName, setCoverFileName] = useState('');
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!fullName.trim() || !contact.trim()) {
      setError('Add your full name and an email address or phone number.');
      return;
    }
    if (advert.requireCv && !cvFileName && !cvSummary.trim()) {
      setError('This advert requires a CV file or a pasted CV summary.');
      return;
    }
    if (advert.requireCoverLetter && !coverLetter.trim() && !coverFileName) {
      setError('This advert requires a cover letter. Add text or upload a file.');
      return;
    }
    onSubmit({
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
    setError('');
  };

  return (
    <div className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Apply for ${advert.title}`}>
      <aside className="ml-auto flex h-full w-full max-w-xl flex-col overflow-y-auto bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">Apply now</p>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{advert.title}</h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{advert.employer} · {advert.location}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close application form" className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 px-5 py-6 sm:px-7">
          {submitted ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
              <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">Application submitted</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">Your application has been recorded for this advert. The employer can now review your details.</p>
              <button type="button" onClick={onClose} className="mt-5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400">Close</button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-5">
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{advert.description}</p>
              <Field label="Full Name" required><input value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your name" className={INPUT_CLASS} /></Field>
              <Field label="Email / Phone" required><input value={contact} onChange={(event) => setContact(event.target.value)} placeholder="How the employer can reach you" className={INPUT_CLASS} /></Field>
              {advert.requireCv && (
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
                  <div><p className="text-sm font-semibold text-slate-900 dark:text-white">CV required</p><p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Upload a PDF, DOC, or DOCX, or paste a short summary.</p></div>
                  <input type="file" accept=".pdf,.doc,.docx" onChange={(event) => setCvFileName(event.target.files?.[0]?.name ?? '')} className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white dark:text-slate-300 dark:file:bg-teal-500 dark:file:text-slate-950" />
                  {cvFileName && <p className="text-xs font-medium text-teal-700 dark:text-teal-400">Selected: {cvFileName}</p>}
                  <textarea value={cvSummary} onChange={(event) => setCvSummary(event.target.value)} rows={4} placeholder="Optional CV summary" className={INPUT_CLASS} />
                </div>
              )}
              {advert.requireCoverLetter && (
                <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
                  <div><p className="text-sm font-semibold text-slate-900 dark:text-white">Cover letter required</p><p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Write a short cover letter or upload one.</p></div>
                  <textarea value={coverLetter} onChange={(event) => setCoverLetter(event.target.value)} rows={6} placeholder="Tell the employer why this role interests you…" className={INPUT_CLASS} />
                  <input type="file" accept=".pdf,.doc,.docx" onChange={(event) => setCoverFileName(event.target.files?.[0]?.name ?? '')} className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white dark:text-slate-300 dark:file:bg-teal-500 dark:file:text-slate-950" />
                  {coverFileName && <p className="text-xs font-medium text-teal-700 dark:text-teal-400">Selected: {coverFileName}</p>}
                </div>
              )}
              {error && <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
              <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"><Send className="h-4 w-4" /> Submit Application</button>
            </form>
          )}
        </div>
      </aside>
    </div>
  );
}
