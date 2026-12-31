import { useEffect, useState } from 'react';
import { LayoutDashboard, LogIn, UserPlus, Wrench } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canPost, canViewPage } from '@/auth/permissions';
import { primaryButtonClass } from '@/components/ui/styles';
import { useSiteSections } from '@/features/sections/siteSections';
import { useSiteContent } from '@/hooks/useSiteContent';
import { cx, joinWithAnd, scrollToId } from '@/lib/utils';
import { ThemePicker } from '@/theme/ThemePicker';
import type { JobAdvert, MarketListing, Page, ServiceRequest, Trade } from '@/types';
import { HomeHero } from './HomeHero';
import { HomeLive } from './HomeLive';
import { HomeReviews } from './HomeReviews';
import { ChatAndCommunity, HomeTicker, HowItWorks, JoinSection, TradesGallery, WhatWeDo } from './HomeSections';
import type { HomeActions } from './homeUi';
import { sectionClass } from './homeUi';
import { PHOTO_CREDITS } from './photos';
import { ReviewModal } from './ReviewModal';

const NAV_LINKS = [
  { id: 'what', label: 'What we do' },
  { id: 'how', label: 'How it works' },
  { id: 'connect', label: 'Chat & Community' },
  // Not a section of this page: opens the full guide page, /guide (see HomeNav).
  { id: 'guide', label: 'Quick guide' },
  { id: 'live', label: 'Live stats' },
  // Trades are for Quick Jobs, so this link goes while Quick Jobs is hidden.
  { id: 'trades', label: 'Trades' },
  { id: 'reviews', label: 'Reviews' },
];

/** Where "Open dashboard" goes: the first of these the visitor may open (a part the team has hidden is skipped). */
const DASHBOARD_PAGES: Page[] = ['jobs-dashboard', 'local-board', 'market', 'shop', 'community', 'my-profile'];

interface Props {
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  /** Items on the Market now, newest first. */
  listings: MarketListing[];
  loading: boolean;
  onNavigate: (page: Page) => void;
  onOpenTrade: (trade: Trade) => void;
  onSearchJobs: (query: string) => void;
  onSearchMarket: (query: string) => void;
}

/** The front page everyone sees first: what JobDrop is, live totals, trades, reviews and ways to join. */
export default function HomePage({ requests, adverts, listings, loading, onNavigate, onOpenTrade, onSearchJobs, onSearchMarket }: Props) {
  const { profile, signedIn, openAuth } = useAuth();
  // Parts the team has hidden (Admin Control → Site sections) are left off the front page, for the team too, so they see what visitors see.
  const { isPublic } = useSiteSections();
  const quick = isPublic('quick');
  const site = useSiteContent(profile?.id ?? null);
  // A front page section with nothing left in it (every part it shows is hidden) leaves the top bar too.
  const shownLinks: Record<string, boolean> = {
    what: (['quick', 'jobs', 'market', 'shop', 'build'] as const).some((section) => isPublic(section)),
    how: quick || isPublic('jobs') || isPublic('market'),
    connect: isPublic('chat') || isPublic('community'),
    trades: quick,
  };
  const [reviewOpen, setReviewOpen] = useState(false);

  const actions: HomeActions = {
    findWork: () => onNavigate('jobs-dashboard'),
    openBoard: () => onNavigate('local-board'),
    getHelp: () => {
      if (canPost(profile)) onNavigate('local-post');
      else if (signedIn) onNavigate('local-board');
      else openAuth('signup', 'Create a free Customer account to post a quick job.', 'customer');
    },
    hire: () => {
      if (canPost(profile)) onNavigate('jobs-advertise');
      else if (signedIn) onNavigate('jobs-dashboard');
      else openAuth('signup', 'Create a free Customer / Employer account to advertise a job.', 'customer');
    },
    joinAsWorker: () => {
      if (signedIn) onNavigate(quick ? 'local-board' : 'jobs-dashboard');
      else openAuth('signup', 'Create a free Worker account to apply for jobs and show when you are available.', 'worker');
    },
    openMarket: () => onNavigate('market'),
    sell: () => {
      if (signedIn) onNavigate('market-sell');
      else openAuth('signup', 'Create a free account to sell work gear on the Marketplace. Any account can buy and sell.');
    },
    openShop: () => onNavigate('shop'),
    openBuild: () => onNavigate('build'),
    openGuide: () => onNavigate('guide'),
    openDashboard: () => onNavigate(DASHBOARD_PAGES.find((page) => canViewPage(page, profile, isPublic)) ?? 'home'),
    openChat: () => {
      if (signedIn) onNavigate('chat');
      else openAuth('login', 'Log in or create a free account to chat with customers, workers and sellers.');
    },
    openCommunity: () => {
      if (signedIn) onNavigate('community');
      else openAuth('signup', 'Create a free account to join the JobDrop Community.');
    },
    openTrade: onOpenTrade,
    findWorker: () => onNavigate('workers'),
    searchJobs: onSearchJobs,
    searchMarket: onSearchMarket,
    leaveReview: () => {
      if (signedIn) setReviewOpen(true);
      else openAuth('login', 'Log in or create an account to leave a review.');
    },
  };

  return (
    <div className="app-backdrop min-h-screen">
      <WorkInProgressNotice />
      <HomeNav
        signedIn={signedIn}
        links={NAV_LINKS.filter((link) => shownLinks[link.id] ?? true)}
        onOpenDashboard={actions.openDashboard}
        onOpenGuide={actions.openGuide}
      />

      <main>
        <HomeHero requests={requests} adverts={adverts} listings={listings} stats={site.stats} loading={loading} actions={actions} />
        <HomeTicker requests={requests} adverts={adverts} listings={listings} actions={actions} />
        <WhatWeDo actions={actions} />
        <HowItWorks actions={actions} />
        <ChatAndCommunity actions={actions} />
        <HomeLive stats={site.stats} statsLoaded={site.loaded} requests={requests} adverts={adverts} listings={listings} actions={actions} />
        {quick && <TradesGallery actions={actions} />}
        <HomeReviews stats={site.stats} reviews={site.reviews} myReview={site.myReview} onLeaveReview={actions.leaveReview} />
        <JoinSection actions={actions} />
      </main>

      <HomeFooter actions={actions} signedIn={signedIn} onStaffLogin={() => onNavigate('admin')} onOpenTerms={() => onNavigate('terms')} onOpenPrivacy={() => onNavigate('privacy')} />

      {reviewOpen && signedIn && (
        <ReviewModal myReview={site.myReview} onSubmit={site.submitReview} onRemove={site.removeMyReview} onClose={() => setReviewOpen(false)} />
      )}
    </div>
  );
}

/** A slim bar above the menu: the site is live, but new features are still being added. */
function WorkInProgressNotice() {
  return (
    <div role="note" className="border-b border-accent-200 bg-accent-50 dark:border-accent-500/25 dark:bg-accent-500/10">
      <p className={cx(sectionClass, 'flex items-start justify-center gap-2 py-2.5 text-center text-xs leading-relaxed text-ink-700 sm:items-center sm:text-[13px] dark:text-ink-200')}>
        <Wrench aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-700 sm:mt-0 dark:text-accent-400" />
        <span>
          <span className="font-semibold text-ink-900 dark:text-white">JobDrop is live and still growing.</span> We&apos;re adding new features and improving the
          site, so now and then some parts may change or not work perfectly. Spotted a problem? Tell us with the Feedback button in the corner, or email{' '}
          <a href="mailto:jobdrop.work@gmail.com" className="font-semibold text-accent-800 underline underline-offset-2 hover:text-accent-900 dark:text-accent-300 dark:hover:text-accent-200">
            jobdrop.work@gmail.com
          </a>
          .
        </span>
      </p>
    </div>
  );
}

function HomeNav({
  signedIn,
  links,
  onOpenDashboard,
  onOpenGuide,
}: {
  signedIn: boolean;
  /** The front page's sections, without those of parts the team has hidden. */
  links: typeof NAV_LINKS;
  onOpenDashboard: () => void;
  onOpenGuide: () => void;
}) {
  const { ready, openAuth } = useAuth();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={cx(
        'sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300',
        scrolled ? 'border-b border-ink-200/80 bg-ink-50/85 backdrop-blur-lg dark:border-ink-800/80 dark:bg-ink-950/80' : 'border-b border-transparent',
      )}
    >
      <nav className={cx(sectionClass, 'flex h-16 items-center justify-between gap-4')} aria-label="Front page">
        <button type="button" onClick={() => window.scrollTo({ top: 0 })} className="flex items-center gap-2.5" aria-label="JobDrop, back to top">
          <img src="/images/logo-144.webp" alt="" width={36} height={36} className="h-9 w-9 rounded-xl object-cover ring-1 ring-ink-200 dark:ring-ink-700" />
          <span className="text-lg font-extrabold tracking-tight text-ink-900 dark:text-white">JobDrop</span>
        </button>

        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <li key={link.id}>
              <button
                type="button"
                onClick={() => (link.id === 'guide' ? onOpenGuide() : scrollToId(link.id))}
                className="rounded-lg px-3 py-2 text-sm font-medium text-ink-600 transition hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-800/70 dark:hover:text-white"
              >
                {link.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-2">
          <ThemePicker />
          {ready &&
            (signedIn ? (
              <button type="button" onClick={onOpenDashboard} className={cx(primaryButtonClass, 'rounded-full px-4 py-2 text-sm')}>
                <LayoutDashboard className="h-4 w-4" /> <span className="hidden sm:inline">Open</span> dashboard
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuth('login')}
                  className="hidden rounded-full px-4 py-2 text-sm font-semibold text-ink-700 transition hover:bg-ink-100 dark:text-ink-200 dark:hover:bg-ink-800 sm:inline-flex sm:items-center sm:gap-2"
                >
                  <LogIn className="h-4 w-4" /> Log in
                </button>
                <button type="button" onClick={() => openAuth('signup')} className={cx(primaryButtonClass, 'rounded-full px-4 py-2 text-sm')}>
                  <UserPlus className="h-4 w-4" /> Join free
                </button>
              </>
            ))}
        </div>
      </nav>
    </header>
  );
}

interface FooterProps {
  actions: HomeActions;
  signedIn: boolean;
  onStaffLogin: () => void;
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
}

function HomeFooter({ actions, signedIn, onStaffLogin, onOpenTerms, onOpenPrivacy }: FooterProps) {
  const { openAuth, profile } = useAuth();
  const { isPublic } = useSiteSections();
  const parts = [
    isPublic('quick') && 'Quick Jobs for help around the home',
    isPublic('jobs') && 'Job Adverts for jobs with local employers',
    isPublic('market') && 'a Marketplace for buying and selling work gear',
    isPublic('shop') && 'the JobDrop Shop',
    isPublic('build') && 'JobDrop Build for business websites, tools and spreadsheets',
  ].filter((part): part is string => typeof part === 'string');
  const keepInTouch = [isPublic('chat') && 'Chat', isPublic('community') && 'the Community'].filter((part): part is string => typeof part === 'string');
  const blurb = [
    parts.length > 0 && `${joinWithAnd(parts).replace(/^./, (letter) => letter.toUpperCase())}.`,
    keepInTouch.length > 0 &&
      `${joinWithAnd(keepInTouch).replace(/^./, (letter) => letter.toUpperCase())} ${keepInTouch.length > 1 ? 'keep' : 'keeps'} everyone in touch.`,
  ]
    .filter(Boolean)
    .join(' ');
  const linkClass = 'text-sm text-ink-600 transition hover:text-accent-700 dark:text-ink-300 dark:hover:text-accent-400';

  return (
    <footer className="border-t border-ink-200 bg-white/60 dark:border-ink-800 dark:bg-ink-900/40">
      <div className={cx(sectionClass, 'grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4')}>
        <div className="lg:col-span-2">
          <div className="flex items-center gap-2.5">
            <img src="/images/logo-144.webp" alt="" width={36} height={36} className="h-9 w-9 rounded-xl object-cover ring-1 ring-ink-200 dark:ring-ink-700" />
            <span className="text-lg font-extrabold tracking-tight text-ink-900 dark:text-white">JobDrop</span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-500 dark:text-ink-400">
            {blurb}
          </p>
        </div>
        <div>
          <p className="eyebrow text-ink-500 dark:text-ink-400">Explore</p>
          <ul className="mt-3 space-y-2">
            {isPublic('quick') && (
              <li>
                <button type="button" onClick={actions.openBoard} className={linkClass}>
                  Quick Jobs
                </button>
              </li>
            )}
            {isPublic('jobs') && (
              <li>
                <button type="button" onClick={actions.findWork} className={linkClass}>
                  Job Adverts
                </button>
              </li>
            )}
            {isPublic('market') && (
              <li>
                <button type="button" onClick={actions.openMarket} className={linkClass}>
                  Marketplace
                </button>
              </li>
            )}
            {isPublic('shop') && (
              <li>
                <button type="button" onClick={actions.openShop} className={linkClass}>
                  JobDrop Shop
                </button>
              </li>
            )}
            {isPublic('build') && (
              <li>
                <button type="button" onClick={actions.openBuild} className={linkClass}>
                  JobDrop Build
                </button>
              </li>
            )}
            {isPublic('community') && (
              <li>
                <button type="button" onClick={actions.openCommunity} className={linkClass}>
                  Community
                </button>
              </li>
            )}
            <li>
              <button type="button" onClick={() => scrollToId('reviews')} className={linkClass}>
                Reviews
              </button>
            </li>
            <li>
              <button type="button" onClick={actions.openGuide} className={linkClass}>
                Quick guide
              </button>
            </li>
            <li>
              <button type="button" onClick={onOpenTerms} className={linkClass}>
                Terms and Conditions
              </button>
            </li>
            <li>
              <button type="button" onClick={onOpenPrivacy} className={linkClass}>
                Privacy Policy
              </button>
            </li>
          </ul>
        </div>
        <div>
          <p className="eyebrow text-ink-500 dark:text-ink-400">Account</p>
          <ul className="mt-3 space-y-2">
            {signedIn ? (
              <li>
                <button type="button" onClick={actions.openDashboard} className={linkClass}>
                  Open dashboard
                </button>
              </li>
            ) : (
              <>
                <li>
                  <button type="button" onClick={() => openAuth('login')} className={linkClass}>
                    Log in
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => openAuth('signup')} className={linkClass}>
                    Create a free account
                  </button>
                </li>
              </>
            )}
            <li>
              <button type="button" onClick={onStaffLogin} className={linkClass}>
                {profile?.isAdmin ? 'Admin Control' : 'Staff login'}
              </button>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-ink-200 dark:border-ink-800">
        <div className={cx(sectionClass, 'flex flex-col gap-2 py-5 text-xs text-ink-400 dark:text-ink-500 sm:flex-row sm:justify-between')}>
          <p>© {new Date().getFullYear()} JobDrop</p>
          {PHOTO_CREDITS.length > 0 && (
            <p>
              Photos by{' '}
              {PHOTO_CREDITS.map((credit, index) => (
                <span key={credit.url}>
                  {index > 0 && ', '}
                  <a href={credit.url} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
                    {credit.name}
                  </a>
                </span>
              ))}{' '}
              on Unsplash
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}
