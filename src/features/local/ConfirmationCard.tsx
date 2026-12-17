import type { ReactNode } from 'react';
import { CalendarDays, CheckCircle2, ClipboardList, MapPin, MessageSquareText, type LucideIcon } from 'lucide-react';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { TradeBadge } from '@/components/ui/TradeBadge';
import { cx, joinWithOr } from '@/lib/utils';
import type { ServiceRequest } from '@/types';

interface Props {
  request: ServiceRequest;
  onViewBoard: () => void;
  onPostAnother: () => void;
}

export default function ConfirmationCard({ request, onViewBoard, onPostAnother }: Props) {
  const channelText = joinWithOr(request.channels.map((channel) => channel.toLowerCase()));

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white shadow-sm transition-colors dark:border-emerald-500/30 dark:bg-slate-900">
      <div className="flex items-start gap-3 rounded-t-2xl bg-emerald-50 px-5 py-4 dark:bg-emerald-500/10 sm:px-6">
        <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Request posted!</h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
            Your job is now on the LocalBridge Dashboard. The JobDrop matchmaker will follow up via {channelText} to coordinate the right local pro.
          </p>
        </div>
      </div>

      <div className="space-y-3 px-5 py-5 text-sm sm:px-6">
        <TradeBadge trade={request.trade} />
        <DetailRow icon={MapPin} label="Location">
          {request.location}
        </DetailRow>
        <DetailRow icon={CalendarDays} label="Timing">
          {request.timing}
          {request.timingDate ? ` (${request.timingDate})` : ''}
        </DetailRow>
        <DetailRow icon={ClipboardList} label="Details">
          {request.details}
        </DetailRow>
        <DetailRow icon={MessageSquareText} label="Posted by">
          {request.name} — reply via {request.channels.join(', ')}
        </DetailRow>
      </div>

      <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:px-6">
        <button type="button" onClick={onViewBoard} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
          View it on the LocalBridge Dashboard
        </button>
        <button type="button" onClick={onPostAnother} className={cx(secondaryButtonClass, 'px-5 py-2.5 text-sm')}>
          Post another request
        </button>
      </div>
    </div>
  );
}

function DetailRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <p className="flex gap-2 text-slate-700 dark:text-slate-300">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
      <span>
        <span className="font-medium text-slate-900 dark:text-white">{label}:</span> {children}
      </span>
    </p>
  );
}
