import { useState } from 'react';
import { BriefcaseBusiness, ChevronDown, Download, Eye, FileText, Loader2, Pencil, Users } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { secondaryButtonClass } from '@/components/ui/styles';
import { BundleOffers, SaleTag } from '@/features/fees/FeeParts';
import { usePostingFees } from '@/features/fees/postingFees';
import JobAdvertForm from '@/features/jobs/JobAdvertForm';
import { applicationFileUrl } from '@/lib/applicationFiles';
import { endsSoon, listingState, POSTING_FEES } from '@/lib/listing';
import { cx, errorMessage, plural, timeAgo } from '@/lib/utils';
import type { JobAdvert, JobApplication, NewJobAdvert } from '@/types';
import { ListingBadge, MyPostCard, PostPayButton, RemovePostButton } from './MyPostParts';
import { ProfileName } from '@/features/profiles/ProfileName';

interface Props {
  /** The logged-in employer's own adverts: drafts, live and ended. */
  adverts: JobAdvert[];
  /** Applications to those adverts. */
  applications: JobApplication[];
  highlightId: string | null;
  onPay: (id: string) => Promise<void>;
  /** Publishes a draft (or keeps an advert up) with one of the employer's bundle posts. */
  onUseBundle?: (id: string) => Promise<void>;
  onUpdate: (id: string, input: NewJobAdvert) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  onViewDashboard: () => void;
}

const toInput = (advert: JobAdvert): NewJobAdvert => ({
  title: advert.title,
  employer: advert.employer,
  location: advert.location,
  jobType: advert.jobType,
  pay: advert.pay,
  description: advert.description,
  requireCv: advert.requireCv,
  requireCoverLetter: advert.requireCoverLetter,
});

export default function MyAdverts({ adverts, applications, highlightId, onPay, onUseBundle, onUpdate, onRemove, onViewDashboard }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [openApplicants, setOpenApplicants] = useState<string | null>(null);
  const fees = usePostingFees();
  const fee = { ...POSTING_FEES.advert, price: fees.fee('advert').price };
  const bundleLeft = fees.credits.advert;
  const sorted = [...adverts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Job Adverts"
        eyebrowIcon={<BriefcaseBusiness className="h-5 w-5" />}
        title="My Adverts"
        description={`Every job advert you've posted and the people who applied. A draft goes live once its ${fee.price} fee is paid and stays live ${fee.duration}. Editing is free.`}
      />
      <SaleTag kind="advert" />
      <BundleOffers kind="advert" back="my-adverts" />

      {sorted.length === 0 ? (
        <EmptyState icon={BriefcaseBusiness} title="You haven't posted a job advert yet" text="Use Advertise a Job in the Job Adverts menu to find staff to hire." />
      ) : (
        <ul className="space-y-4">
          {sorted.map((advert) => {
            const state = listingState(advert);
            const ending = endsSoon(advert);
            const editing = editingId === advert.id;
            const applicants = applications.filter((application) => application.advertId === advert.id);
            const showApplicants = openApplicants === advert.id;
            return (
              <MyPostCard key={advert.id} highlighted={advert.id === highlightId}>
                <div className="flex flex-wrap items-center gap-2">
                  <ListingBadge state={state} expiresAt={advert.expiresAt} />
                  <span className="rounded-full bg-ink-100 px-2.5 py-1 text-xs font-semibold text-ink-700 dark:bg-ink-800 dark:text-ink-300">{advert.jobType}</span>
                </div>
                <h2 className="mt-2 text-base font-bold text-ink-900 dark:text-white">{advert.title}</h2>
                <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                  {advert.employer} · {advert.location}
                  {advert.pay ? ` · ${advert.pay}` : ''} · Created {timeAgo(advert.createdAt)}
                </p>

                {editing ? (
                  <div className="mt-4">
                    <JobAdvertForm
                      initial={toInput(advert)}
                      onSubmit={async (input) => {
                        await onUpdate(advert.id, input);
                        setEditingId(null);
                      }}
                      onCancel={() => setEditingId(null)}
                    />
                  </div>
                ) : (
                  <>
                    <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{advert.description}</p>
                    {state === 'draft' && <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">Nobody else can see this advert until it's paid for{bundleLeft > 0 ? ' (or published with your bundle)' : ''}.</p>}
                    {state === 'expired' && (
                      <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">
                        This advert is no longer on the dashboard. {bundleLeft > 0 ? 'Use a post from your bundle' : `Pay ${fee.price}`} to put it back up for another {fee.days} days.
                      </p>
                    )}
                    {ending && (
                      <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">
                        This advert ends soon. {bundleLeft > 0 ? 'Use a post from your bundle' : `Pay ${fee.price}`} to keep it up for another {fee.days} days, added after its current end date.
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap items-start gap-2">
                      {state === 'draft' && (
                        <PostPayButton
                          payLabel={`Pay ${fee.price} to publish`}
                          bundleLabel="Publish with your bundle"
                          bundleLeft={bundleLeft}
                          onPay={() => onPay(advert.id)}
                          onUseBundle={onUseBundle && (() => onUseBundle(advert.id))}
                        />
                      )}
                      {state === 'expired' && (
                        <PostPayButton
                          payLabel={`Pay ${fee.price} to post again`}
                          bundleLabel="Post again with your bundle"
                          bundleLeft={bundleLeft}
                          onPay={() => onPay(advert.id)}
                          onUseBundle={onUseBundle && (() => onUseBundle(advert.id))}
                        />
                      )}
                      {ending && (
                        <PostPayButton
                          payLabel={`Pay ${fee.price} to keep it up`}
                          bundleLabel="Keep it up with your bundle"
                          bundleLeft={bundleLeft}
                          onPay={() => onPay(advert.id)}
                          onUseBundle={onUseBundle && (() => onUseBundle(advert.id))}
                        />
                      )}
                      {state !== 'draft' && (
                        <button
                          type="button"
                          onClick={() => setOpenApplicants(showApplicants ? null : advert.id)}
                          aria-expanded={showApplicants}
                          className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}
                        >
                          <Users className="h-3.5 w-3.5" /> {plural(applicants.length, 'applicant')}
                          <ChevronDown className={cx('h-3.5 w-3.5 transition', showApplicants && 'rotate-180')} />
                        </button>
                      )}
                      {state === 'live' && (
                        <button type="button" onClick={onViewDashboard} className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}>
                          <Eye className="h-3.5 w-3.5" /> View on dashboard
                        </button>
                      )}
                      <button type="button" onClick={() => setEditingId(advert.id)} className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <RemovePostButton
                        what="job advert"
                        note={
                          applicants.length > 0
                            ? `Its ${plural(applicants.length, 'application')} will be removed too. Paid fees are not refunded automatically (see section 9.4 of the Terms).`
                            : state === 'live'
                              ? 'Paid fees are not refunded automatically (see section 9.4 of the Terms).'
                              : undefined
                        }
                        onRemove={() => onRemove(advert.id)}
                      />
                    </div>
                    {showApplicants && <ApplicantList applicants={applicants} />}
                  </>
                )}
              </MyPostCard>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ApplicantList({ applicants }: { applicants: JobApplication[] }) {
  if (applicants.length === 0) {
    return <p className="mt-4 rounded-xl border border-dashed border-ink-300 px-4 py-6 text-center text-sm text-ink-500 dark:border-ink-700 dark:text-ink-400">No applications yet.</p>;
  }

  const newestFirst = [...applicants].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <ul className="mt-4 space-y-3 border-t border-ink-200 pt-4 dark:border-ink-800">
      {newestFirst.map((application) => (
        <li key={application.id} className="rounded-xl border border-ink-200 bg-ink-50 p-4 dark:border-ink-800 dark:bg-ink-950/40">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-bold text-ink-900 dark:text-white">
              <ProfileName userId={application.applicantId}>{application.applicantName}</ProfileName>
            </p>
            <p className="text-xs text-ink-500 dark:text-ink-400">Applied {timeAgo(application.createdAt)}</p>
          </div>
          <p className="mt-0.5 break-all text-sm text-ink-700 dark:text-ink-300">{application.contact}</p>

          {(application.cvPath || application.coverPath) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {application.cvPath && <FileButton label="CV" path={application.cvPath} fileName={application.cvFileName} />}
              {application.coverPath && <FileButton label="Cover letter" path={application.coverPath} fileName={application.coverFileName} />}
            </div>
          )}
          {/* Applications sent before file uploads existed kept only the file's name. */}
          {!application.cvPath && application.cvFileName && (
            <p className="mt-2 text-xs text-ink-500 dark:text-ink-400">CV file named "{application.cvFileName}" (not uploaded: sent before uploads were possible).</p>
          )}
          {application.cvSummary && <TextBlock title="CV summary" text={application.cvSummary} />}
          {application.coverLetter && <TextBlock title="Cover letter" text={application.coverLetter} />}
        </li>
      ))}
    </ul>
  );
}

function TextBlock({ title, text }: { title: string; text: string }) {
  return (
    <details className="group mt-3">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-accent-700 dark:text-accent-400">
        <FileText className="h-3.5 w-3.5" /> {title}
        <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
      </summary>
      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-700 dark:text-ink-300">{text}</p>
    </details>
  );
}

/** Downloads a private file through a link that works for one hour. */
function FileButton({ label, path, fileName }: { label: string; path: string; fileName?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const open = async () => {
    setBusy(true);
    setError('');
    try {
      window.location.assign(await applicationFileUrl(path, fileName));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" onClick={() => void open()} disabled={busy} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-60')}>
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} {label}
        {fileName && <span className="max-w-[12rem] truncate font-normal text-ink-500 dark:text-ink-400">{fileName}</span>}
      </button>
      {error && <span className="text-xs text-red-600 dark:text-red-400">{error}</span>}
    </span>
  );
}
