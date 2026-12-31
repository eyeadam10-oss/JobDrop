import { useState, type FormEvent, type PointerEvent, type ReactNode } from 'react';
import { ArrowRight, BadgeCheck, BriefcaseBusiness, ClipboardList, Hammer, Search, ShieldCheck, Store, Users, Wrench, type LucideIcon } from 'lucide-react';
import { Photo } from '@/components/ui/Photo';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { SHOW_STATS_FROM, TRADE_STYLES, TRADES } from '@/constants';
import { usePostingFees } from '@/features/fees/postingFees';
import { useSiteSections } from '@/features/sections/siteSections';
import { cx, formatCount, formatPrice, timeAgo } from '@/lib/utils';
import type { JobAdvert, MarketListing, ServiceRequest, SiteStats } from '@/types';
import { LivePill, sectionClass, type HomeActions } from './homeUi';
import { PHOTOS } from './photos';

interface Props {
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  /** Items on the Market now, newest first. */
  listings: MarketListing[];
  stats: SiteStats | null;
  loading: boolean;
  actions: HomeActions;
}

export function HomeHero({ requests, adverts, listings, stats, loading, actions }: Props) {
  const [query, setQuery] = useState('');
  // While the Marketplace is shown, the hero leads with it: its headline, its search and "Sell an item". A section hidden
  // in Admin Control → Site sections takes its search, buttons and card with it.
  const { isPublic } = useSiteSections();
  const fees = usePostingFees();
  const quick = isPublic('quick');
  const jobs = isPublic('jobs');
  const market = isPublic('market');
  // "Free… no fees" only while listing is free (Admin Control → Posting fees). Until the fee has been read, that part
  // of the headline stays hidden rather than showing the wrong words.
  const freeToList = fees.fee('listing').free;
  const buttons = (
    market
      ? [{ label: 'Sell an item', onClick: actions.sell }, jobs ? { label: 'Find work', onClick: actions.findWork } : quick ? { label: 'Get local help', onClick: actions.getHelp } : null]
      : [jobs ? { label: 'Find work', onClick: actions.findWork } : null, quick ? { label: 'Get local help', onClick: actions.getHelp } : null]
  ).filter((button): button is { label: string; onClick: () => void } => button !== null);
  const searchable = market || jobs;
  const members = stats && stats.members >= SHOW_STATS_FROM.members ? stats.members : null;

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (market) actions.searchMarket(query.trim());
    else actions.searchJobs(query.trim());
  };

  // A soft light follows the pointer across the hero.
  const moveSpotlight = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--spot-x', `${event.clientX - box.left}px`);
    event.currentTarget.style.setProperty('--spot-y', `${event.clientY - box.top}px`);
  };

  return (
    <section className="hero-spotlight relative overflow-hidden" onPointerMove={moveSpotlight}>
      <div aria-hidden="true" className="hero-grid pointer-events-none absolute inset-0" />
      <div className={cx(sectionClass, 'relative grid items-center gap-14 pb-16 pt-10 lg:grid-cols-[1.05fr_0.95fr] lg:pb-24 lg:pt-16')}>
        <div className="animate-fade-up">
          <LivePill>{market ? 'Live · The local Marketplace' : 'Live · Local work, connected'}</LivePill>
          <h1 className="mt-6 font-display text-[2.6rem] font-semibold leading-[1.04] tracking-tight text-ink-900 dark:text-white sm:text-6xl lg:text-[4.25rem]">
            {market ? (
              <>
                Drop it. Sell it.{' '}
                <span className={cx('italic text-accent-700 transition-opacity duration-300 dark:text-accent-400', !fees.loaded && 'opacity-0')}>
                  {freeToList ? 'Free, local, no fees.' : 'Local, no commission.'}
                </span>
              </>
            ) : (
              <>
                {quick ? 'Local help and local jobs,' : 'Local jobs and work gear,'}{' '}
                <span className="italic text-accent-700 dark:text-accent-400">all in one place.</span>
              </>
            )}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-600 dark:text-ink-300">
            {market
              ? `Sell the van, tools, workwear or equipment you no longer need to people near you, or find what you're after. Your item stays up until it sells, and JobDrop takes no commission.${jobs ? ' Looking for work? Local job adverts are here too.' : ''}`
              : quick
                ? 'JobDrop connects people who need a hand with trusted pros nearby, local businesses with people looking for work, and tradespeople with the vans, tools and workwear they need. Post a quick job in a minute, find your next role, or buy and sell work gear.'
                : 'JobDrop connects local businesses with people looking for work. Find your next role or advertise a job.'}
          </p>

          {searchable && (
          <form onSubmit={search} role="search" className="mt-8 flex max-w-xl items-center gap-2 rounded-2xl border border-ink-200 bg-white p-2 shadow-xl shadow-ink-900/5 transition focus-within:border-accent-500 dark:border-ink-700 dark:bg-ink-900 dark:shadow-black/30">
            <Search className="ml-2 h-5 w-5 shrink-0 text-ink-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={market ? 'Search the Marketplace' : 'Search job adverts'}
              placeholder={market ? 'Search vans, tools, workwear or a town' : 'Search jobs by title, business or town'}
              className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none dark:text-white dark:placeholder:text-ink-500"
            />
            <button type="submit" className={cx(primaryButtonClass, 'rounded-xl px-4 py-2.5 text-sm')}>
              Search
            </button>
          </form>
          )}

          {buttons.length > 0 && (
            <div className={cx('flex flex-wrap gap-3', searchable ? 'mt-5' : 'mt-8')}>
              {buttons.map((button, index) =>
                index === 0 ? (
                  <button key={button.label} type="button" onClick={button.onClick} className={cx(primaryButtonClass, 'group rounded-xl px-5 py-3 text-sm')}>
                    {button.label} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </button>
                ) : (
                  <button key={button.label} type="button" onClick={button.onClick} className={cx(secondaryButtonClass, 'rounded-xl px-5 py-3 text-sm')}>
                    {button.label}
                  </button>
                ),
              )}
            </div>
          )}

          <ul className="mt-10 flex flex-wrap gap-2.5" aria-label="JobDrop at a glance">
            {quick && <FactChip icon={Wrench}>{TRADES.length} local trades</FactChip>}
            {jobs && <FactChip icon={BriefcaseBusiness}>Full &amp; part-time roles</FactChip>}
            {market && <FactChip icon={Store}>Buy &amp; sell work gear</FactChip>}
            <FactChip icon={ShieldCheck}>Reviews checked by our team</FactChip>
            <FactChip icon={BadgeCheck}>Free to join</FactChip>
            {members !== null && <FactChip icon={Users}>{formatCount(members)} members</FactChip>}
          </ul>
        </div>

        <HeroCollage request={requests[0]} advert={adverts[0]} listing={listings[0]} quick={quick} jobs={jobs} market={market} loading={loading} actions={actions} />
      </div>
    </section>
  );
}

function FactChip({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-2.5 rounded-xl border border-ink-200 bg-white/70 py-1.5 pl-1.5 pr-3.5 text-sm font-semibold text-ink-800 backdrop-blur transition hover:-translate-y-0.5 hover:border-accent-400 dark:border-ink-800 dark:bg-ink-900/70 dark:text-ink-100 dark:hover:border-accent-500/60">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-500/15 text-accent-700 dark:text-accent-400">
        <Icon className="h-4 w-4" />
      </span>
      {children}
    </li>
  );
}

/** Two photos, overlapping, with live cards showing the newest real posts. */
function HeroCollage({
  request,
  advert,
  listing,
  quick,
  jobs,
  market,
  loading,
  actions,
}: {
  request?: ServiceRequest;
  advert?: JobAdvert;
  listing?: MarketListing;
  /** Quick Jobs is shown to everyone; when not, the first card shows the newest Market item instead. */
  quick: boolean;
  /** Job Adverts and the Marketplace are shown to everyone; a hidden one takes its card with it. */
  jobs: boolean;
  market: boolean;
  loading: boolean;
  actions: HomeActions;
}) {
  const listingPrice = usePostingFees().fee('listing').price;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[34rem] animate-fade-up [animation-delay:150ms]">
      <div className="absolute right-0 top-0 h-[80%] w-[80%] rotate-2 overflow-hidden rounded-[2rem] shadow-2xl shadow-ink-900/20 ring-1 ring-black/5 transition duration-500 hover:rotate-0 dark:shadow-black/50 dark:ring-white/10">
        <Photo photo={PHOTOS.hero} eager fallbackIcon={Hammer} className="h-full w-full" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/40 via-transparent to-transparent" />
      </div>
      <div className="absolute bottom-0 left-0 h-[46%] w-[54%] -rotate-3 overflow-hidden rounded-3xl border-4 border-ink-50 shadow-2xl shadow-ink-900/20 transition duration-500 hover:rotate-0 dark:border-ink-950 dark:shadow-black/50">
        <Photo photo={PHOTOS.hiring} eager fallbackIcon={BriefcaseBusiness} className="h-full w-full" />
      </div>

      {quick ? (
        <LiveCard
          className="left-0 top-[6%] animate-float"
          eyebrow="Latest quick job"
          icon={ClipboardList}
          loading={loading}
          onClick={request ? actions.openBoard : actions.getHelp}
          title={request ? `${TRADE_STYLES[request.trade].icon} ${request.trade} needed` : 'No quick jobs yet'}
          detail={request ? `${request.location} · ${timeAgo(request.createdAt)}` : 'Post the first one in your area →'}
        />
      ) : market ? (
        <LiveCard
          className="left-0 top-[6%] animate-float"
          eyebrow="Newest on the Market"
          icon={Store}
          loading={loading}
          onClick={listing ? actions.openMarket : actions.sell}
          title={listing ? listing.title : 'No items for sale yet'}
          detail={listing ? `${formatPrice(listing.price)} · ${listing.location}` : `Sell yours for ${listingPrice === 'Free' ? 'free' : listingPrice}, no commission →`}
        />
      ) : null}
      {jobs && (
      <LiveCard
        className="bottom-[8%] right-0 animate-float [animation-delay:-3s]"
        eyebrow="Newest role"
        icon={BriefcaseBusiness}
        loading={loading}
        onClick={advert ? actions.findWork : actions.hire}
        title={advert ? advert.title : 'No roles advertised yet'}
        detail={advert ? `${advert.employer} · ${advert.location}` : 'Hiring? Advertise a job →'}
      />
      )}
    </div>
  );
}

interface LiveCardProps {
  className: string;
  eyebrow: string;
  icon: LucideIcon;
  title: string;
  detail: string;
  loading: boolean;
  onClick: () => void;
}

function LiveCard({ className, eyebrow, icon: Icon, title, detail, loading, onClick }: LiveCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        'absolute w-56 rounded-2xl border border-ink-200/80 bg-white/90 p-3.5 text-left shadow-xl shadow-ink-900/10 backdrop-blur-md transition hover:border-accent-400 hover:[animation-play-state:paused] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 dark:border-ink-700/80 dark:bg-ink-900/85 dark:shadow-black/40 sm:w-64',
        className,
      )}
    >
      <span className="flex items-center justify-between">
        <span className="eyebrow text-ink-500 dark:text-ink-400">{eyebrow}</span>
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-500/15 text-accent-700 dark:text-accent-400">
          <Icon className="h-3.5 w-3.5" />
        </span>
      </span>
      {loading ? (
        <span className="mt-2 block space-y-2">
          <span className="block h-4 w-3/4 animate-pulse rounded bg-ink-100 dark:bg-ink-800" />
          <span className="block h-3 w-1/2 animate-pulse rounded bg-ink-100 dark:bg-ink-800" />
        </span>
      ) : (
        <>
          <span className="mt-1.5 block truncate text-sm font-bold text-ink-900 dark:text-white">{title}</span>
          <span className="mt-0.5 block truncate text-xs text-ink-500 dark:text-ink-400">{detail}</span>
        </>
      )}
    </button>
  );
}
