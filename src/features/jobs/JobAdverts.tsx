import { useMemo, useState } from 'react';
import { BriefcaseBusiness, Plus, X } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canManage, canPost, canReport, canTakeWork } from '@/auth/permissions';
import { EmptyState, NoResults } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { inputClass, primaryButtonClass } from '@/components/ui/styles';
import { cx, plural } from '@/lib/utils';
import type { JobAdvert, JobView, NewJobAdvert, NewJobApplication } from '@/types';
import JobAdvertCard from './JobAdvertCard';
import JobAdvertForm from './JobAdvertForm';
import JobApplicationDrawer from './JobApplicationDrawer';

interface Props {
  adverts: JobAdvert[];
  view: JobView;
  onViewChange: (view: JobView) => void;
  /** Fee to post an advert; 0 when posting is free (Admin Control → Payments). */
  postingFee: number;
  onAddAdvert: (advert: NewJobAdvert) => Promise<void>;
  onRemoveAdvert: (id: string) => void;
  onApply: (application: NewJobApplication) => Promise<void>;
  onReport: (targetName: string) => void;
  /** Search to start with, e.g. from the front page's search box. */
  initialSearch?: string;
}

export default function JobAdverts({ adverts, view, onViewChange, postingFee, onAddAdvert, onRemoveAdvert, onApply, onReport, initialSearch = '' }: Props) {
  const { profile, signedIn, openAuth } = useAuth();
  const [selectedJob, setSelectedJob] = useState<JobAdvert | null>(null);
  const [search, setSearch] = useState(initialSearch);
  const isDashboard = view === 'dashboard';
  const showPostButton = canPost(profile);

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

  const handleAddAdvert = async (advert: NewJobAdvert) => {
    await onAddAdvert(advert);
    onViewChange('dashboard');
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Employment & Hiring"
        eyebrowIcon={<BriefcaseBusiness className="h-5 w-5" />}
        title={isDashboard ? 'JobAlert Dashboard' : 'Advertise a Job'}
        description={isDashboard ? 'Browse live roles from local businesses and employers.' : 'Share an employment opportunity with local applicants.'}
        actions={
          showPostButton && (
            <button type="button" onClick={() => onViewChange(isDashboard ? 'advertise' : 'dashboard')} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}>
              {isDashboard ? <Plus className="h-4 w-4" /> : <X className="h-4 w-4" />}
              {isDashboard ? 'Advertise a Job' : 'Back to Dashboard'}
            </button>
          )
        }
      />

      {isDashboard ? (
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
              {filteredAdverts.map((advert) => (
                <JobAdvertCard
                  key={advert.id}
                  advert={advert}
                  canApply={!signedIn || canTakeWork(profile)}
                  canManage={canManage(profile, advert.posterId)}
                  canReport={canReport(profile, advert.posterId)}
                  onApply={() => apply(advert)}
                  onRemove={() => onRemoveAdvert(advert.id)}
                  onReport={() => onReport(advert.employer)}
                />
              ))}
            </ul>
          ) : search.trim() ? (
            <NoResults>No job adverts match that search yet.</NoResults>
          ) : (
            <EmptyState
              icon={BriefcaseBusiness}
              title="No job adverts posted yet"
              text={showPostButton ? 'Be the first to share an opportunity with local applicants.' : 'New jobs from local businesses will appear here. Check back soon.'}
              action={
                showPostButton && (
                  <button type="button" onClick={() => onViewChange('advertise')} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
                    <Plus className="h-4 w-4" /> Post the first advert
                  </button>
                )
              }
            />
          )}
        </section>
      ) : (
        <JobAdvertForm fee={postingFee} onSubmit={handleAddAdvert} />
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
