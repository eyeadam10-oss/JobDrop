import { useState, type ReactNode } from 'react';
import { AlertTriangle, BriefcaseBusiness, CheckCircle2, ClipboardList, Flag, MessageSquare, ShieldCheck, Users, type LucideIcon } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { cx } from '@/lib/utils';
import type { ComplaintReport, JobAdvert, JobApplication, ReportStatus, Review, ServiceRequest, Worker } from '@/types';
import { ComplaintsHub, CustomerHub, ReviewsHub, WorkerHub } from './AdminHubs';

type AdminTab = 'customers' | 'workers' | 'complaints' | 'reviews';

const TABS: { id: AdminTab; label: string; icon: LucideIcon }[] = [
  { id: 'customers', label: 'Customer Hub', icon: Users },
  { id: 'workers', label: 'Employee / Worker Hub', icon: BriefcaseBusiness },
  { id: 'complaints', label: 'Complaints Hub', icon: Flag },
  { id: 'reviews', label: 'Reviews Hub', icon: MessageSquare },
];

/** Shown only to accounts marked as admin in the database (see supabase/schema.sql). */
interface Props {
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  workers: Worker[];
  applications: JobApplication[];
  reports: ComplaintReport[];
  reviews: Review[];
  onUpdateReport: (id: string, status: ReportStatus) => void;
  onRemoveReview: (id: string) => void;
  onReport: (targetName: string) => void;
}

export default function AdminControl({ requests, adverts, workers, applications, reports, reviews, onUpdateReport, onRemoveReview, onReport }: Props) {
  const [activeTab, setActiveTab] = useState<AdminTab>('customers');

  const completedJobs = requests.filter((request) => request.status === 'matched').length;
  const openReports = reports.filter((report) => report.status !== 'Resolved').length;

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

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1 border-b border-slate-200 p-2 dark:border-slate-800" role="tablist">
          {TABS.map((tab) => (
            <TabButton key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} icon={<tab.icon className="h-4 w-4" />}>
              {tab.label}
            </TabButton>
          ))}
        </div>
        <div className="p-5 sm:p-7" role="tabpanel">
          {activeTab === 'customers' && <CustomerHub requests={requests} adverts={adverts} onReport={onReport} />}
          {activeTab === 'workers' && <WorkerHub workers={workers} applications={applications} />}
          {activeTab === 'complaints' && <ComplaintsHub reports={reports} onUpdateReport={onUpdateReport} onReport={() => onReport('')} />}
          {activeTab === 'reviews' && <ReviewsHub reviews={reviews} onRemoveReview={onRemoveReview} />}
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: number; icon: LucideIcon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between text-teal-700 dark:text-teal-400">
        <Icon className="h-5 w-5" />
        <span className="text-2xl font-extrabold text-slate-900 dark:text-white">{value}</span>
      </div>
      <p className="mt-3 text-xs font-semibold leading-relaxed text-slate-500 dark:text-slate-400">{label}</p>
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
        active ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
      )}
    >
      {icon}
      {children}
    </button>
  );
}
