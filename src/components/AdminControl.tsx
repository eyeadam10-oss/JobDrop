import { useMemo, useState } from 'react';
import { AlertTriangle, BriefcaseBusiness, CheckCircle2, ClipboardList, Eye, Flag, LogIn, MessageSquare, ShieldCheck, Trash2, Users } from 'lucide-react';
import type { ComplaintReport, JobAdvert, JobApplication, ReportStatus, Review, ServiceRequest, Worker } from '../types';

const PROTOTYPE_EMAIL = 'admin@jobdrop.local';
const PROTOTYPE_PASSWORD = 'JobDropAdmin2026';
type AdminTab = 'customers' | 'workers' | 'complaints' | 'reviews';

interface Props {
  signedIn: boolean;
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  workers: Worker[];
  applications: JobApplication[];
  reports: ComplaintReport[];
  reviews: Review[];
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateReport: (id: string, status: ReportStatus) => void;
  onRemoveReview: (id: string) => void;
  onReport: (targetName: string) => void;
}

export default function AdminControl({ signedIn, requests, adverts, workers, applications, reports, reviews, onSignIn, onSignOut, onUpdateReport, onRemoveReview, onReport }: Props) {
  const [activeTab, setActiveTab] = useState<AdminTab>('customers');

  if (!signedIn) {
    return <AdminLogin onSignIn={onSignIn} />;
  }

  const completedJobs = requests.filter((request) => request.status === 'matched').length;
  const openReports = reports.filter((report) => report.status !== 'Resolved').length;

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-teal-700 dark:text-teal-400"><ShieldCheck className="h-4 w-4" /> Protected area</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Admin Control</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Review posts, people, reports, and feedback across JobDrop.</p>
        </div>
        <button type="button" onClick={onSignOut} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"><LogIn className="h-4 w-4 rotate-180" /> Sign Out</button>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Jobs Posted" value={adverts.length} icon={<BriefcaseBusiness className="h-5 w-5" />} />
        <StatCard label="Total Quick Jobs Posted" value={requests.length} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Completed Quick Jobs" value={completedJobs} icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Open Complaints / Reports" value={openReports} icon={<AlertTriangle className="h-5 w-5" />} />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap gap-1 border-b border-slate-200 p-2 dark:border-slate-800">
          <AdminTabButton active={activeTab === 'customers'} onClick={() => setActiveTab('customers')} icon={<Users className="h-4 w-4" />}>Customer Hub</AdminTabButton>
          <AdminTabButton active={activeTab === 'workers'} onClick={() => setActiveTab('workers')} icon={<BriefcaseBusiness className="h-4 w-4" />}>Employee / Worker Hub</AdminTabButton>
          <AdminTabButton active={activeTab === 'complaints'} onClick={() => setActiveTab('complaints')} icon={<Flag className="h-4 w-4" />}>Complaints Hub</AdminTabButton>
          <AdminTabButton active={activeTab === 'reviews'} onClick={() => setActiveTab('reviews')} icon={<MessageSquare className="h-4 w-4" />}>Reviews Hub</AdminTabButton>
        </div>
        <div className="p-5 sm:p-7">
          {activeTab === 'customers' && <CustomerHub requests={requests} adverts={adverts} onReport={onReport} />}
          {activeTab === 'workers' && <WorkerHub workers={workers} applications={applications} />}
          {activeTab === 'complaints' && <ComplaintsHub reports={reports} onUpdateReport={onUpdateReport} onReport={() => onReport('')} />}
          {activeTab === 'reviews' && <ReviewsHub reviews={reviews} onRemoveReview={onRemoveReview} />}
        </div>
      </section>
    </div>
  );
}

function AdminLogin({ onSignIn }: { onSignIn: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (email.trim().toLowerCase() !== PROTOTYPE_EMAIL || password !== PROTOTYPE_PASSWORD) {
      setError('Those prototype login details are not recognised.');
      return;
    }
    sessionStorage.setItem('jobdrop.admin.session', 'true');
    onSignIn();
  };

  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300"><ShieldCheck className="h-6 w-6" /></div>
      <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">Admin Control Login</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">Sign in to review posts, manage complaints, and moderate JobDrop content.</p>
      <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
        <p className="font-bold text-amber-900 dark:text-amber-300">Prototype access only</p>
        <p className="mt-1 text-amber-800 dark:text-amber-200/80">This temporary login is stored in code until a real backend is connected.</p>
        <p className="mt-2 font-mono text-xs text-amber-900 dark:text-amber-200">{PROTOTYPE_EMAIL}<br />{PROTOTYPE_PASSWORD}</p>
      </div>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">Email / Username</span><input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" className={INPUT_CLASS} placeholder="admin@jobdrop.local" /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">Password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" className={INPUT_CLASS} placeholder="Prototype password" /></label>
        {error && <p className="text-sm font-medium text-red-600 dark:text-red-400">{error}</p>}
        <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"><LogIn className="h-4 w-4" /> Sign In</button>
      </form>
    </div>
  );
}

const INPUT_CLASS = 'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-400/20';

function StatCard({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"><div className="flex items-center justify-between text-teal-700 dark:text-teal-400">{icon}<span className="text-2xl font-extrabold text-slate-900 dark:text-white">{value}</span></div><p className="mt-3 text-xs font-semibold leading-relaxed text-slate-500 dark:text-slate-400">{label}</p></div>;
}

function AdminTabButton({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${active ? 'bg-teal-700 text-white dark:bg-teal-500 dark:text-slate-950' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}>{icon}{children}</button>;
}

function CustomerHub({ requests, adverts, onReport }: { requests: ServiceRequest[]; adverts: JobAdvert[]; onReport: (name: string) => void }) {
  const customers = useMemo(() => {
    const entries = new Map<string, { name: string; quickJobs: number; adverts: number }>();
    requests.forEach((request) => {
      const current = entries.get(request.name) ?? { name: request.name, quickJobs: 0, adverts: 0 };
      entries.set(request.name, { ...current, quickJobs: current.quickJobs + 1 });
    });
    adverts.forEach((advert) => {
      const current = entries.get(advert.employer) ?? { name: advert.employer, quickJobs: 0, adverts: 0 };
      entries.set(advert.employer, { ...current, adverts: current.adverts + 1 });
    });
    return [...entries.values()];
  }, [requests, adverts]);

  return <HubSection title="Customers and posters" description="People and businesses who have submitted content to JobDrop.">{customers.length === 0 ? <EmptyHub icon={<Users className="h-8 w-8" />} text="No customers or posters yet." /> : <div className="space-y-3">{customers.map((customer) => <div key={customer.name} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-bold text-slate-900 dark:text-white">{customer.name}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{customer.quickJobs} quick job{customer.quickJobs === 1 ? '' : 's'} · {customer.adverts} advert{customer.adverts === 1 ? '' : 's'}</p></div><div className="flex gap-2"><button type="button" onClick={() => onReport(customer.name)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 dark:border-red-500/30 dark:text-red-400"><Flag className="h-3.5 w-3.5" /> Flag account</button><button type="button" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300"><Eye className="h-3.5 w-3.5" /> View posts</button></div></div>)}</div>}</HubSection>;
}

function WorkerHub({ workers, applications }: { workers: Worker[]; applications: JobApplication[] }) {
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const setStatus = (id: string, status: string) => setStatuses((current) => ({ ...current, [id]: status }));
  return <HubSection title="Workers and applicants" description="Local pros and people who have applied to JobAlert adverts."><div className="space-y-5"><div><h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Available Local Pros</h3>{workers.length === 0 ? <EmptyHub icon={<BriefcaseBusiness className="h-8 w-8" />} text="No workers listed yet." /> : <div className="space-y-2">{workers.map((worker) => <div key={worker.id} className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-bold text-slate-900 dark:text-white">{worker.name}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{worker.trade} · {worker.area} · Available {worker.days.join(', ')}</p></div><select value={statuses[worker.id] ?? 'Available'} onChange={(event) => setStatus(worker.id, event.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"><option>Available</option><option>Review</option><option>Inactive</option></select></div>)}</div>}</div><div><h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">Job Applicants</h3>{applications.length === 0 ? <EmptyHub icon={<Users className="h-8 w-8" />} text="No job applications yet." /> : <div className="space-y-2">{applications.map((application) => <div key={application.id} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-bold text-slate-900 dark:text-white">{application.applicantName}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Applicant for {application.advertTitle} · {application.contact}</p></div><select value={statuses[application.id] ?? 'New'} onChange={(event) => setStatus(application.id, event.target.value)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"><option>New</option><option>Review</option><option>Contacted</option><option>Closed</option></select></div>)}</div>}</div></div></HubSection>;
}

function ComplaintsHub({ reports, onUpdateReport, onReport }: { reports: ComplaintReport[]; onUpdateReport: (id: string, status: ReportStatus) => void; onReport: () => void }) {
  const [filter, setFilter] = useState<'all' | 'worker' | 'customer'>('all');
  const filtered = reports.filter((report) => filter === 'all' || report.target === filter);
  return <HubSection title="Complaints and reports" description="Separate reports by whether a worker or customer is the subject."><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2">{(['all', 'worker', 'customer'] as const).map((option) => <button key={option} type="button" onClick={() => setFilter(option)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${filter === option ? 'bg-teal-700 text-white ring-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:ring-teal-500' : 'bg-white text-slate-600 ring-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600'}`}>{option === 'all' ? 'All reports' : option === 'worker' ? 'Worker reported by Customer' : 'Customer reported by Worker'}</button>)}</div><button type="button" onClick={onReport} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white dark:bg-teal-500 dark:text-slate-950"><Flag className="h-3.5 w-3.5" /> Submit a Test Report</button></div>{filtered.length === 0 ? <EmptyHub icon={<Flag className="h-8 w-8" />} text="No complaints or reports in this view." /> : <div className="mt-4 space-y-3">{filtered.map((report) => <div key={report.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">{report.target === 'worker' ? 'Worker reported by Customer' : 'Customer reported by Worker'}</span><span className="text-xs text-slate-500 dark:text-slate-400">{report.reason}</span></div><p className="mt-2 font-bold text-slate-900 dark:text-white">{report.targetName}</p><p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{report.details}</p></div><select value={report.status} onChange={(event) => onUpdateReport(report.id, event.target.value as ReportStatus)} className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"><option>Open</option><option>Investigating</option><option>Resolved</option></select></div></div>)}</div>}</HubSection>;
}

function ReviewsHub({ reviews, onRemoveReview }: { reviews: Review[]; onRemoveReview: (id: string) => void }) {
  return <HubSection title="Reviews and feedback" description="Feedback left for local workers and customers, ready for moderation.">{reviews.length === 0 ? <EmptyHub icon={<MessageSquare className="h-8 w-8" />} text="No reviews or feedback yet." /> : <div className="space-y-3">{reviews.map((review) => <div key={review.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700"><div><p className="font-bold text-slate-900 dark:text-white">{review.subjectName} · {review.rating}/5</p><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{review.comment}</p></div><button type="button" onClick={() => onRemoveReview(review.id)} className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"><Trash2 className="h-4 w-4" /></button></div>)}</div>}</HubSection>;
}

function HubSection({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return <div><h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p><div className="mt-5">{children}</div></div>;
}

function EmptyHub({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <div className="rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400"><span className="mx-auto block w-fit text-slate-300 dark:text-slate-600">{icon}</span><p className="mt-3">{text}</p></div>;
}
