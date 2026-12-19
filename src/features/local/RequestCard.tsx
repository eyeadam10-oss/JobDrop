import { useState } from 'react';
import { Clock, HandCoins, LogIn, MapPin, MessageCircle } from 'lucide-react';
import { RemoveConfirmPanel, RemoveToggleButton, ReportButton } from '@/components/ui/Moderation';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { TradeBadge } from '@/components/ui/TradeBadge';
import { STATUS_META } from '@/constants';
import { cx, formatPrice, timeAgo } from '@/lib/utils';
import type { ServiceRequest } from '@/types';
import { ProfileName } from '@/features/profiles/ProfileName';

/** What the logged-in person can do with this job, besides reporting or removing it. */
export type CardAction =
  | { kind: 'login' } // Visitor: log in to pick up.
  | { kind: 'pick-up' } // Worker who has not picked it up yet.
  | { kind: 'open-chat'; conversationId: string; label: string } // Worker or customer with a chat about this job.
  | { kind: 'note'; text: string } // e.g. "Taken by another Worker".
  | null;

interface Props {
  request: ServiceRequest;
  highlighted: boolean;
  action: CardAction;
  /** Poster or admin: may remove the job. */
  canManage: boolean;
  canReport: boolean;
  onLogin: () => void;
  onPickUp: () => void;
  onOpenChat: (conversationId: string) => void;
  onRemove: () => void;
  onReport: () => void;
}

export default function RequestCard({ request, highlighted, action, canManage, canReport, onLogin, onPickUp, onOpenChat, onRemove, onReport }: Props) {
  const [confirming, setConfirming] = useState(false);
  const status = STATUS_META[request.status];

  return (
    <li
      className={cx(
        'flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition-all dark:bg-ink-900',
        highlighted ? 'border-accent-500 ring-2 ring-accent-500/30 dark:border-accent-400 dark:ring-accent-400/30' : 'border-ink-200 dark:border-ink-800',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <TradeBadge trade={request.trade} />
        <span className={cx('inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1', status.classes)}>{status.label}</span>
        <span className="ml-auto text-right">
          {request.price !== null ? (
            <span className="font-display text-xl font-semibold text-ink-900 dark:text-white">{formatPrice(request.price)}</span>
          ) : (
            <span className="text-xs font-semibold text-ink-500 dark:text-ink-400">Open to offers</span>
          )}
        </span>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-ink-900 dark:text-white">
        <MapPin className="h-4 w-4 text-accent-700 dark:text-accent-400" /> {request.location}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-600 dark:text-ink-400">
        <Clock className="h-4 w-4 text-ink-400 dark:text-ink-500" /> {request.timing}
        {request.timingDate ? ` — ${request.timingDate}` : ''}
      </p>
      <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{request.details}</p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-3 dark:border-ink-800">
        <p className="text-xs text-ink-500 dark:text-ink-400">
          <ProfileName userId={request.posterId}>{request.name}</ProfileName> · {timeAgo(request.createdAt)}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {canReport && <ReportButton onClick={onReport} />}
          {canManage && <RemoveToggleButton confirming={confirming} onClick={() => setConfirming(!confirming)} label="Remove this job" />}
          {action?.kind === 'login' && (
            <button type="button" onClick={onLogin} className={cx(primaryButtonClass, 'px-3.5 py-1.5 text-xs')}>
              <LogIn className="h-3.5 w-3.5" /> Log in to pick up
            </button>
          )}
          {action?.kind === 'pick-up' && (
            <button type="button" onClick={onPickUp} className={cx(primaryButtonClass, 'px-3.5 py-1.5 text-xs')}>
              <HandCoins className="h-3.5 w-3.5" /> Pick up job
            </button>
          )}
          {action?.kind === 'open-chat' && (
            <button type="button" onClick={() => onOpenChat(action.conversationId)} className={cx(secondaryButtonClass, 'px-3.5 py-1.5 text-xs')}>
              <MessageCircle className="h-3.5 w-3.5" /> {action.label}
            </button>
          )}
          {action?.kind === 'note' && <span className="text-xs font-semibold text-ink-500 dark:text-ink-400">{action.text}</span>}
        </div>
      </div>

      {confirming && canManage && <RemoveConfirmPanel question="Remove this job?" onConfirm={onRemove} onCancel={() => setConfirming(false)} />}
    </li>
  );
}
