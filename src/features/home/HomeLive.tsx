import type { ReactNode } from 'react';
import { Activity, BarChart3, BriefcaseBusiness, ClipboardList, Eye, LineChart, Lock, Users } from 'lucide-react';
import { BarList } from '@/components/charts/BarList';
import { DailyChart } from '@/components/charts/DailyChart';
import { StatTile } from '@/components/charts/StatTile';
import { Reveal } from '@/components/ui/Reveal';
import { SHOW_STATS_FROM, TRADE_STYLES, TRADES } from '@/constants';
import { useSiteSections } from '@/features/sections/siteSections';
import { useInView } from '@/hooks/useInView';
import { cx, formatPrice, timeAgo } from '@/lib/utils';
import type { JobAdvert, MarketListing, ServiceRequest, SiteStats } from '@/types';
import { LivePill, SectionHeading, sectionClass, type HomeActions } from './homeUi';

interface Props {
  stats: SiteStats | null;
  statsLoaded: boolean;
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  /** Items on the Market now, newest first. */
  listings: MarketListing[];
  actions: HomeActions;
}

/** Real totals and charts from the database. Each one stays hidden until it passes its SHOW_STATS_FROM milestone. */
export function HomeLive({ stats, statsLoaded, requests, adverts, listings, actions }: Props) {
  // While Quick Jobs is hidden (Admin Control → Site sections), its tile, its trade chart and its posts are left out;
  // likewise the job adverts tile and posts while Job Adverts is hidden, and Market items while the Marketplace is.
  const { isPublic } = useSiteSections();
  const quick = isPublic('quick');
  const jobs = isPublic('jobs');
  const market = isPublic('market');
  const tileCount = 2 + (quick ? 1 : 0) + (jobs ? 1 : 0);
  const [tilesRef, tilesInView] = useInView<HTMLDivElement>();
  const [chartsRef, chartsInView] = useInView<HTMLDivElement>();
  const loading = !statsLoaded;

  const totalPosts = stats ? stats.quickJobs + stats.jobAdverts : 0;
  const showVisits = stats !== null && stats.visits >= SHOW_STATS_FROM.visits;
  const showPosts = stats !== null && totalPosts >= SHOW_STATS_FROM.posts;
  const showTrades = stats !== null && stats.quickJobs >= SHOW_STATS_FROM.quickJobs;

  const linkClass = 'text-sm font-semibold text-accent-700 underline-offset-4 hover:underline dark:text-accent-400';

  return (
    <section id="live" className={cx(sectionClass, 'scroll-mt-20 py-20 sm:py-24')}>
      <Reveal>
        <SectionHeading
          eyebrow="JobDrop · Live activity"
          title="Watch the community grow."
          text="Real numbers straight from our database, refreshed every minute. Each total appears once it passes a small milestone, so you will never see made-up figures here."
        />
      </Reveal>

      <div ref={tilesRef} className={cx('mt-10 grid gap-4 sm:grid-cols-2', { 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4' }[tileCount])}>
        <StatTile
          label="Members"
          icon={Users}
          value={stats?.members ?? null}
          showFrom={SHOW_STATS_FROM.members}
          invitation="Be one of our first members"
          action={
            <button type="button" onClick={actions.joinAsWorker} className={linkClass}>
              Join free →
            </button>
          }
          play={tilesInView}
          loading={loading}
        />
        {quick && (
          <StatTile
            label="Quick jobs posted"
            icon={ClipboardList}
            value={stats?.quickJobs ?? null}
            showFrom={SHOW_STATS_FROM.quickJobs}
            invitation="The first quick jobs are going up now"
            action={
              <button type="button" onClick={actions.getHelp} className={linkClass}>
                Post a quick job →
              </button>
            }
            play={tilesInView}
            loading={loading}
          />
        )}
        {jobs && (
        <StatTile
          label="Jobs advertised"
          icon={BriefcaseBusiness}
          value={stats?.jobAdverts ?? null}
          showFrom={SHOW_STATS_FROM.jobAdverts}
          invitation="Local employers are just getting started"
          action={
            <button type="button" onClick={actions.hire} className={linkClass}>
              Advertise a job →
            </button>
          }
          play={tilesInView}
          loading={loading}
        />
        )}
        <StatTile
          label="Visits"
          icon={Eye}
          value={stats?.visits ?? null}
          showFrom={SHOW_STATS_FROM.visits}
          invitation="You are one of our earliest visitors"
          play={tilesInView}
          loading={loading}
        />
      </div>

      <Reveal className="mt-4">
        <div
          ref={chartsRef}
          className="overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-sm dark:border-ink-800 dark:bg-ink-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 px-5 py-3.5 dark:border-ink-800 sm:px-6">
            <p className="eyebrow flex items-center gap-2 text-ink-500 dark:text-ink-400">
              <Activity className="h-3.5 w-3.5 text-accent-600 dark:text-accent-400" /> JobDrop · Activity · Last 14 days
            </p>
            <LivePill>Live</LivePill>
          </div>

          <div className="grid lg:grid-cols-3">
            <Panel title="Visits per day" className={quick ? 'lg:col-span-2 lg:border-r' : 'lg:col-span-3'}>
              {showVisits && stats ? (
                <DailyChart
                  variant="area"
                  unit="visits"
                  title="JobDrop visits per day, last 14 days"
                  points={stats.daily.map((day) => ({ day: day.day, value: day.visits }))}
                  play={chartsInView}
                />
              ) : (
                <ChartLocked icon={LineChart} loading={loading} text={`This chart appears once JobDrop passes ${SHOW_STATS_FROM.visits} visits.`} />
              )}
            </Panel>

            {quick && (
            <Panel title="Quick jobs by trade" className="border-t lg:border-t-0">
              {showTrades && stats ? (
                <BarList
                  title="Quick jobs posted, by trade"
                  play={chartsInView}
                  // The busiest trades first; with 15 trades, only the top 8 that have had a job.
                  items={TRADES.map((trade) => ({ trade, value: stats.byTrade[trade] ?? 0 }))
                    .filter(({ value }) => value > 0)
                    .sort((a, b) => b.value - a.value)
                    .slice(0, 8)
                    .map(({ trade, value }) => {
                      return {
                        key: trade,
                        label: trade,
                        value,
                        icon: <span aria-hidden="true">{TRADE_STYLES[trade].icon}</span>,
                        onClick: () => actions.openTrade(trade),
                        actionLabel: `${trade}: ${value} quick jobs. Show these jobs.`,
                      };
                    })}
                />
              ) : (
                <ChartLocked icon={BarChart3} loading={loading} text={`Trade totals appear once ${SHOW_STATS_FROM.quickJobs} quick jobs have been posted.`} />
              )}
            </Panel>
            )}

            <Panel title="New posts per day" className="border-t lg:col-span-2 lg:border-r">
              {showPosts && stats ? (
                <DailyChart
                  variant="column"
                  unit="new posts"
                  title={quick ? 'Quick jobs and job adverts posted per day, last 14 days' : 'Jobs posted per day, last 14 days'}
                  points={stats.daily.map((day) => ({ day: day.day, value: day.posts }))}
                  play={chartsInView}
                />
              ) : (
                <ChartLocked icon={BarChart3} loading={loading} text={`This chart appears once ${SHOW_STATS_FROM.posts} jobs have been posted.`} />
              )}
            </Panel>

            <Panel title="Latest activity" className="border-t">
              <ActivityFeed requests={quick ? requests : []} adverts={jobs ? adverts : []} listings={market ? listings : []} actions={actions} />
            </Panel>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function Panel({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <div className={cx('border-ink-200 p-5 dark:border-ink-800 sm:p-6', className)}>
      <h3 className="mb-4 text-sm font-semibold text-ink-900 dark:text-white">{title}</h3>
      {children}
    </div>
  );
}

function ChartLocked({ icon: Icon, text, loading }: { icon: typeof LineChart; text: string; loading: boolean }) {
  if (loading) return <div className="h-[220px] animate-pulse rounded-xl bg-ink-100 dark:bg-ink-800/60" />;
  return (
    <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-ink-300 px-6 text-center dark:border-ink-700">
      <span className="relative">
        <Icon className="h-8 w-8 text-ink-300 dark:text-ink-600" />
        <Lock className="absolute -bottom-1 -right-1.5 h-3.5 w-3.5 text-accent-600 dark:text-accent-400" />
      </span>
      <p className="mt-3 text-sm font-semibold text-ink-700 dark:text-ink-200">Unlocks as we grow</p>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-500 dark:text-ink-400">{text}</p>
    </div>
  );
}

function ActivityFeed({ requests, adverts, listings, actions }: { requests: ServiceRequest[]; adverts: JobAdvert[]; listings: MarketListing[]; actions: HomeActions }) {
  const items = [
    ...requests.map((request) => ({
      id: request.id,
      kind: 'Quick job',
      icon: TRADE_STYLES[request.trade].icon,
      title: `${request.trade} needed`,
      detail: request.location,
      time: request.createdAt,
      open: actions.openBoard,
    })),
    ...adverts.map((advert) => ({
      id: advert.id,
      kind: 'Job advert',
      icon: '💼',
      title: advert.title,
      detail: `${advert.employer} · ${advert.location}`,
      time: advert.createdAt,
      open: actions.findWork,
    })),
    ...listings.map((listing) => ({
      id: listing.id,
      kind: 'For sale',
      icon: '🏷️',
      title: listing.title,
      detail: `${formatPrice(listing.price)} · ${listing.location}`,
      time: listing.createdAt,
      open: actions.openMarket,
    })),
  ]
    .sort((a, b) => b.time.localeCompare(a.time))
    .slice(0, 5);

  if (items.length === 0) {
    return (
      <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-ink-300 px-6 text-center dark:border-ink-700">
        <p className="text-sm font-semibold text-ink-700 dark:text-ink-200">Nothing posted yet</p>
        <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">The first jobs and items for sale will show up here the moment they are posted.</p>
      </div>
    );
  }

  return (
    <ul className="-mx-2 space-y-0.5">
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={item.open} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-ink-100 dark:hover:bg-ink-800/60">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-base dark:bg-ink-800">
              {item.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink-900 dark:text-white">{item.title}</span>
              <span className="block truncate text-xs text-ink-500 dark:text-ink-400">
                {item.kind} · {item.detail}
              </span>
            </span>
            <span className="shrink-0 text-[11px] text-ink-400 dark:text-ink-500">{timeAgo(item.time)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
