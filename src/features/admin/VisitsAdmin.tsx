import { useCallback, useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, EyeOff, Globe2, RotateCcw, Smartphone } from 'lucide-react';
import { DailyChart } from '@/components/charts/DailyChart';
import { FormError } from '@/components/ui/Field';
import { SHOW_STATS_FROM } from '@/constants';
import { NOT_SET_UP_CODES, toSiteStats, type SiteStatsRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { cx, formatCount, plural } from '@/lib/utils';
import { markTeamDevice, TEAM_DEVICE_PARAM, VISIT_SOURCES, type VisitSource } from '@/lib/visits';
import type { SiteStats } from '@/types';

/** One day's visits from one kind of place (see visit_sources() in supabase/022_visit_sources.sql). */
interface SourceRow {
  day: string;
  source: VisitSource;
  visits: number;
}

/**
 * Admin Control → Staff → Visits: the real visits JobDrop has counted (the front page's
 * "Visits per day" chart), where they came from, and a button that resets them to 0.
 */
export function VisitsHub() {
  const [stats, setStats] = useState<SiteStats | null>(null);
  /** Null until loaded, or when supabase/022_visit_sources.sql hasn't been run. */
  const [sources, setSources] = useState<SourceRow[] | null>(null);
  const [sourcesNotSetUp, setSourcesNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [removed, setRemoved] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [statsResult, sourcesResult] = await Promise.all([supabase.rpc('public_stats'), supabase.rpc('visit_sources')]);
    if (statsResult.error || !statsResult.data) {
      setLoadError("The visit count couldn't be loaded. Please refresh the page to try again.");
      return;
    }
    setLoadError('');
    setStats(toSiteStats(statsResult.data as SiteStatsRow));
    if (sourcesResult.error) {
      setSourcesNotSetUp(NOT_SET_UP_CODES.has(sourcesResult.error.code));
      setSources(null);
    } else {
      setSourcesNotSetUp(false);
      setSources(((sourcesResult.data ?? []) as SourceRow[]).map((row) => ({ ...row, visits: Number(row.visits) })));
    }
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
  const todayDay = stats.daily[stats.daily.length - 1];
  const today = todayDay?.visits ?? 0;
  const onFrontPage = stats.visits >= SHOW_STATS_FROM.visits;
  const toGo = SHOW_STATS_FROM.visits - stats.visits;

  return (
    <div className="space-y-6">
      <p className="text-sm leading-relaxed text-ink-600 dark:text-ink-300">
        JobDrop counts each visit once per browser session. It doesn&apos;t count robots (like Google&apos;s crawler) or the JobDrop team&apos;s own
        phones and computers, so these are real visitors. Only totals are kept, nothing personal. The front page shows the visits total and the{' '}
        <span className="font-semibold">Visits per day</span> chart once JobDrop passes {SHOW_STATS_FROM.visits} visits.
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

      <SourcesTable sources={sources} notSetUp={sourcesNotSetUp} today={todayDay?.day ?? ''} todayTotal={today} lastTwoWeeksTotal={lastTwoWeeks} />

      <TeamDevices />

      {removed !== null && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Done: {plural(removed, 'visit')} removed. JobDrop starts counting again from the next visit.
        </p>
      )}

      <div className="rounded-2xl border border-red-200 p-4 dark:border-red-500/30 sm:p-5">
        <p className="font-bold text-ink-900 dark:text-white">Reset the visit count</p>
        <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-ink-400">
          Deletes every visit counted so far, and where they came from, so the total and the chart start again from 0. The front page hides them
          until JobDrop passes {SHOW_STATS_FROM.visits} visits again. This can&apos;t be undone.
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

/** Where visits came from, today and over the last 14 days. */
function SourcesTable({
  sources,
  notSetUp,
  today,
  todayTotal,
  lastTwoWeeksTotal,
}: {
  sources: SourceRow[] | null;
  notSetUp: boolean;
  today: string;
  todayTotal: number;
  lastTwoWeeksTotal: number;
}) {
  const heading = <p className="text-sm font-bold text-ink-900 dark:text-white">Where visitors came from</p>;

  if (!sources) {
    return (
      <div className="rounded-2xl border border-ink-200 p-4 dark:border-ink-700 sm:p-5">
        {heading}
        <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">
          {notSetUp
            ? "This isn't set up in the database yet: run supabase/022_visit_sources.sql in Supabase."
            : "This couldn't be loaded. Please refresh the page to try again."}
        </p>
      </div>
    );
  }

  const count = (source: VisitSource, onlyToday: boolean) =>
    sources.filter((row) => row.source === source && (!onlyToday || row.day === today)).reduce((total, row) => total + row.visits, 0);
  const rows = VISIT_SOURCES.map((source) => ({ ...source, today: count(source.id, true), lastTwoWeeks: count(source.id, false) }));
  // Visits counted before where they came from was recorded (or by a page opened before then).
  const unknownToday = Math.max(0, todayTotal - rows.reduce((total, row) => total + row.today, 0));
  const unknownTwoWeeks = Math.max(0, lastTwoWeeksTotal - rows.reduce((total, row) => total + row.lastTwoWeeks, 0));

  const cell = 'px-3 py-2.5 text-right tabular-nums';
  return (
    <div className="rounded-2xl border border-ink-200 p-4 dark:border-ink-700 sm:p-5">
      {heading}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Where visitors came from, today and over the last 14 days</caption>
          <thead>
            <tr className="border-b border-ink-200 text-xs font-semibold uppercase tracking-wider text-ink-500 dark:border-ink-700 dark:text-ink-400">
              <th scope="col" className="py-2 pr-3 text-left">
                Came from
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Today
              </th>
              <th scope="col" className="py-2 pl-3 text-right">
                Last 14 days
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100 dark:divide-ink-800">
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className="py-2.5 pr-3 text-left font-semibold text-ink-800 dark:text-ink-100">
                  {row.label}
                  {row.hint && <span className="mt-0.5 block text-xs font-normal text-ink-500 dark:text-ink-400">{row.hint}</span>}
                </th>
                <td className={cx(cell, row.today > 0 ? 'font-bold text-ink-900 dark:text-white' : 'text-ink-400 dark:text-ink-500')}>{formatCount(row.today)}</td>
                <td className={cx(cell, 'pr-0', row.lastTwoWeeks > 0 ? 'font-bold text-ink-900 dark:text-white' : 'text-ink-400 dark:text-ink-500')}>
                  {formatCount(row.lastTwoWeeks)}
                </td>
              </tr>
            ))}
            {(unknownToday > 0 || unknownTwoWeeks > 0) && (
              <tr>
                <th scope="row" className="py-2.5 pr-3 text-left font-semibold text-ink-500 dark:text-ink-400">
                  Not known
                  <span className="mt-0.5 block text-xs font-normal">counted before JobDrop started noting where visits come from</span>
                </th>
                <td className={cx(cell, 'text-ink-500 dark:text-ink-400')}>{formatCount(unknownToday)}</td>
                <td className={cx(cell, 'pr-0 text-ink-500 dark:text-ink-400')}>{formatCount(unknownTwoWeeks)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Which phones and computers aren't counted, and the link that adds another. */
function TeamDevices() {
  const [copied, setCopied] = useState(false);
  // Only the team sees this page, so this browser is theirs (App marks it on login too).
  useEffect(() => {
    markTeamDevice();
  }, []);
  const link = `${window.location.origin}/market?${TEAM_DEVICE_PARAM}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false); // The link is on screen to copy by hand.
    }
  };

  return (
    <div className="rounded-2xl border border-ink-200 p-4 dark:border-ink-700 sm:p-5">
      <p className="flex items-center gap-2 text-sm font-bold text-ink-900 dark:text-white">
        <Smartphone className="h-4 w-4 text-accent-700 dark:text-accent-400" aria-hidden="true" />
        Your phones and computers
      </p>
      <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
        This browser is a JobDrop team device, so its visits aren&apos;t counted.
      </p>
      <p className="mt-2 text-sm leading-relaxed text-ink-500 dark:text-ink-400">
        Any browser where you or the team log in stops being counted, even after logging out. For a phone or browser where you never log in, open
        this link on it once:
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <code className="min-w-0 flex-1 break-all rounded-lg bg-ink-100 px-3 py-2 text-xs text-ink-800 dark:bg-ink-800 dark:text-ink-100">{link}</code>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-ink-700 ring-1 ring-ink-300 transition hover:bg-ink-50 dark:bg-ink-900 dark:text-ink-200 dark:ring-ink-600 dark:hover:bg-ink-800"
        >
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-500 dark:text-ink-400">
        To check a visit is counted, open JobDrop in a private (incognito) window: it doesn&apos;t share this marking.
      </p>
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
