import { useMemo, useState } from 'react';
import { Search, MapPin, Clock, ChevronDown, Users, Plus, X, Inbox, Trash2, Flag } from 'lucide-react';
import {
  DAYS,
  STATUS_META,
  TRADES,
  TRADE_STYLES,
  type RequestStatus,
  type ServiceRequest,
  type Trade,
  type Worker,
} from '../types';

const REMOVAL_REASONS = [
  'Spam / Off-topic',
  'Incomplete details',
  'Against policy',
  'Duplicate',
] as const;

interface Props {
  requests: ServiceRequest[];
  onToggleStatus: (id: string) => void;
  onRemoveRequest: (id: string, reason: string) => void;
  onReport: (targetName: string) => void;
  workers: Worker[];
  onAddWorker: (worker: Omit<Worker, 'id'>) => void;
  highlightId?: string | null;
  onGoToPost: () => void;
}

const NEXT_STATUS: Record<RequestStatus, RequestStatus> = { new: 'contacting', contacting: 'matched', matched: 'new' };

export default function RequestsBoard({ requests, onToggleStatus, onRemoveRequest, onReport, workers, onAddWorker, highlightId, onGoToPost }: Props) {
  const [tradeFilter, setTradeFilter] = useState<Trade | 'All'>('All');
  const [search, setSearch] = useState('');
  const [showWorkerForm, setShowWorkerForm] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests
      .filter((r) => tradeFilter === 'All' || r.trade === tradeFilter)
      .filter((r) => !q || r.location.toLowerCase().includes(q) || r.details.toLowerCase().includes(q) || r.trade.toLowerCase().includes(q))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [requests, tradeFilter, search]);

  const hasActiveFilters = tradeFilter !== 'All' || search.trim() !== '';

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Requests Board</h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search location or keyword…"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-400/20"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['All', ...TRADES] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTradeFilter(t)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ring-1 transition-all ${
                tradeFilter === t
                  ? 'bg-slate-900 text-white ring-slate-900 dark:bg-teal-500 dark:text-slate-950 dark:ring-teal-500'
                  : 'bg-white text-slate-600 ring-slate-300 hover:ring-teal-600 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-600 dark:hover:ring-teal-400'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </section>

      {filtered.length === 0 ? (
        hasActiveFilters ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500 transition-colors dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
            No requests match that filter or search yet.
          </p>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center transition-colors dark:border-slate-700 dark:bg-slate-900">
            <Inbox className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
            <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">No requests posted yet</h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              Be the first — post a job request and it will appear here for the matchmaker to coordinate.
            </p>
            <button
              onClick={onGoToPost}
              className="mt-5 inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              Post a Request
            </button>
          </div>
        )
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {filtered.map((r) => {
            const status = STATUS_META[r.status];
            const highlighted = highlightId === r.id;
            return (
              <RequestCard
                key={r.id}
                request={r}
                highlighted={highlighted}
                statusClasses={status.classes}
                statusLabel={status.label}
                nextStatusLabel={STATUS_META[NEXT_STATUS[r.status]].label.split(' —')[0]}
                onToggleStatus={() => onToggleStatus(r.id)}
                onRemove={(reason) => onRemoveRequest(r.id, reason)}
                onReport={() => onReport(r.name)}
              />
            );
          })}
        </ul>
      )}

      <WorkerStrip workers={workers} onAddWorker={onAddWorker} showForm={showWorkerForm} setShowForm={setShowWorkerForm} />
    </div>
  );
}

function RequestCard({
  request: r,
  highlighted,
  statusClasses,
  statusLabel,
  nextStatusLabel,
  onToggleStatus,
  onRemove,
  onReport,
}: {
  request: ServiceRequest;
  highlighted: boolean;
  statusClasses: string;
  statusLabel: string;
  nextStatusLabel: string;
  onToggleStatus: () => void;
  onRemove: (reason: string) => void;
  onReport: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState<string>(REMOVAL_REASONS[0]);

  return (
              <li
                key={r.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm transition-all dark:bg-slate-900 ${
                  highlighted
                    ? 'border-teal-500 ring-2 ring-teal-500/30 dark:border-teal-400 dark:ring-teal-400/30'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${TRADE_STYLES[r.trade].badge}`}>
                    <span aria-hidden>{TRADE_STYLES[r.trade].icon}</span> {r.trade}
                  </span>
                  <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1 ${statusClasses}`}>
                    {statusLabel}
                  </span>
                </div>

                <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-white">
                  <MapPin className="h-4 w-4 text-teal-700 dark:text-teal-400" /> {r.location}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                  <Clock className="h-4 w-4 text-slate-400 dark:text-slate-500" /> {r.timing}
                  {r.timingDate ? ` — ${r.timingDate}` : ''}
                </p>
                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{r.details}</p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {r.name} · via {r.channels.join(' / ')}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={onReport}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                    >
                      <Flag className="h-3.5 w-3.5" /> Report
                    </button>
                    <button
                      onClick={() => setConfirming(!confirming)}
                      aria-label="Remove this request"
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        confirming
                          ? 'bg-red-600 text-white hover:bg-red-700'
                          : 'bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50 dark:bg-slate-800 dark:text-red-400 dark:ring-red-500/30 dark:hover:bg-red-500/10'
                      }`}
                    >
                      {confirming ? <X className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                      {confirming ? 'Cancel' : 'Remove'}
                    </button>
                    <button
                      onClick={onToggleStatus}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-teal-700 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-teal-500 dark:hover:text-slate-950"
                    >
                      Move to {nextStatusLabel}
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {confirming && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-red-700 dark:text-red-300">
                      <Flag className="h-4 w-4" /> Remove this request?
                    </p>
                    <p className="mt-1 text-xs text-red-600/90 dark:text-red-300/80">
                      Pick a reason (optional) and confirm. This cannot be undone.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {REMOVAL_REASONS.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setReason(opt)}
                          aria-pressed={reason === opt}
                          className={`rounded-full px-3 py-1 text-xs font-medium ring-1 transition ${
                            reason === opt
                              ? 'bg-red-600 text-white ring-red-600'
                              : 'bg-white text-red-700 ring-red-200 hover:bg-red-100 dark:bg-slate-900 dark:text-red-300 dark:ring-red-500/40 dark:hover:bg-red-500/15'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => onRemove(reason)}
                        className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-red-700"
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirming(false)}
                        className="rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-600 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </li>
  );
}

function WorkerStrip({
  workers,
  onAddWorker,
  showForm,
  setShowForm,
}: {
  workers: Worker[];
  onAddWorker: (w: Omit<Worker, 'id'>) => void;
  showForm: boolean;
  setShowForm: (v: boolean) => void;
}) {
  return (
    <section className="rounded-2xl bg-slate-900 p-5 ring-1 ring-slate-200 sm:p-6 dark:bg-slate-900 dark:ring-slate-800">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-base font-bold text-white">
          <Users className="h-5 w-5 text-amber-400" /> Available Local Pros Today
        </h3>
        <button
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-900 transition hover:bg-amber-400"
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showForm ? 'Close' : 'Add availability'}
        </button>
      </div>

      {showForm && <WorkerForm onSubmit={(w) => { onAddWorker(w); setShowForm(false); }} />}

      {workers.length === 0 ? (
        showForm ? null : (
          <p className="mt-4 rounded-xl bg-slate-800 px-4 py-8 text-center text-sm text-slate-300 ring-1 ring-slate-700">
            No local pros listed yet. Use <span className="font-semibold text-amber-400">Add availability</span> above to
            add the first worker and their available days.
          </p>
        )
      ) : (
        <ul className="mt-4 flex snap-x gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-3 sm:overflow-visible">
          {workers.map((w) => (
            <li key={w.id} className="min-w-[240px] snap-start rounded-xl bg-slate-800 p-4 ring-1 ring-slate-700 sm:min-w-0">
              <p className="text-sm font-semibold text-white">{w.name}</p>
              <p className="mt-0.5 text-xs text-slate-400">
                {TRADE_STYLES[w.trade].icon} {w.trade} · {w.area}
              </p>
              <div className="mt-3 flex flex-wrap gap-1">
                {DAYS.map((d) => (
                  <span
                    key={d}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      w.days.includes(d) ? 'bg-amber-500 text-slate-900' : 'bg-slate-700 text-slate-500'
                    }`}
                  >
                    {d}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function WorkerForm({ onSubmit }: { onSubmit: (w: Omit<Worker, 'id'>) => void }) {
  const [name, setName] = useState('');
  const [trade, setTrade] = useState<Trade>(TRADES[0]);
  const [area, setArea] = useState('');
  const [days, setDays] = useState<string[]>([]);
  const [error, setError] = useState('');

  const toggleDay = (d: string) => setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !area.trim() || days.length === 0) {
      setError('Add a name, area, and at least one available day.');
      return;
    }
    onSubmit({ name: name.trim(), trade, area: area.trim(), days });
    setName('');
    setArea('');
    setDays([]);
    setError('');
  };

  return (
    <form onSubmit={submit} className="mt-4 rounded-xl bg-slate-800 p-4 ring-1 ring-slate-700">
      <div className="grid gap-3 sm:grid-cols-3">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Worker / business name"
          className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
        />
        <select
          value={trade}
          onChange={(e) => setTrade(e.target.value as Trade)}
          className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
        >
          {TRADES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <input
          type="text"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder="Area, e.g. Leeds"
          className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {DAYS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => toggleDay(d)}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
              days.includes(d) ? 'bg-amber-500 text-slate-900' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
            }`}
          >
            {d}
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
      <button type="submit" className="mt-3 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-900 transition hover:bg-amber-400">
        Save worker
      </button>
    </form>
  );
}
