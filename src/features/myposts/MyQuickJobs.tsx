import { useState } from 'react';
import { ClipboardList, Eye, Megaphone, Pencil } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { TradeBadge } from '@/components/ui/TradeBadge';
import { secondaryButtonClass } from '@/components/ui/styles';
import { STATUS_META } from '@/constants';
import PostRequestForm from '@/features/local/PostRequestForm';
import { endsSoon, listingState, POSTING_FEES } from '@/lib/listing';
import { cx, formatPrice, timeAgo } from '@/lib/utils';
import type { NewServiceRequest, ServiceRequest } from '@/types';
import { ListingBadge, MyPostCard, PayButton, RemovePostButton } from './MyPostParts';

interface Props {
  /** The logged-in customer's own quick jobs: drafts, live and ended. */
  requests: ServiceRequest[];
  /** A job to draw attention to, e.g. the one just posted. */
  highlightId: string | null;
  /** Publish a draft, post an ended job again, or keep a job up for longer: free. */
  onRenew: (id: string) => Promise<void>;
  onUpdate: (id: string, input: NewServiceRequest) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  /** Missing while Quick Jobs is hidden from everyone (Admin Control → Site sections). */
  onShowOnBoard?: (id: string) => void;
}

const toInput = (job: ServiceRequest): NewServiceRequest => ({
  trade: job.trade,
  location: job.location,
  details: job.details,
  timing: job.timing,
  timingDate: job.timingDate,
  price: job.price,
});

export default function MyQuickJobs({ requests, highlightId, onRenew, onUpdate, onRemove, onShowOnBoard }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const fee = POSTING_FEES.quick;
  const sorted = [...requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quick Jobs"
        eyebrowIcon={<Megaphone className="h-5 w-5" />}
        title="My Quick Jobs"
        description={`Every quick job you've posted. Posting is free, and a job stays live ${fee.duration}. You can edit a job until it has been given to a Worker.`}
      />

      {sorted.length === 0 ? (
        <EmptyState icon={ClipboardList} title="You haven't posted a quick job yet" text="Use Post a Quick Job in the Quick Jobs menu to get help from local pros." />
      ) : (
        <ul className="space-y-4">
          {sorted.map((job) => {
            const state = listingState(job);
            const matched = job.status === 'matched';
            const ending = !matched && endsSoon(job);
            const editing = editingId === job.id;
            return (
              <MyPostCard key={job.id} highlighted={job.id === highlightId}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <TradeBadge trade={job.trade} />
                      <ListingBadge state={state} expiresAt={job.expiresAt} free />
                      {state !== 'draft' && (
                        <span className={cx('rounded-full px-2.5 py-1 text-xs font-semibold ring-1', STATUS_META[job.status].classes)}>{STATUS_META[job.status].label}</span>
                      )}
                    </div>
                    <h2 className="mt-2 text-base font-bold text-ink-900 dark:text-white">{job.location}</h2>
                    <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                      Created {timeAgo(job.createdAt)} · {job.timing === 'Specific Date' && job.timingDate ? job.timingDate : job.timing} ·{' '}
                      {job.price === null ? 'Open to offers' : `Your price ${formatPrice(job.price)}`}
                    </p>
                  </div>
                </div>

                {editing ? (
                  <div className="mt-4 border-t border-ink-200 pt-4 dark:border-ink-800">
                    <PostRequestForm
                      initial={toInput(job)}
                      onSubmit={async (input) => {
                        await onUpdate(job.id, input);
                        setEditingId(null);
                      }}
                      onCancel={() => setEditingId(null)}
                    />
                  </div>
                ) : (
                  <>
                    <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{job.details}</p>
                    {state === 'draft' && (
                      <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">Nobody else can see this job until you publish it. Publishing is free.</p>
                    )}
                    {state === 'expired' && !matched && (
                      <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">
                        This job is no longer on the dashboard. Post it again for free to put it back up for another {fee.days} days.
                      </p>
                    )}
                    {ending && (
                      <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">
                        This job ends soon. You can keep it up for another {fee.days} days for free, added after its current end date.
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap items-start gap-2">
                      {state === 'draft' && <PayButton free label="Publish for free" onPay={() => onRenew(job.id)} />}
                      {state === 'expired' && !matched && <PayButton free label="Post again for free" onPay={() => onRenew(job.id)} />}
                      {ending && <PayButton free label={`Keep it up for another ${fee.days} days`} onPay={() => onRenew(job.id)} />}
                      {state === 'live' && onShowOnBoard && (
                        <button type="button" onClick={() => onShowOnBoard(job.id)} className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}>
                          <Eye className="h-3.5 w-3.5" /> View on dashboard
                        </button>
                      )}
                      {!matched && (
                        <button type="button" onClick={() => setEditingId(job.id)} className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                      )}
                      <RemovePostButton
                        what="quick job"
                        note={state === 'live' ? 'Workers chatting with you about it will be told it was removed.' : undefined}
                        onRemove={() => onRemove(job.id)}
                      />
                    </div>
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
