import { Fragment, useState, type ReactNode } from 'react';
import {
  BadgePoundSterling,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FileText,
  Flag,
  Hammer,
  Inbox,
  LayoutDashboard,
  Layers,
  LineChart,
  MessageSquare,
  MessagesSquare,
  PackageSearch,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  ShoppingBag,
  Store,
  ToggleLeft,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, inputClass, secondaryButtonClass } from '@/components/ui/styles';
import { STAFF_PATH } from '@/constants';
import type { BuildProductsApi } from '@/features/build/buildData';
import { isOnMarket } from '@/features/market/marketOptions';
import { ShopOrdersHub, ShopProductsHub } from '@/features/shop/ShopAdmin';
import { orderNeedsAction } from '@/features/shop/shopOptions';
import type { MemberProfilesApi } from '@/hooks/useMemberProfiles';
import type { ShopApi } from '@/hooks/useShop';
import { cx, plural } from '@/lib/utils';
import type { ComplaintReport, JobAdvert, JobApplication, MarketListing, ReportStatus, ServiceRequest, SiteReview, Worker } from '@/types';
import { ComplaintsHub, CustomerHub, ReviewsHub, WorkerHub } from './AdminHubs';
import { BuildRequestsHub } from './BuildAdmin';
import { BuildOrdersHub } from './BuildOrdersAdmin';
import { BuildProductsHub } from './BuildProductsAdmin';
import { useBuildOrdersAdmin } from './useBuildOrders';
import { useBuildRequests } from './useBuildRequests';
import { CommunityHub } from './CommunityAdmin';
import { FeedbackHub } from './FeedbackAdmin';
import { MarketHub } from './MarketAdmin';
import { PostingFeesHub } from './PostingFeesAdmin';
import { ProfilesHub } from './ProfilesAdmin';
import { SiteSectionsHub } from './SiteSectionsAdmin';
import { TeamHub } from './TeamHub';
import { VisitsHub } from './VisitsAdmin';
import { useFeedback } from './useFeedback';

export type AdminTab =
  | 'overview'
  | 'profiles'
  | 'customers'
  | 'workers'
  | 'community-posts'
  | 'market-items'
  | 'shop-orders'
  | 'shop-products'
  | 'build-requests'
  | 'build-orders'
  | 'build-products'
  | 'posting-fees'
  | 'complaints'
  | 'feedback'
  | 'reviews'
  | 'team'
  | 'site-sections'
  | 'visits';

interface Section {
  id: AdminTab;
  label: string;
  icon: LucideIcon;
  /** One line under the section's heading saying what it is for. */
  description: string;
}

/** Admin Control's sections, in groups. A group without a label is shown on its own (Overview). */
const GROUPS: { label: string | null; sections: Section[] }[] = [
  {
    label: null,
    sections: [{ id: 'overview', label: 'Overview', icon: LayoutDashboard, description: 'What needs doing now, and JobDrop at a glance.' }],
  },
  {
    label: 'People',
    sections: [
      {
        id: 'profiles',
        label: 'Profiles',
        icon: UserRound,
        description: "Every member's profile. Open one to look at it, or hide one that breaks the rules: only its owner and the JobDrop team can see it then.",
      },
      {
        id: 'customers',
        label: 'Customers and posters',
        icon: Users,
        description: 'Everyone who has posted a quick job or a job advert. Open someone to see their posts and remove any that break the rules.',
      },
      {
        id: 'workers',
        label: 'Workers and applicants',
        icon: BriefcaseBusiness,
        description: 'The list of available local pros, and who has applied to which job advert.',
      },
    ],
  },
  {
    label: 'Community',
    sections: [
      {
        id: 'community-posts',
        label: 'Posts',
        icon: MessagesSquare,
        description: 'Posts and comments in the Community, newest first. Remove any that break the rules.',
      },
    ],
  },
  {
    label: 'Marketplace',
    sections: [
      {
        id: 'market-items',
        label: 'Items',
        icon: Store,
        description: "Every item listed on the Marketplace: for sale now, sold, ended or not paid for yet. Remove any that break the rules.",
      },
    ],
  },
  {
    label: 'JobDrop Shop',
    sections: [
      { id: 'shop-orders', label: 'Orders', icon: ReceiptText, description: 'Paid Shop orders: send or hand them over, then mark them as sent.' },
      { id: 'shop-products', label: 'Products', icon: PackageSearch, description: 'Add and edit the products in the JobDrop Shop, and choose which ones are shown.' },
    ],
  },
  {
    label: 'JobDrop Build',
    sections: [
      {
        id: 'build-requests',
        label: 'Requests',
        icon: Hammer,
        description:
          'Messages from businesses who would like a website, tool or spreadsheet built. Get in touch, set a personal price if they need changes, and mark where each one is up to.',
      },
      {
        id: 'build-orders',
        label: 'Orders',
        icon: ShoppingCart,
        description: 'Paid ready-made products and personal prices. Contact each buyer to set it up, then mark it done.',
      },
      {
        id: 'build-products',
        label: 'Ready-made products',
        icon: Layers,
        description: 'The tools and spreadsheets you have already built, with their prices. Add them here and choose which ones are shown.',
      },
    ],
  },
  {
    label: 'Payments',
    sections: [
      {
        id: 'posting-fees',
        label: 'Posting fees',
        icon: BadgePoundSterling,
        description: 'Charge for Job Adverts and Marketplace items or let people post them for free, what they cost, sales, and bundles of posts paid for together.',
      },
    ],
  },
  {
    label: 'Safety and feedback',
    sections: [
      { id: 'complaints', label: 'Reports and complaints', icon: Flag, description: 'Reports members have sent about a worker or a customer.' },
      {
        id: 'feedback',
        label: 'Website feedback',
        icon: Inbox,
        description: 'Ideas, problems and praise sent with the Feedback button at the bottom of every page. Only the team sees them.',
      },
      { id: 'reviews', label: 'Reviews', icon: MessageSquare, description: "Members' reviews of JobDrop. They appear on the front page only after you approve them; hide one to take it down again." },
    ],
  },
  {
    label: 'Staff',
    sections: [
      {
        id: 'team',
        label: 'Team',
        icon: UsersRound,
        description: `People who can use Admin Control. Invite a team member with their work email; they choose their own password at ${STAFF_PATH}.`,
      },
      {
        id: 'site-sections',
        label: 'Site sections',
        icon: ToggleLeft,
        description: 'Show Quick Jobs or JobDrop Build to everyone, or hide them until JobDrop has customers for them. Only the team sees a hidden part.',
      },
      {
        id: 'visits',
        label: 'Visits',
        icon: LineChart,
        description: "Real visits to JobDrop and where they came from (robots and the team's own devices are left out). Reset them to start again from 0.",
      },
    ],
  },
];

const SECTIONS = GROUPS.flatMap((group) => group.sections.map((section) => ({ ...section, group: group.label })));

/** Shown only to accounts marked as admin in the database (see supabase/schema.sql). */
interface Props {
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  workers: Worker[];
  applications: JobApplication[];
  reports: ComplaintReport[];
  reviews: SiteReview[];
  shop: ShopApi;
  buildProducts: BuildProductsApi;
  members: MemberProfilesApi;
  /** Every Marketplace item, whatever its state (admins can see them all). */
  marketListings: MarketListing[];
  marketLoaded: boolean;
  marketNotSetUp: boolean;
  onUpdateReport: (id: string, status: ReportStatus) => void;
  onSetReviewApproved: (id: string, approved: boolean) => void;
  onRemoveReview: (id: string) => void;
  onRemoveRequest: (id: string) => void;
  onRemoveAdvert: (id: string) => void;
  onRemoveWorker: (id: string) => void;
  onRemoveListing: (id: string) => void;
  onReport: (targetName: string) => void;
  /** The section to open on; Overview unless given. */
  initialTab?: AdminTab;
  /** Told whenever another section is opened, so the same one can be shown again (e.g. after visiting a profile). */
  onTabChange?: (tab: AdminTab) => void;
}

export default function AdminControl({
  requests,
  adverts,
  workers,
  applications,
  reports,
  reviews,
  shop,
  buildProducts,
  members,
  marketListings,
  marketLoaded,
  marketNotSetUp,
  onUpdateReport,
  onSetReviewApproved,
  onRemoveReview,
  onRemoveRequest,
  onRemoveAdvert,
  onRemoveWorker,
  onRemoveListing,
  onReport,
  initialTab = 'overview',
  onTabChange,
}: Props) {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const active = SECTIONS.find((section) => section.id === activeTab) ?? SECTIONS[0];
  const build = useBuildRequests();
  const buildOrders = useBuildOrdersAdmin();
  const feedback = useFeedback();

  /** Things waiting for the team, shown as counts next to their sections. */
  const waiting: Partial<Record<AdminTab, number>> = {
    'shop-orders': shop.orders.filter(orderNeedsAction).length,
    'build-requests': build.requests.filter((request) => request.status === 'new').length,
    'build-orders': buildOrders.orders.filter((order) => order.status === 'paid').length,
    complaints: reports.filter((report) => report.status !== 'Resolved').length,
    feedback: feedback.feedback.filter((item) => item.status === 'new').length,
    reviews: reviews.filter((review) => !review.approved).length,
  };

  const open = (tab: AdminTab) => {
    setActiveTab(tab);
    onTabChange?.(tab);
    window.scrollTo({ top: 0 });
  };

  const content = () => {
    switch (active.id) {
      case 'overview':
        return (
          <Overview
            requests={requests}
            adverts={adverts}
            applications={applications}
            itemsOnMarket={marketListings.filter(isOnMarket).length}
            itemsSold={marketListings.filter((listing) => listing.status === 'sold').length}
            shop={shop}
            waiting={waiting}
            onOpen={open}
          />
        );
      case 'profiles':
        return <ProfilesHub members={members} />;
      case 'community-posts':
        return <CommunityHub />;
      case 'customers':
        return <CustomerHub requests={requests} adverts={adverts} onReport={onReport} onRemoveRequest={onRemoveRequest} onRemoveAdvert={onRemoveAdvert} />;
      case 'workers':
        return <WorkerHub workers={workers} applications={applications} onRemoveWorker={onRemoveWorker} />;
      case 'market-items':
        return <MarketHub listings={marketListings} loaded={marketLoaded} notSetUp={marketNotSetUp} onRemove={onRemoveListing} />;
      case 'shop-orders':
        return <ShopOrdersHub shop={shop} />;
      case 'shop-products':
        return <ShopProductsHub shop={shop} />;
      case 'build-requests':
        return <BuildRequestsHub api={build} orders={buildOrders} products={buildProducts.products} />;
      case 'build-orders':
        return <BuildOrdersHub api={buildOrders} />;
      case 'build-products':
        return <BuildProductsHub api={buildProducts} />;
      case 'posting-fees':
        return <PostingFeesHub />;
      case 'feedback':
        return <FeedbackHub api={feedback} />;
      case 'complaints':
        return <ComplaintsHub reports={reports} onUpdateReport={onUpdateReport} />;
      case 'reviews':
        return <ReviewsHub reviews={reviews} onSetApproved={onSetReviewApproved} onRemoveReview={onRemoveReview} />;
      case 'team':
        return <TeamHub />;
      case 'site-sections':
        return <SiteSectionsHub />;
      case 'visits':
        return <VisitsHub />;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Protected area"
        eyebrowIcon={<ShieldCheck className="h-4 w-4" />}
        title="Admin Control"
        description="Review posts, people, reports, and feedback across JobDrop."
      />

      <div className="grid gap-6 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Admin Control sections" className="lg:sticky lg:top-6">
          {/* Phones and tablets: one drop-down, in the same groups. */}
          <label className="block lg:hidden">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">Section</span>
            <select value={active.id} onChange={(event) => open(event.target.value as AdminTab)} className={cx(inputClass, 'font-semibold')}>
              {GROUPS.map((group) => {
                const options = group.sections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.label}
                    {waiting[section.id] ? ` (${waiting[section.id]} waiting)` : ''}
                  </option>
                ));
                return group.label ? (
                  <optgroup key={group.label} label={group.label}>
                    {options}
                  </optgroup>
                ) : (
                  <Fragment key="overview">{options}</Fragment>
                );
              })}
            </select>
          </label>

          {/* Computers: the sections down the side, under their group headings. */}
          <div className={cx(cardClass, 'hidden space-y-4 p-3 lg:block')}>
            {GROUPS.map((group) => (
              <div key={group.label ?? 'overview'}>
                {group.label && <p className="px-2.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400 dark:text-ink-500">{group.label}</p>}
                <ul className="space-y-0.5">
                  {group.sections.map((section) => (
                    <li key={section.id}>
                      <SectionButton section={section} active={section.id === active.id} count={waiting[section.id] ?? 0} onClick={() => open(section.id)} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <section aria-labelledby="admin-section-title" className={cx(cardClass, 'min-w-0')}>
          <header className="border-b border-ink-200 px-5 py-4 dark:border-ink-800 sm:px-7 sm:py-5">
            {active.group && <p className="text-xs font-semibold uppercase tracking-wider text-accent-700 dark:text-accent-400">{active.group}</p>}
            <h2 id="admin-section-title" className="mt-0.5 flex items-center gap-2 text-lg font-bold text-ink-900 dark:text-white">
              <active.icon className="h-5 w-5 text-accent-700 dark:text-accent-400" aria-hidden="true" />
              {active.label}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-ink-400">{active.description}</p>
          </header>
          <div className="p-5 sm:p-7">{content()}</div>
        </section>
      </div>
    </div>
  );
}

// ---- Overview -----------------------------------------------------------

function Overview({
  requests,
  adverts,
  applications,
  itemsOnMarket,
  itemsSold,
  shop,
  waiting,
  onOpen,
}: {
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  applications: JobApplication[];
  itemsOnMarket: number;
  itemsSold: number;
  shop: ShopApi;
  waiting: Partial<Record<AdminTab, number>>;
  onOpen: (tab: AdminTab) => void;
}) {
  const todo: { tab: AdminTab; icon: LucideIcon; count: number; text: (count: number) => string; done: string }[] = [
    { tab: 'shop-orders', icon: ReceiptText, count: waiting['shop-orders'] ?? 0, text: (count) => `${plural(count, 'Shop order')} to send`, done: 'No Shop orders to send' },
    {
      tab: 'build-requests',
      icon: Hammer,
      count: waiting['build-requests'] ?? 0,
      text: (count) => `${plural(count, 'new JobDrop Build request')} to answer`,
      done: 'No new JobDrop Build requests',
    },
    {
      tab: 'build-orders',
      icon: ShoppingCart,
      count: waiting['build-orders'] ?? 0,
      text: (count) => `${plural(count, 'new JobDrop Build order')} to set up`,
      done: 'No new JobDrop Build orders',
    },
    { tab: 'complaints', icon: Flag, count: waiting.complaints ?? 0, text: (count) => `${plural(count, 'report')} not resolved yet`, done: 'No open reports' },
    { tab: 'feedback', icon: Inbox, count: waiting.feedback ?? 0, text: (count) => `${plural(count, 'new piece')} of website feedback`, done: 'No new website feedback' },
    { tab: 'reviews', icon: MessageSquare, count: waiting.reviews ?? 0, text: (count) => `${plural(count, 'review')} waiting for approval`, done: 'No reviews waiting' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h3 className="mb-3 text-sm font-bold text-ink-900 dark:text-white">Needs your attention</h3>
        <ul className="space-y-2">
          {todo.map((item) => (
            <AttentionRow key={item.tab} icon={item.icon} text={item.count > 0 ? item.text(item.count) : item.done} waiting={item.count > 0} onOpen={() => onOpen(item.tab)} />
          ))}
        </ul>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-bold text-ink-900 dark:text-white">JobDrop at a glance</h3>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Job adverts posted" value={adverts.length} icon={BriefcaseBusiness} />
          <StatCard label="Job applications" value={applications.length} icon={FileText} />
          <StatCard label="Quick jobs posted" value={requests.length} icon={ClipboardList} />
          <StatCard label="Quick jobs matched" value={requests.filter((request) => request.status === 'matched').length} icon={CheckCircle2} />
          <StatCard label="Items on the Market now" value={itemsOnMarket} icon={Store} />
          <StatCard label="Items sold on the Market" value={itemsSold} icon={CheckCircle2} />
          <StatCard label="Shop orders" value={shop.orders.length} icon={ReceiptText} />
          <StatCard label="Products shown in the Shop" value={shop.products.filter((product) => product.published).length} icon={ShoppingBag} />
        </div>
      </div>
    </div>
  );
}

function AttentionRow({ icon: Icon, text, waiting, onOpen }: { icon: LucideIcon; text: string; waiting: boolean; onOpen: () => void }) {
  return (
    <li
      className={cx(
        'flex items-center gap-3 rounded-xl border p-3 sm:p-4',
        waiting ? 'border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10' : 'border-ink-200 dark:border-ink-700',
      )}
    >
      <span
        className={cx(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          waiting ? 'bg-amber-500 text-ink-950' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
        )}
        aria-hidden="true"
      >
        {waiting ? <Icon className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
      </span>
      <p className={cx('min-w-0 flex-1 text-sm font-semibold', waiting ? 'text-ink-900 dark:text-white' : 'text-ink-500 dark:text-ink-400')}>{text}</p>
      <button type="button" onClick={onOpen} className={cx(secondaryButtonClass, 'shrink-0 px-3 py-1.5 text-xs')}>
        Open <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </li>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: LucideIcon }) {
  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-4 shadow-sm dark:border-ink-800 dark:bg-ink-900">
      <div className="flex items-center justify-between text-accent-700 dark:text-accent-400">
        <Icon className="h-5 w-5" aria-hidden="true" />
        <span className="text-2xl font-extrabold text-ink-900 dark:text-white">{value}</span>
      </div>
      <p className="mt-3 text-xs font-semibold leading-relaxed text-ink-500 dark:text-ink-400">{label}</p>
    </div>
  );
}

// ---- The section list ---------------------------------------------------

function SectionButton({ section, active, count, onClick }: { section: Section; active: boolean; count: number; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
      className={cx(
        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-semibold transition',
        active ? 'bg-accent-700 text-white dark:bg-accent-500 dark:text-ink-950' : 'text-ink-700 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800',
      )}
    >
      <section.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">{section.label}</span>
      {count > 0 && <CountBadge count={count} />}
    </button>
  );
}

function CountBadge({ count }: { count: number }): ReactNode {
  return (
    <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-ink-950" aria-label={`${count} waiting`}>
      {count}
    </span>
  );
}
