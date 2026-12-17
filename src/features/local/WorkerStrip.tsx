import { useState, type FormEvent } from 'react';
import { Plus, Users, X } from 'lucide-react';
import { DAYS, TRADES, TRADE_STYLES } from '@/constants';
import { cx, errorMessage } from '@/lib/utils';
import type { NewWorker, Trade, Worker } from '@/types';

interface Props {
  workers: Worker[];
  /** Only workers can list their availability. */
  canAdd: boolean;
  onAddWorker: (worker: NewWorker) => Promise<void>;
}

/** "Available Local Pros Today": the list of workers, plus a form for workers to add themselves. */
export default function WorkerStrip({ workers, canAdd, onAddWorker }: Props) {
  const [showForm, setShowForm] = useState(false);

  return (
    <section className="rounded-2xl bg-slate-900 p-5 ring-1 ring-slate-200 dark:ring-slate-800 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-base font-bold text-white">
          <Users className="h-5 w-5 text-amber-400" /> Available Local Pros Today
        </h3>
        {canAdd && (
          <button
            type="button"
            onClick={() => setShowForm(!showForm)}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-900 transition hover:bg-amber-400"
          >
            {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showForm ? 'Close' : 'Add availability'}
          </button>
        )}
      </div>

      {showForm && canAdd && (
        <WorkerForm
          onSubmit={async (worker) => {
            await onAddWorker(worker);
            setShowForm(false);
          }}
        />
      )}

      {workers.length === 0 && !showForm && (
        <p className="mt-4 rounded-xl bg-slate-800 px-4 py-8 text-center text-sm text-slate-300 ring-1 ring-slate-700">
          No local pros listed yet.
          {canAdd && (
            <>
              {' '}
              Use <span className="font-semibold text-amber-400">Add availability</span> above to add yourself and your available days.
            </>
          )}
        </p>
      )}

      {workers.length > 0 && (
        <ul className="mt-4 flex snap-x gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3">
          {workers.map((worker) => (
            <li key={worker.id} className="min-w-[240px] snap-start rounded-xl bg-slate-800 p-4 ring-1 ring-slate-700 sm:min-w-0">
              <p className="text-sm font-semibold text-white">{worker.name}</p>
              <p className="mt-0.5 text-xs text-slate-400">
                {TRADE_STYLES[worker.trade].icon} {worker.trade} · {worker.area}
              </p>
              <div className="mt-3 flex flex-wrap gap-1">
                {DAYS.map((day) => (
                  <span
                    key={day}
                    className={cx(
                      'rounded px-1.5 py-0.5 text-[10px] font-bold',
                      worker.days.includes(day) ? 'bg-amber-500 text-slate-900' : 'bg-slate-700 text-slate-500',
                    )}
                  >
                    {day}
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

const darkInputClass = 'rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none';

function WorkerForm({ onSubmit }: { onSubmit: (worker: NewWorker) => Promise<void> }) {
  const [name, setName] = useState('');
  const [trade, setTrade] = useState<Trade>(TRADES[0]);
  const [area, setArea] = useState('');
  const [days, setDays] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleDay = (day: string) => setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day]));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || !area.trim() || days.length === 0) {
      setError('Add a name, area, and at least one available day.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({ name: name.trim(), trade, area: area.trim(), days });
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-4 rounded-xl bg-slate-800 p-4 ring-1 ring-slate-700">
      <div className="grid gap-3 sm:grid-cols-3">
        <input type="text" aria-label="Worker or business name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Worker / business name" className={darkInputClass} />
        <select aria-label="Trade" value={trade} onChange={(event) => setTrade(event.target.value as Trade)} className={darkInputClass}>
          {TRADES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <input type="text" aria-label="Area" value={area} onChange={(event) => setArea(event.target.value)} placeholder="Area, e.g. Leeds" className={darkInputClass} />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Available days">
        {DAYS.map((day) => (
          <button
            key={day}
            type="button"
            onClick={() => toggleDay(day)}
            aria-pressed={days.includes(day)}
            className={cx(
              'rounded-md px-2.5 py-1 text-xs font-semibold transition',
              days.includes(day) ? 'bg-amber-500 text-slate-900' : 'bg-slate-700 text-slate-300 hover:bg-slate-600',
            )}
          >
            {day}
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-xs font-medium text-red-400">{error}</p>}
      <button
        type="submit"
        disabled={submitting}
        className="mt-3 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-900 transition hover:bg-amber-400 disabled:opacity-60"
      >
        {submitting ? 'Saving…' : 'Save availability'}
      </button>
    </form>
  );
}
