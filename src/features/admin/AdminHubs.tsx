import { useMemo, useState, type ReactNode } from 'react';
import { BriefcaseBusiness, Check, Eye, EyeOff, FileText, Flag, MessageSquare, Search, Trash2, Users, type LucideIcon } from 'lucide-react';
import { RemoveConfirmPanel, RemoveToggleButton } from '@/components/ui/Moderation';
import { Pill } from '@/components/ui/Pill';
import { compactSelectClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { REPORT_TARGET_LABELS, ROLE_LABELS, STATUS_META } from '@/constants';
import { useProfileLinks } from '@/features/profiles/profileContext';
import { ProfileName } from '@/features/profiles/ProfileName';
import { formatLongDate, listingState, type ListingState } from '@/lib/listing';
import { cx, formatPrice, plural } from '@/lib/utils';
import type { ComplaintReport, JobAdvert, JobApplication, ReportStatus, ReportTarget, ServiceRequest, SiteReview, Worker } from '@/types';

const REPORT_STATUSES: ReportStatus[] = ['Open', 'Investigating', 'Resolved'];

// Customers and posters

interface Poster {
  id: string;
  /** The name on their posts, for when their profile can't be looked up. */
  name: string;
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  /** When they last posted. */
  latest: string;
}

export function CustomerHub({
  requests,
  adverts,
  onReport,
  onRemoveRequest,
  onRemoveAdvert,
}: {
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  onReport: (name: string) => void;
  onRemoveRequest: (id: string) => void;
  onRemoveAdvert: (id: string) => void;
}) {
  const { profileOf } = useProfileLinks();
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  // One row per account (not per name), newest poster first.
  const posters = useMemo(() => {
    const byAccount = new Map<string, Poster>();
    const entry = (id: string, name: string) => {
      const current = byAccount.get(id) ?? { id, name, requests: [], adverts: [], latest: '' };
      byAccount.set(id, current);
      return current;
    };
    requests.forEach((request) => {
      const poster = entry(request.posterId, request.name);
      poster.requests.push(request);
      if (request.createdAt > poster.latest) poster.latest = request.createdAt;
    });
    adverts.forEach((advert) => {
      const poster = entry(advert.posterId, advert.employer);
      poster.adverts.push(advert);
      if (advert.createdAt > poster.latest) poster.latest = advert.createdAt;
    });
    return [...byAccount.values()].sort((a, b) => b.latest.localeCompare(a.latest));
  }, [requests, adverts]);

  const nameOf = (poster: Poster) => profileOf(poster.id)?.name || poster.name;
  const query = search.trim().toLowerCase();
  const shown = query ? posters.filter((poster) => nameOf(poster).toLowerCase().includes(query)) : posters;

  if (posters.length === 0) return <EmptyHub icon={Users} text="No customers or posters yet." />;

  return (
    <div className="space-y-4">
      <SearchBox value={search} onChange={setSearch} placeholder="Search by name" />
      {shown.length === 0 ? (
        <EmptyHub icon={Users} text="Nobody matches that name." />
      ) : (
        <ul className="space-y-3">
          {shown.map((poster) => {
            const name = nameOf(poster);
            const open = openId === poster.id;
            return (
              <li key={poster.id} className="rounded-xl border border-ink-200 dark:border-ink-700">
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-bold text-ink-900 dark:text-white">
                      <ProfileName userId={poster.id}>{name}</ProfileName>
                    </p>
                    <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
                      {plural(poster.requests.length, 'quick job')} · {plural(poster.adverts.length, 'job advert')} · last posted {formatLongDate(poster.latest)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onReport(name)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 dark:border-red-500/30 dark:text-red-400"
                    >
                      <Flag className="h-3.5 w-3.5" /> Flag account
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenId(open ? null : poster.id)}
                      aria-expanded={open}
                      className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}
                    >
                      {open ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {open ? 'Hide posts' : 'View posts'}
                    </button>
                  </div>
                </div>

                {open && (
                  <ul className="space-y-2 border-t border-ink-200 p-3 dark:border-ink-700 sm:p-4">
                    {poster.adverts.map((advert) => (
                      <RemovableRow
                        key={advert.id}
                        kind="Job advert"
                        badge={<StateBadge state={listingState(advert)} />}
                        title={advert.title}
                        details={`${advert.employer} · ${advert.location} · ${plural(advert.applicationCount, 'application')} · posted ${formatLongDate(advert.createdAt)}`}
                        removeLabel={`Remove the job advert ${advert.title}`}
                        removeQuestion={`Remove the job advert "${advert.title}"?`}
                        onRemove={() => onRemoveAdvert(advert.id)}
                      />
                    ))}
                    {poster.requests.map((request) => (
                      <RemovableRow
                        key={request.id}
                        kind="Quick job"
                        badge={<StateBadge state={listingState(request)} />}
                        title={`${request.trade} in ${request.location}`}
                        details={`${STATUS_META[request.status].label} · ${request.price === null ? 'Open to offers' : formatPrice(request.price)} · posted ${formatLongDate(request.createdAt)}`}
                        removeLabel={`Remove the quick job for a ${request.trade} in ${request.location}`}
                        removeQuestion={`Remove this quick job for a ${request.trade} in ${request.location}?`}
                        onRemove={() => onRemoveRequest(request.id)}
                      />
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Workers and applicants

export function WorkerHub({ workers, applications, onRemoveWorker }: { workers: Worker[]; applications: JobApplication[]; onRemoveWorker: (id: string) => void }) {
  const newestApplications = [...applications].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-8">
      <div>
        <h3 className="text-sm font-bold text-ink-900 dark:text-white">Available local pros</h3>
        <p className="mb-3 mt-1 text-xs text-ink-500 dark:text-ink-400">Workers who added themselves to the list of local pros on Quick Jobs. Remove anyone who shouldn't be there.</p>
        {workers.length === 0 ? (
          <EmptyHub icon={BriefcaseBusiness} text="No workers listed yet." />
        ) : (
          <ul className="space-y-2">
            {workers.map((worker) => (
              <RemovableRow
                key={worker.id}
                title={<ProfileName userId={worker.userId}>{worker.name}</ProfileName>}
                details={`${worker.trade} · ${worker.area}${worker.days.length > 0 ? ` · available ${worker.days.join(', ')}` : ''}`}
                removeLabel={`Remove ${worker.name} from the list of local pros`}
                removeQuestion={`Remove ${worker.name} from the list of local pros? Their account and profile stay.`}
                onRemove={() => onRemoveWorker(worker.id)}
              />
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="text-sm font-bold text-ink-900 dark:text-white">Job applications</h3>
        <p className="mb-3 mt-1 text-xs text-ink-500 dark:text-ink-400">Who applied to which advert, newest first. Employers read and answer their applications in My Adverts.</p>
        {newestApplications.length === 0 ? (
          <EmptyHub icon={Users} text="No job applications yet." />
        ) : (
          <ul className="space-y-2">
            {newestApplications.map((application) => (
              <li key={application.id} className="rounded-xl border border-ink-200 p-4 dark:border-ink-700">
                <p className="font-bold text-ink-900 dark:text-white">
                  <ProfileName userId={application.applicantId}>{application.applicantName}</ProfileName>
                </p>
                <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
                  Applied for {application.advertTitle} · {formatLongDate(application.createdAt)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-ink-600 dark:text-ink-300">{application.contact}</span>
                  {(application.cvPath || application.cvFileName) && <FileTag>CV</FileTag>}
                  {(application.coverPath || application.coverFileName || application.coverLetter) && <FileTag>Cover letter</FileTag>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function FileTag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-ink-100 px-2 py-0.5 font-semibold text-ink-700 dark:bg-ink-800 dark:text-ink-300">
      <FileText className="h-3 w-3" aria-hidden="true" /> {children}
    </span>
  );
}

// Complaints

export function ComplaintsHub({ reports, onUpdateReport }: { reports: ComplaintReport[]; onUpdateReport: (id: string, status: ReportStatus) => void }) {
  const [filter, setFilter] = useState<ReportTarget | 'all'>('all');
  const filtered = reports.filter((report) => filter === 'all' || report.target === filter);

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter reports">
        {(['all', 'worker', 'customer'] as const).map((option) => (
          <Pill key={option} size="sm" tone="accent" active={filter === option} onClick={() => setFilter(option)}>
            {option === 'all' ? 'All reports' : REPORT_TARGET_LABELS[option]}
          </Pill>
        ))}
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
                    <span className="text-xs text-ink-500 dark:text-ink-400">
                      {report.reason} · {formatLongDate(report.createdAt)}
                    </span>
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
    </div>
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
    <div>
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
    </div>
  );
}

// Shared pieces

const STATE_BADGES: Record<ListingState, { label: string; classes: string }> = {
  live: { label: 'Live', classes: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' },
  expired: { label: 'Ended', classes: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300' },
  draft: { label: 'Not paid yet', classes: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
};

/** Whether a post is live, has ended, or was never paid for. */
export function StateBadge({ state, label }: { state: ListingState; label?: string }) {
  const badge = STATE_BADGES[state];
  return <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', badge.classes)}>{label ?? badge.label}</span>;
}

/** A post or entry with a Remove button that asks for confirmation first. */
function RemovableRow({
  kind,
  badge,
  title,
  details,
  removeLabel,
  removeQuestion,
  onRemove,
}: {
  kind?: string;
  badge?: ReactNode;
  title: ReactNode;
  details: string;
  removeLabel: string;
  removeQuestion: string;
  onRemove: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li className="rounded-xl border border-ink-200 p-3 dark:border-ink-700 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {(kind || badge) && (
            <div className="mb-1 flex flex-wrap items-center gap-2">
              {kind && <span className="text-[11px] font-bold uppercase tracking-wider text-ink-400 dark:text-ink-500">{kind}</span>}
              {badge}
            </div>
          )}
          <p className="font-semibold text-ink-900 dark:text-white">{title}</p>
          <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">{details}</p>
        </div>
        <div className="shrink-0">
          <RemoveToggleButton confirming={confirming} onClick={() => setConfirming((value) => !value)} label={removeLabel} />
        </div>
      </div>
      {confirming && (
        <RemoveConfirmPanel
          question={removeQuestion}
          onConfirm={() => {
            setConfirming(false);
            onRemove();
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </li>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="relative block max-w-sm">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
      <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className={cx(inputClass, 'pl-9')} />
    </label>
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

export function EmptyHub({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-ink-300 px-5 py-10 text-center text-sm text-ink-500 dark:border-ink-700 dark:text-ink-400">
      <Icon className="mx-auto h-8 w-8 text-ink-300 dark:text-ink-600" />
      <p className="mt-3">{text}</p>
    </div>
  );
}
