import { useState } from 'react';
import { ChevronDown, Clock, LogIn, MapPin } from 'lucide-react';
import { RemoveConfirmPanel, RemoveToggleButton, ReportButton } from '@/components/ui/Moderation';
import { primaryButtonClass } from '@/components/ui/styles';
import { TradeBadge } from '@/components/ui/TradeBadge';
import { NEXT_STATUS, STATUS_META } from '@/constants';
import { cx } from '@/lib/utils';
import type { ServiceRequest } from '@/types';

interface Props {
  request: ServiceRequest;
  highlighted: boolean;
  /** Poster or admin: may change the status and remove the job. */
  canManage: boolean;
  canReport: boolean;
  /** Visitors who are not logged in get a "Log in to pick up" button. */
  isGuest: boolean;
  onAdvanceStatus: () => void;
  onRemove: () => void;
  onReport: () => void;
  onLogin: () => void;
}

export default function RequestCard({ request, highlighted, canManage, canReport, isGuest, onAdvanceStatus, onRemove, onReport, onLogin }: Props) {
  const [confirming, setConfirming] = useState(false);
  const status = STATUS_META[request.status];
  const nextStatus = STATUS_META[NEXT_STATUS[request.status]];
  const hasActions = canManage || canReport || isGuest;

  return (
    <li
      className={cx(
        'rounded-2xl border bg-white p-5 shadow-sm transition-all dark:bg-slate-900',
        highlighted ? 'border-teal-500 ring-2 ring-teal-500/30 dark:border-teal-400 dark:ring-teal-400/30' : 'border-slate-200 dark:border-slate-800',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <TradeBadge trade={request.trade} />
        <span className={cx('inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1', status.classes)}>{status.label}</span>
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-white">
        <MapPin className="h-4 w-4 text-teal-700 dark:text-teal-400" /> {request.location}
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
        <Clock className="h-4 w-4 text-slate-400 dark:text-slate-500" /> {request.timing}
        {request.timingDate ? ` — ${request.timingDate}` : ''}
      </p>
      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{request.details}</p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {request.name} · via {request.channels.join(' / ')}
        </p>
        {hasActions && (
          <div className="flex items-center gap-2">
            {isGuest && (
              <button type="button" onClick={onLogin} className={cx(primaryButtonClass, 'px-3.5 py-1.5 text-xs')}>
                <LogIn className="h-3.5 w-3.5" /> Log in to pick up
              </button>
            )}
            {canReport && <ReportButton onClick={onReport} />}
            {canManage && (
              <>
                <RemoveToggleButton confirming={confirming} onClick={() => setConfirming(!confirming)} label="Remove this request" />
                <button
                  type="button"
                  onClick={onAdvanceStatus}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-teal-700 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-teal-500 dark:hover:text-slate-950"
                >
                  Move to {nextStatus.shortLabel}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {confirming && canManage && <RemoveConfirmPanel question="Remove this request?" onConfirm={onRemove} onCancel={() => setConfirming(false)} />}
    </li>
  );
}
