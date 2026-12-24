import { useState } from 'react';
import { FileText, MapPin, Users } from 'lucide-react';
import { RemoveConfirmPanel, RemoveToggleButton, ReportButton } from '@/components/ui/Moderation';
import { primaryButtonClass } from '@/components/ui/styles';
import { JOBS_PATH } from '@/constants';
import { cx, plural } from '@/lib/utils';
import type { JobAdvert } from '@/types';
import { ProfileName } from '@/features/profiles/ProfileName';
import { useProfileLinks } from '@/features/profiles/profileContext';

interface Props {
  advert: JobAdvert;
  /** Visitors (who are asked to log in) and job seekers. */
  canApply: boolean;
  /** Poster or admin. */
  canManage: boolean;
  canReport: boolean;
  onApply: () => void;
  onRemove: () => void;
  onReport: () => void;
  /** Opens the advert on its own page (/jobs/<id>), which can be shared. */
  onOpen?: () => void;
  /** On its own page: the whole description. */
  expanded?: boolean;
}

export default function JobAdvertCard({ advert, canApply, canManage, canReport, onApply, onRemove, onReport, onOpen, expanded = false }: Props) {
  const [confirming, setConfirming] = useState(false);
  const { profileOf, open } = useProfileLinks();

  return (
    <li className="rounded-2xl border border-ink-200 bg-white p-5 shadow-sm dark:border-ink-800 dark:bg-ink-900">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-ink-900 dark:text-white">
            {onOpen ? (
              // A real link, so search engines can follow it; clicking opens the advert here.
              <a
                href={`${JOBS_PATH}/${advert.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  onOpen();
                }}
                className="underline-offset-2 transition hover:text-accent-700 hover:underline dark:hover:text-accent-400"
              >
                {advert.title}
              </a>
            ) : (
              advert.title
            )}
          </h3>
          <p className="mt-1 text-sm font-medium text-accent-700 dark:text-accent-400">
            <ProfileName userId={advert.posterId}>{advert.employer}</ProfileName>
            {profileOf(advert.posterId) && (
              <>
                {' · '}
                <button type="button" onClick={() => open(advert.posterId)} className="text-xs font-semibold text-ink-500 underline-offset-2 hover:text-accent-700 hover:underline dark:text-ink-400 dark:hover:text-accent-400">
                  About the employer
                </button>
              </>
            )}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-ink-100 px-3 py-1 text-xs font-semibold text-ink-700 dark:bg-ink-800 dark:text-ink-300">{advert.jobType}</span>
      </div>

      <div className="mt-4 flex flex-wrap gap-3 text-sm text-ink-600 dark:text-ink-400">
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-4 w-4 text-accent-700 dark:text-accent-400" />
          {advert.location}
        </span>
        {advert.pay && (
          <span className="inline-flex items-center gap-1.5">
            <span className="font-bold text-emerald-600 dark:text-emerald-400">£</span>
            {advert.pay}
          </span>
        )}
      </div>

      <p className={cx('mt-4 text-sm leading-relaxed text-ink-600 dark:text-ink-300', expanded ? 'whitespace-pre-wrap break-words' : 'line-clamp-4')}>{advert.description}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        <RequirementBadge required={advert.requireCv} label="CV" />
        <RequirementBadge required={advert.requireCoverLetter} label="Cover letter" />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-3 dark:border-ink-800">
        <p className="inline-flex items-center gap-1.5 text-xs text-ink-500 dark:text-ink-400">
          <Users className="h-3.5 w-3.5" /> {plural(advert.applicationCount, 'application')}
        </p>
        <div className="flex items-center gap-2">
          {canReport && <ReportButton onClick={onReport} />}
          {canManage && <RemoveToggleButton confirming={confirming} onClick={() => setConfirming(!confirming)} label="Remove this job advert" />}
          {canApply && (
            <button type="button" onClick={onApply} className={cx(primaryButtonClass, 'px-3.5 py-1.5 text-xs')}>
              Apply Now
            </button>
          )}
        </div>
      </div>

      {confirming && canManage && <RemoveConfirmPanel question="Remove this job advert?" onConfirm={onRemove} onCancel={() => setConfirming(false)} />}
    </li>
  );
}

function RequirementBadge({ required, label }: { required: boolean; label: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1',
        required
          ? 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30'
          : 'bg-ink-50 text-ink-500 ring-ink-200 dark:bg-ink-800 dark:text-ink-400 dark:ring-ink-700',
      )}
    >
      <FileText className="h-3.5 w-3.5" /> {label} {required ? 'required' : 'not required'}
    </span>
  );
}
