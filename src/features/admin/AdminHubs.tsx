import { useMemo, useState, type ReactNode } from 'react';
import { BriefcaseBusiness, Eye, Flag, MessageSquare, Trash2, Users, type LucideIcon } from 'lucide-react';
import { Pill } from '@/components/ui/Pill';
import { compactSelectClass, primaryButtonClass } from '@/components/ui/styles';
import { REPORT_TARGET_LABELS } from '@/constants';
import { cx, plural } from '@/lib/utils';
import type { ComplaintReport, JobAdvert, JobApplication, ReportStatus, ReportTarget, Review, ServiceRequest, Worker } from '@/types';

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
                <button type="button" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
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
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Available Local Pros</h3>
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
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Job Applicants</h3>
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
            <Pill key={option} size="sm" tone="teal" active={filter === option} onClick={() => setFilter(option)}>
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
            <div key={report.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {REPORT_TARGET_LABELS[report.target]}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{report.reason}</span>
                  </div>
                  <p className="mt-2 font-bold text-slate-900 dark:text-white">{report.targetName}</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{report.details}</p>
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

export function ReviewsHub({ reviews, onRemoveReview }: { reviews: Review[]; onRemoveReview: (id: string) => void }) {
  return (
    <HubSection title="Reviews and feedback" description="Feedback left for local workers and customers, ready for moderation.">
      {reviews.length === 0 ? (
        <EmptyHub icon={MessageSquare} text="No reviews or feedback yet." />
      ) : (
        <div className="space-y-3">
          {reviews.map((review) => (
            <div key={review.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">
                  {review.subjectName} · {review.rating}/5
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{review.comment}</p>
              </div>
              <button
                type="button"
                onClick={() => onRemoveReview(review.id)}
                aria-label={`Remove review of ${review.subjectName}`}
                className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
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
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
      <div className="mt-5">{children}</div>
    </div>
  );
}

function HubRow({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-bold text-slate-900 dark:text-white">{title}</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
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
    <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
      <Icon className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
      <p className="mt-3">{text}</p>
    </div>
  );
}
