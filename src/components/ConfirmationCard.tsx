import { CheckCircle2, MapPin, CalendarDays, MessageSquareText, ClipboardList } from 'lucide-react';
import { TRADE_STYLES, type ServiceRequest } from '../types';

interface Props {
  request: ServiceRequest;
  onViewBoard: () => void;
  onPostAnother: () => void;
}

export default function ConfirmationCard({ request, onViewBoard, onPostAnother }: Props) {
  const channelText =
    request.channels.length === 1
      ? `via ${request.channels[0].toLowerCase()}`
      : `via ${request.channels
          .slice(0, -1)
          .map((c) => c.toLowerCase())
          .join(', ')} or ${request.channels[request.channels.length - 1].toLowerCase()}`;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white shadow-sm transition-colors dark:border-emerald-500/30 dark:bg-slate-900">
      <div className="flex items-start gap-3 rounded-t-2xl bg-emerald-50 px-5 py-4 sm:px-6 dark:bg-emerald-500/10">
        <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Request posted!</h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
            Your job is now on the Requests Board. The JobDrop matchmaker will follow up {channelText} to coordinate
            the right local pro.
          </p>
        </div>
      </div>

      <dl className="space-y-3 px-5 py-5 text-sm sm:px-6">
        <div className="flex items-center gap-2">
          <dt className="sr-only">Trade</dt>
          <dd>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${TRADE_STYLES[request.trade].badge}`}>
              <span aria-hidden>{TRADE_STYLES[request.trade].icon}</span> {request.trade}
            </span>
          </dd>
        </div>
        <div className="flex gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
          <dd className="text-slate-700 dark:text-slate-300">
            <span className="font-medium text-slate-900 dark:text-white">Location:</span> {request.location}
          </dd>
        </div>
        <div className="flex gap-2">
          <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
          <dd className="text-slate-700 dark:text-slate-300">
            <span className="font-medium text-slate-900 dark:text-white">Timing:</span> {request.timing}
            {request.timingDate ? ` (${request.timingDate})` : ''}
          </dd>
        </div>
        <div className="flex gap-2">
          <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
          <dd className="text-slate-700 dark:text-slate-300">
            <span className="font-medium text-slate-900 dark:text-white">Details:</span> {request.details}
          </dd>
        </div>
        <div className="flex gap-2">
          <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
          <dd className="text-slate-700 dark:text-slate-300">
            <span className="font-medium text-slate-900 dark:text-white">Posted by:</span> {request.name} — reply via{' '}
            {request.channels.join(', ')}
          </dd>
        </div>
      </dl>

      <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:px-6 dark:border-slate-800">
        <button
          onClick={onViewBoard}
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          View it on the Requests Board
        </button>
        <button
          onClick={onPostAnother}
          className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 transition hover:ring-teal-600 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-600 dark:hover:ring-teal-400"
        >
          Post another request
        </button>
      </div>
    </div>
  );
}
