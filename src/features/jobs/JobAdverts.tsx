import { useMemo, useState } from 'react';
import { ArrowLeft, BriefcaseBusiness, X } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canManage, canPost, canReport, canTakeWork } from '@/auth/permissions';
import { EmptyState, NoResults } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { RulesCard } from '@/components/ui/Rules';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { BundleOffers, SaleTag } from '@/features/fees/FeeParts';
import { cx, plural } from '@/lib/utils';
import type { ApplicationFiles, JobAdvert, JobView, NewJobAdvert, NewJobApplication } from '@/types';
import JobAdvertCard from './JobAdvertCard';
import JobAdvertForm from './JobAdvertForm';
import JobApplicationDrawer from './JobApplicationDrawer';
import {
  ADVERTISE_DESCRIPTION,
  ADVERTISE_RULES,
  ADVERTISE_RULES_TITLE,
  APPLY_DESCRIPTION,
  APPLY_RULES,
  APPLY_RULES_TITLE,
} from './jobAdvertRules';

interface Props {
  /** Live adverts only. */
  adverts: JobAdvert[];
  view: JobView;
  onViewChange: (view: JobView) => void;
  /** Saves the advert as a draft and opens the payment page. */
  onAddAdvert: (advert: NewJobAdvert) => Promise<void>;
  onRemoveAdvert: (id: string) => void;
  onApply: (application: NewJobApplication, files: ApplicationFiles) => Promise<void>;
  onReport: (targetName: string) => void;
  /** Search to start with, e.g. from the front page's search box. */
  initialSearch?: string;
  /** One advert shown on its own (its address is /jobs/<id>), or null for them all. */
  focusId?: string | null;
  onFocus: (id: string | null) => void;
}

export default function JobAdverts({ adverts, view, onViewChange, onAddAdvert, onRemoveAdvert, onApply, onReport, initialSearch = '', focusId = null, onFocus }: Props) {
  const { profile, signedIn, openAuth } = useAuth();
  const [selectedJob, setSelectedJob] = useState<JobAdvert | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const isDashboard = view === 'dashboard';
  const focused = focusId ? (adverts.find((advert) => advert.id === focusId) ?? null) : null;

  const card = (advert: JobAdvert, expanded = false) => (
    <JobAdvertCard
      key={advert.id}
      advert={advert}
      canApply={!signedIn || canTakeWork(profile)}
      canManage={canManage(profile, advert.posterId)}
      canReport={canReport(profile, advert.posterId)}
      onApply={() => apply(advert)}
      onRemove={() => onRemoveAdvert(advert.id)}
      onReport={() => onReport(advert.employer)}
      onOpen={expanded ? undefined : () => onFocus(advert.id)}
      expanded={expanded}
    />
  );

  const apply = (advert: JobAdvert) => {
    if (signedIn) setSelectedJob(advert);
    else openAuth('login', 'Log in or create a Job seeker account to apply for jobs.');
  };

  const filteredAdverts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return adverts
      .filter((advert) => !query || [advert.title, advert.employer, advert.location, advert.description].some((text) => text.toLowerCase().includes(query)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [adverts, search]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Employment & Hiring"
        eyebrowIcon={<BriefcaseBusiness className="h-5 w-5" />}
        title={isDashboard ? 'Job Adverts' : 'Advertise a Job'}
        description={isDashboard ? APPLY_DESCRIPTION : ADVERTISE_DESCRIPTION}
        actions={
          !isDashboard && (
            <button type="button" onClick={() => onViewChange('dashboard')} className={cx(primaryButtonClass, 'shrink-0 whitespace-nowrap px-4 py-2.5 text-sm')}>
              <X className="h-4 w-4" /> Back to Dashboard
            </button>
          )
        }
      />

      {isDashboard ? (
        <RulesCard key="apply" title={APPLY_RULES_TITLE} subtitle="Read these before you apply" rules={APPLY_RULES} />
      ) : (
        <RulesCard key="advertise" title={ADVERTISE_RULES_TITLE} subtitle="Please read these before you post" rules={ADVERTISE_RULES} defaultOpen />
      )}

      {isDashboard && focusId ? (
        <section className="space-y-4">
          <button type="button" onClick={() => onFocus(null)} className={cx(secondaryButtonClass, 'px-4 py-2 text-sm')}>
            <ArrowLeft className="h-4 w-4" /> All job adverts
          </button>
          {focused ? (
            <ul className="grid gap-4">{card(focused, true)}</ul>
          ) : (
            <EmptyState
              icon={BriefcaseBusiness}
              title="This job advert has ended"
              text="It may have been filled or taken down. Have a look at the other jobs on JobDrop."
              action={
                <button type="button" onClick={() => onFocus(null)} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
                  See all jobs
                </button>
              }
            />
          )}
        </section>
      ) : isDashboard ? (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-ink-900 dark:text-white">Live Job Adverts</h2>
              <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">{plural(adverts.length, 'advert')} currently live</p>
            </div>
            {(adverts.length > 0 || search !== '') && (
              <input
                type="search"
                aria-label="Search job adverts"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search jobs, business, or area…"
                className={cx(inputClass, 'sm:max-w-xs')}
              />
            )}
          </div>

          {filteredAdverts.length > 0 ? (
            <ul className="grid gap-4 md:grid-cols-2">
              {filteredAdverts.map((advert) => card(advert))}
            </ul>
          ) : search.trim() ? (
            <NoResults>No job adverts match that search yet.</NoResults>
          ) : (
            <EmptyState
              icon={BriefcaseBusiness}
              title="No job adverts posted yet"
              text={
                canPost(profile)
                  ? 'Be the first. Use Advertise a Job in the Job Adverts menu to share an opportunity with local applicants.'
                  : 'New jobs from local businesses will appear here. Check back soon.'
              }
            />
          )}
        </section>
      ) : (
        <>
          <SaleTag kind="advert" />
          <BundleOffers kind="advert" back="jobs-advertise" />
          <JobAdvertForm onSubmit={onAddAdvert} />
        </>
      )}

      {selectedJob && profile && (
        <JobApplicationDrawer
          advert={selectedJob}
          defaultName={profile.fullName}
          defaultContact={profile.phone || profile.email}
          onClose={() => setSelectedJob(null)}
          onSubmit={onApply}
        />
      )}
    </div>
  );
}
