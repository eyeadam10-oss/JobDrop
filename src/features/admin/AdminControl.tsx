import { useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardList,
  Flag,
  MessageSquare,
  PackageSearch,
  ReceiptText,
  ShieldCheck,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { ShopOrdersHub, ShopProductsHub } from '@/features/shop/ShopAdmin';
import { orderNeedsAction } from '@/features/shop/shopOptions';
import type { ShopApi } from '@/hooks/useShop';
import { cx } from '@/lib/utils';
import type { ComplaintReport, JobAdvert, JobApplication, ReportStatus, ServiceRequest, SiteReview, Worker } from '@/types';
import { ComplaintsHub, CustomerHub, ReviewsHub, WorkerHub } from './AdminHubs';
import { TeamHub } from './TeamHub';

export type AdminTab = 'customers' | 'workers' | 'shop-orders' | 'shop-products' | 'complaints' | 'reviews' | 'team';

const TABS: { id: AdminTab; label: string; icon: LucideIcon }[] = [
  { id: 'customers', label: 'Customer Hub', icon: Users },
  { id: 'workers', label: 'Employee / Worker Hub', icon: BriefcaseBusiness },
  { id: 'shop-orders', label: 'Shop orders', icon: ReceiptText },
  { id: 'shop-products', label: 'Shop products', icon: PackageSearch },
  { id: 'complaints', label: 'Complaints Hub', icon: Flag },
  { id: 'reviews', label: 'Reviews Hub', icon: MessageSquare },
  { id: 'team', label: 'Team', icon: UsersRound },
];

/** Shown only to accounts marked as admin in the database (see supabase/schema.sql). */
interface Props {
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  workers: Worker[];
  applications: JobApplication[];
  reports: ComplaintReport[];
  reviews: SiteReview[];
  shop: ShopApi;
  onUpdateReport: (id: string, status: ReportStatus) => void;
  onSetReviewApproved: (id: string, approved: boolean) => void;
  onRemoveReview: (id: string) => void;
  onReport: (targetName: string) => void;
  /** The tab to open on; Customer Hub unless given. */
  initialTab?: AdminTab;
}

export default function AdminControl({
  requests,
  adverts,
  workers,
  applications,
  reports,
  reviews,
  shop,
  onUpdateReport,
  onSetReviewApproved,
  onRemoveReview,
  onReport,
  initialTab = 'customers',
}: Props) {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);

  const completedJobs = requests.filter((request) => request.status === 'matched').length;
  const openReports = reports.filter((report) => report.status !== 'Resolved').length;
  const waitingReviews = reviews.filter((review) => !review.approved).length;
  const ordersToSend = shop.orders.filter(orderNeedsAction).length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Protected area"
        eyebrowIcon={<ShieldCheck className="h-4 w-4" />}
        title="Admin Control"
        description="Review posts, people, reports, and feedback across JobDrop."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Jobs Posted" value={adverts.length} icon={BriefcaseBusiness} />
        <StatCard label="Total Quick Jobs Posted" value={requests.length} icon={ClipboardList} />
        <StatCard label="Completed Quick Jobs" value={completedJobs} icon={CheckCircle2} />
        <StatCard label="Open Complaints / Reports" value={openReports} icon={AlertTriangle} />
      </div>

      <section className="rounded-2xl border border-ink-200 bg-white shadow-sm transition-colors dark:border-ink-800 dark:bg-ink-900">
        <div className="flex flex-wrap gap-1 border-b border-ink-200 p-2 dark:border-ink-800" role="tablist">
          {TABS.map((tab) => (
            <TabButton key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} icon={<tab.icon className="h-4 w-4" />}>
              {tab.label}
              {tab.id === 'shop-orders' && ordersToSend > 0 && (
                <span className="ml-1 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-ink-950" aria-label={`${ordersToSend} to do`}>
                  {ordersToSend}
                </span>
              )}
              {tab.id === 'reviews' && waitingReviews > 0 && (
                <span className="ml-1 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-ink-950" aria-label={`${waitingReviews} waiting`}>
                  {waitingReviews}
                </span>
              )}
            </TabButton>
          ))}
        </div>
        <div className="p-5 sm:p-7" role="tabpanel">
          {activeTab === 'customers' && <CustomerHub requests={requests} adverts={adverts} onReport={onReport} />}
          {activeTab === 'workers' && <WorkerHub workers={workers} applications={applications} />}
          {activeTab === 'shop-orders' && <ShopOrdersHub shop={shop} />}
          {activeTab === 'shop-products' && <ShopProductsHub shop={shop} />}
          {activeTab === 'complaints' && <ComplaintsHub reports={reports} onUpdateReport={onUpdateReport} onReport={() => onReport('')} />}
          {activeTab === 'reviews' && <ReviewsHub reviews={reviews} onSetApproved={onSetReviewApproved} onRemoveReview={onRemoveReview} />}
          {activeTab === 'team' && <TeamHub />}
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: LucideIcon }) {
  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-4 shadow-sm dark:border-ink-800 dark:bg-ink-900">
      <div className="flex items-center justify-between text-accent-700 dark:text-accent-400">
        <Icon className="h-5 w-5" />
        <span className="text-2xl font-extrabold text-ink-900 dark:text-white">{value}</span>
      </div>
      <p className="mt-3 text-xs font-semibold leading-relaxed text-ink-500 dark:text-ink-400">{label}</p>
    </div>
  );
}

function TabButton({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm',
        active ? 'bg-accent-700 text-white dark:bg-accent-500 dark:text-ink-950' : 'text-ink-600 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800',
      )}
    >
      {icon}
      {children}
    </button>
  );
}
