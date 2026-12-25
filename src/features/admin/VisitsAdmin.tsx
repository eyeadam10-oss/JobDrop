import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, EyeOff, Globe2, RotateCcw } from 'lucide-react';
import { DailyChart } from '@/components/charts/DailyChart';
import { FormError } from '@/components/ui/Field';
import { SHOW_STATS_FROM } from '@/constants';
import { NOT_SET_UP_CODES, toSiteStats, type SiteStatsRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { cx, formatCount, plural } from '@/lib/utils';
import type { SiteStats } from '@/types';

/**
 * Admin Control → Staff → Visits: the visits JobDrop has counted (the front page's
 * "Visits per day" chart), and a button that resets them to 0.
 */
export function VisitsHub() {
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [loadError, setLoadError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [removed, setRemoved] = useState<number | null>(null);

  const load = useCallback(async () => {
    const { data, error: problem } = await supabase.rpc('public_stats');
    if (problem || !data) {
      setLoadError("The visit count couldn't be loaded. Please refresh the page to try again.");
      return;
    }
    setLoadError('');
    setStats(toSiteStats(data as SiteStatsRow));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reset = async () => {
    setBusy(true);
    setError('');
    const { data, error: problem } = await supabase.rpc('reset_visits');
    if (problem) {
      setError(
        NOT_SET_UP_CODES.has(problem.code)
          ? "The reset isn't set up in the database yet: run supabase/021_reset_visits.sql in Supabase first."
          : problem.message || 'The visits could not be reset. Please try again.',
      );
      setBusy(false);
      return;
    }
    setRemoved(Number(data ?? 0));
    setConfirming(false);
    setBusy(false);
    await load();
  };

  if (loadError) return <FormError message={loadError} />;
  if (!stats) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading the visit count…</p>;

  const lastTwoWeeks = stats.daily.reduce((total, day) => total + day.visits, 0);
  const today = stats.daily[stats.daily.length - 1]?.visits ?? 0;
  const onFrontPage = stats.visits >= SHOW_STATS_FROM.visits;
  const toGo = SHOW_STATS_FROM.visits - stats.visits;

  return (
    <div className="space-y-6">
      <p className="text-sm leading-relaxed text-ink-600 dark:text-ink-300">
        JobDrop counts each visit once per browser session, including your own visits and the team&apos;s. Only a total for each day is kept,
        nothing personal. The front page shows the visits total and the <span className="font-semibold">Visits per day</span> chart once JobDrop
        passes {SHOW_STATS_FROM.visits} visits.
      </p>

      <div className="grid gap-3 sm:grid-cols-3">
        <Figure label="Visits counted so far" value={stats.visits} />
        <Figure label="Last 14 days" value={lastTwoWeeks} />
        <Figure label="Today" value={today} />
      </div>

      <p className={cx('flex items-center gap-2 text-sm font-semibold', onFrontPage ? 'text-emerald-700 dark:text-emerald-400' : 'text-ink-500 dark:text-ink-400')}>
        {onFrontPage ? <Globe2 className="h-4 w-4 shrink-0" aria-hidden="true" /> : <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {onFrontPage
          ? 'Shown on the front page.'
          : `Hidden on the front page until JobDrop passes ${SHOW_STATS_FROM.visits} visits (${plural(toGo, 'more visit')} to go).`}
      </p>

      <div className="rounded-2xl border border-ink-200 p-4 dark:border-ink-700 sm:p-5">
        <p className="mb-3 text-sm font-bold text-ink-900 dark:text-white">Visits per day, last 14 days</p>
        <DailyChart variant="area" unit="visits" title="JobDrop visits per day, last 14 days" points={stats.daily.map((day) => ({ day: day.day, value: day.visits }))} />
      </div>

      {removed !== null && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Done: {plural(removed, 'visit')} removed. JobDrop starts counting again from the next visit.
        </p>
      )}

      <div className="rounded-2xl border border-red-200 p-4 dark:border-red-500/30 sm:p-5">
        <p className="font-bold text-ink-900 dark:text-white">Reset the visit count</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-ink-400">
          Deletes every visit counted so far, so the total and the chart start again from 0. The front page hides them until JobDrop passes{' '}
          {SHOW_STATS_FROM.visits} visits again. This can&apos;t be undone.
        </p>
        <FormError message={error} className="mt-3" />

        {confirming ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
            <p className="text-sm font-semibold text-red-700 dark:text-red-300">Reset all {plural(stats.visits, 'visit')} to 0?</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void reset()}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {busy ? 'Resetting…' : 'Yes, reset to 0'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(false)}
                className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-ink-700 ring-1 ring-ink-300 transition hover:bg-ink-50 disabled:opacity-60 dark:bg-ink-900 dark:text-ink-300 dark:ring-ink-600 dark:hover:bg-ink-800"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={stats.visits === 0}
            onClick={() => {
              setRemoved(null);
              setError('');
              setConfirming(true);
            }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-ink-800 dark:text-red-400 dark:ring-red-500/30 dark:hover:bg-red-500/10"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {stats.visits === 0 ? 'Nothing to reset yet' : 'Reset visits'}
          </button>
        )}
      </div>
    </div>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-4 shadow-sm dark:border-ink-800 dark:bg-ink-900">
      <p className="text-2xl font-extrabold text-ink-900 dark:text-white">{formatCount(value)}</p>
      <p className="mt-1 text-xs font-semibold leading-relaxed text-ink-500 dark:text-ink-400">{label}</p>
    </div>
  );
}
