import { useMemo, useState, type ReactNode } from 'react';
import { BriefcaseBusiness, Check, Eye, EyeOff, Flag, MessageSquare, Trash2, Users, type LucideIcon } from 'lucide-react';
import { Pill } from '@/components/ui/Pill';
import { compactSelectClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { REPORT_TARGET_LABELS, ROLE_LABELS } from '@/constants';
import { cx, plural } from '@/lib/utils';
import type { ComplaintReport, JobAdvert, JobApplication, ReportStatus, ReportTarget, ServiceRequest, SiteReview, Worker } from '@/types';

const REPORT_STATUSES: ReportStatus[] = ['Open', 'Investigating', 'Resolved'];
const WORKER_STATUSES = ['Available', 'Review', 'Inactive'];
const APPLICANT_STATUSES = ['New', 'Review', 'Contacted', 'Closed'];

// Customers

export function CustomerHub({ requests, adverts, onReport }: { requests: ServiceRequest[]; adverts: JobAdvert[]; onReport: (name: string) => void }) {
  const customers = useMemo(() => {
    const byName = new Map<string, { name: string; quickJobs: number; adverts: number }>();
    const entry = (name: string) => byName.get(name) ?? { name, quickJobs: 0, adverts: 0 };
    requests.forEach((request) => {
      const current = entry(request.name);
      byName.set(request.name, { ...current, quickJobs: current.quickJobs + 1 });
    });
    adverts.forEach((advert) => {
      const current = entry(advert.employer);
      byName.set(advert.employer, { ...current, adverts: current.adverts + 1 });
    });
    return [...byName.values()];
  }, [requests, adverts]);

  return (
    <HubSection title="Customers and posters" description="People and businesses who have submitted content to JobDrop.">
      {customers.length === 0 ? (
        <EmptyHub icon={Users} text="No customers or posters yet." />
      ) : (
        <div className="space-y-3">
          {customers.map((customer) => (
            <HubRow key={customer.name} title={customer.name} subtitle={`${plural(customer.quickJobs, 'quick job')} · ${plural(customer.adverts, 'advert')}`}>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onReport(customer.name)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 dark:border-red-500/30 dark:text-red-400"
                >
                  <Flag className="h-3.5 w-3.5" /> Flag account
                </button>
                {/* Placeholder: no per-customer post view exists yet. */}
                <button type="button" className="inline-flex items-center gap-1.5 rounded-lg bg-ink-100 px-3 py-1.5 text-xs font-semibold text-ink-700 dark:bg-ink-800 dark:text-ink-300">
                  <Eye className="h-3.5 w-3.5" /> View posts
                </button>
              </div>
            </HubRow>
          ))}
        </div>
      )}
    </HubSection>
  );
}

// Workers and applicants

export function WorkerHub({ workers, applications }: { workers: Worker[]; applications: JobApplication[] }) {
  // Review statuses are kept only while this tab is open; they are not saved.
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const setStatus = (id: string, status: string) => setStatuses((current) => ({ ...current, [id]: status }));

  return (
    <HubSection title="Workers and applicants" description="Local pros and people who have applied to JobAlert adverts.">
      <div className="space-y-5">
        <div>
          <h3 className="mb-3 text-sm font-bold text-ink-900 dark:text-white">Available Local Pros</h3>
          {workers.length === 0 ? (
            <EmptyHub icon={BriefcaseBusiness} text="No workers listed yet." />
          ) : (
            <div className="space-y-2">
              {workers.map((worker) => (
                <HubRow key={worker.id} title={worker.name} subtitle={`${worker.trade} · ${worker.area} · Available ${worker.days.join(', ')}`}>
                  <StatusSelect label={`Status for ${worker.name}`} value={statuses[worker.id] ?? WORKER_STATUSES[0]} options={WORKER_STATUSES} onChange={(value) => setStatus(worker.id, value)} />
                </HubRow>
              ))}
            </div>
          )}
        </div>
        <div>
          <h3 className="mb-3 text-sm font-bold text-ink-900 dark:text-white">Job Applicants</h3>
          {applications.length === 0 ? (
            <EmptyHub icon={Users} text="No job applications yet." />
          ) : (
            <div className="space-y-2">
              {applications.map((application) => (
                <HubRow key={application.id} title={application.applicantName} subtitle={`Applicant for ${application.advertTitle} · ${application.contact}`}>
                  <StatusSelect
                    label={`Status for ${application.applicantName}`}
                    value={statuses[application.id] ?? APPLICANT_STATUSES[0]}
                    options={APPLICANT_STATUSES}
                    onChange={(value) => setStatus(application.id, value)}
                  />
                </HubRow>
              ))}
            </div>
          )}
        </div>
      </div>
    </HubSection>
  );
}

// Complaints

export function ComplaintsHub({
  reports,
  onUpdateReport,
  onReport,
}: {
  reports: ComplaintReport[];
  onUpdateReport: (id: string, status: ReportStatus) => void;
  onReport: () => void;
}) {
  const [filter, setFilter] = useState<ReportTarget | 'all'>('all');
  const filtered = reports.filter((report) => filter === 'all' || report.target === filter);

  return (
    <HubSection title="Complaints and reports" description="Separate reports by whether a worker or customer is the subject.">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter reports">
          {(['all', 'worker', 'customer'] as const).map((option) => (
            <Pill key={option} size="sm" tone="accent" active={filter === option} onClick={() => setFilter(option)}>
              {option === 'all' ? 'All reports' : REPORT_TARGET_LABELS[option]}
            </Pill>
          ))}
        </div>
        <button type="button" onClick={onReport} className={cx(primaryButtonClass, 'px-3 py-2 text-xs')}>
          <Flag className="h-3.5 w-3.5" /> Submit a Test Report
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4">
          <EmptyHub icon={Flag} text="No complaints or reports in this view." />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {filtered.map((report) => (
            <div key={report.id} className="rounded-xl border border-ink-200 p-4 dark:border-ink-700">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-ink-100 px-2.5 py-1 text-xs font-semibold text-ink-700 dark:bg-ink-800 dark:text-ink-300">
                      {REPORT_TARGET_LABELS[report.target]}
                    </span>
                    <span className="text-xs text-ink-500 dark:text-ink-400">{report.reason}</span>
                  </div>
                  <p className="mt-2 font-bold text-ink-900 dark:text-white">{report.targetName}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{report.details}</p>
                </div>
                <StatusSelect
                  label={`Status of report about ${report.targetName}`}
                  value={report.status}
                  options={REPORT_STATUSES}
                  onChange={(value) => onUpdateReport(report.id, value as ReportStatus)}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </HubSection>
  );
}

// Reviews

type ReviewFilter = 'waiting' | 'live' | 'all';

const REVIEW_FILTERS: { id: ReviewFilter; label: string }[] = [
  { id: 'waiting', label: 'Waiting for approval' },
  { id: 'live', label: 'Live on front page' },
  { id: 'all', label: 'All reviews' },
];

export function ReviewsHub({
  reviews,
  onSetApproved,
  onRemoveReview,
}: {
  reviews: SiteReview[];
  onSetApproved: (id: string, approved: boolean) => void;
  onRemoveReview: (id: string) => void;
}) {
  const [filter, setFilter] = useState<ReviewFilter>('waiting');
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const shown = reviews.filter((review) => filter === 'all' || review.approved === (filter === 'live'));

  return (
    <HubSection title="Reviews of JobDrop" description="Members' reviews appear on the front page only after you approve them. Hide a review to take it down again.">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter reviews">
        {REVIEW_FILTERS.map((option) => (
          <Pill key={option.id} size="sm" tone="accent" active={filter === option.id} onClick={() => setFilter(option.id)}>
            {option.label}
            <span className="opacity-70">{option.id === 'all' ? reviews.length : reviews.filter((review) => review.approved === (option.id === 'live')).length}</span>
          </Pill>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="mt-4">
          <EmptyHub icon={MessageSquare} text={filter === 'waiting' ? 'No reviews are waiting for approval.' : 'No reviews in this view.'} />
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {shown.map((review) => (
            <div key={review.id} className="rounded-xl border border-ink-200 p-4 dark:border-ink-700">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cx(
                        'rounded-full px-2.5 py-1 text-xs font-semibold',
                        review.approved
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
                      )}
                    >
                      {review.approved ? 'Live' : 'Waiting'}
                    </span>
                    <span className="text-sm font-bold text-ink-900 dark:text-white">{'★'.repeat(review.rating)}</span>
                    <span className="sr-only">{review.rating} out of 5</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-700 dark:text-ink-200">{review.comment}</p>
                  <p className="mt-2 text-xs text-ink-500 dark:text-ink-400">
                    {review.authorName} · {ROLE_LABELS[review.authorRole]} · {new Date(review.createdAt).toLocaleDateString('en-GB')}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {review.approved ? (
                    <button type="button" onClick={() => onSetApproved(review.id, false)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
                      <EyeOff className="h-3.5 w-3.5" /> Hide
                    </button>
                  ) : (
                    <button type="button" onClick={() => onSetApproved(review.id, true)} className={cx(primaryButtonClass, 'px-3 py-1.5 text-xs')}>
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                  )}
                  {confirmRemoveId === review.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveReview(review.id);
                          setConfirmRemoveId(null);
                        }}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                      >
                        Confirm remove
                      </button>
                      <button type="button" onClick={() => setConfirmRemoveId(null)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(review.id)}
                      aria-label={`Remove review by ${review.authorName}`}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50 dark:text-red-400 dark:ring-red-500/30 dark:hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </HubSection>
  );
}

// Shared pieces

function HubSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-lg font-bold text-ink-900 dark:text-white">{title}</h2>
      <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">{description}</p>
      <div className="mt-5">{children}</div>
    </div>
  );
}

function HubRow({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-ink-200 p-4 dark:border-ink-700 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-bold text-ink-900 dark:text-white">{title}</p>
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function StatusSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={compactSelectClass}>
      {options.map((option) => (
        <option key={option}>{option}</option>
      ))}
    </select>
  );
}

function EmptyHub({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-ink-300 px-5 py-10 text-center text-sm text-ink-500 dark:border-ink-700 dark:text-ink-400">
      <Icon className="mx-auto h-8 w-8 text-ink-300 dark:text-ink-600" />
      <p className="mt-3">{text}</p>
    </div>
  );
}
