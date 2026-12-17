import { useCallback, useState } from 'react';
import AdminControl from './components/AdminControl';
import AppSidebar from './components/AppSidebar';
import ConfirmationCard from './components/ConfirmationCard';
import JobAdverts from './components/JobAdverts';
import PostRequestForm from './components/PostRequestForm';
import ReportModal from './components/ReportModal';
import RequestsBoard from './components/RequestsBoard';
import SettingsPage from './components/SettingsPage';
import { useLocalStorage } from './useLocalStorage';
import { useTheme } from './useTheme';
import type { ComplaintReport, JobAdvert, JobApplication, JobView, Review, ServiceRequest, SystemPage, Worker } from './types';

type Category = 'local' | 'jobs';
type LocalView = 'post' | 'board';

export default function App() {
  const [category, setCategory] = useState<Category>('local');
  const [localView, setLocalView] = useState<LocalView>('post');
  const [jobView, setJobView] = useState<JobView>('dashboard');
  const [systemPage, setSystemPage] = useState<SystemPage | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [requests, setRequests] = useLocalStorage<ServiceRequest[]>('localbridge.requests.v2', []);
  const [workers, setWorkers] = useLocalStorage<Worker[]>('localbridge.workers', []);
  const [adverts, setAdverts] = useLocalStorage<JobAdvert[]>('jobdrop.job-adverts', []);
  const [applications, setApplications] = useLocalStorage<JobApplication[]>('jobdrop.applications', []);
  const [reports, setReports] = useLocalStorage<ComplaintReport[]>('jobdrop.reports', []);
  const [reviews, setReviews] = useLocalStorage<Review[]>('jobdrop.reviews', []);
  const [lastPosted, setLastPosted] = useState<ServiceRequest | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [adminSignedIn, setAdminSignedIn] = useState(() => sessionStorage.getItem('jobdrop.admin.session') === 'true');
  const { theme, toggleTheme } = useTheme();

  const navigateCategory = useCallback((nextCategory: Category) => {
    setCategory(nextCategory);
    setSystemPage(null);
  }, []);

  const navigateLocalView = useCallback((nextView: LocalView) => {
    setCategory('local');
    setLocalView(nextView);
    setSystemPage(null);
  }, []);

  const navigateJobView = useCallback((nextView: JobView) => {
    setCategory('jobs');
    setJobView(nextView);
    setSystemPage(null);
  }, []);

  const navigateSystemPage = useCallback((page: SystemPage) => {
    setSystemPage(page);
  }, []);

  const addRequest = useCallback(
    (data: Omit<ServiceRequest, 'id' | 'status' | 'createdAt'>) => {
      const request: ServiceRequest = { ...data, id: `req-${Date.now()}`, status: 'new', createdAt: new Date().toISOString() };
      setRequests((previous) => [request, ...previous]);
      setLastPosted(request);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [setRequests],
  );

  const toggleStatus = useCallback(
    (id: string) => {
      setRequests((previous) => previous.map((request) => request.id === id ? { ...request, status: request.status === 'new' ? 'contacting' : request.status === 'contacting' ? 'matched' : 'new' } : request));
    },
    [setRequests],
  );

  const removeRequest = useCallback((id: string) => {
    setRequests((previous) => previous.filter((request) => request.id !== id));
    setHighlightId((current) => (current === id ? null : current));
  }, [setRequests]);

  const addWorker = useCallback((worker: Omit<Worker, 'id'>) => {
    setWorkers((previous) => [...previous, { ...worker, id: `worker-${Date.now()}` }]);
  }, [setWorkers]);

  const addAdvert = useCallback((advert: Omit<JobAdvert, 'id' | 'applicationCount' | 'createdAt'>) => {
    setAdverts((previous) => [{ ...advert, id: `advert-${Date.now()}`, applicationCount: 0, createdAt: new Date().toISOString() }, ...previous]);
  }, [setAdverts]);

  const removeAdvert = useCallback((id: string) => {
    setAdverts((previous) => previous.filter((advert) => advert.id !== id));
  }, [setAdverts]);

  const addApplication = useCallback((application: Omit<JobApplication, 'id' | 'createdAt'>) => {
    setApplications((previous) => [...previous, { ...application, id: `application-${Date.now()}`, createdAt: new Date().toISOString() }]);
    setAdverts((previous) => previous.map((advert) => advert.id === application.advertId ? { ...advert, applicationCount: advert.applicationCount + 1 } : advert));
  }, [setApplications, setAdverts]);

  const addReport = useCallback((report: Omit<ComplaintReport, 'id' | 'status' | 'createdAt'>) => {
    setReports((previous) => [{ ...report, id: `report-${Date.now()}`, status: 'Open', createdAt: new Date().toISOString() }, ...previous]);
  }, [setReports]);

  const updateReport = useCallback((id: string, status: ComplaintReport['status']) => {
    setReports((previous) => previous.map((report) => report.id === id ? { ...report, status } : report));
  }, [setReports]);

  const clearLocalData = useCallback(() => {
    setRequests([]);
    setWorkers([]);
    setAdverts([]);
    setApplications([]);
    setReports([]);
    setReviews([]);
    setLastPosted(null);
    setHighlightId(null);
    window.localStorage.removeItem('jobdrop.settings');
  }, [setRequests, setWorkers, setAdverts, setApplications, setReports, setReviews]);

  const signOutAdmin = useCallback(() => {
    sessionStorage.removeItem('jobdrop.admin.session');
    setAdminSignedIn(false);
  }, []);

  const goToBoard = (id: string) => {
    setHighlightId(id);
    navigateLocalView('board');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased transition-colors dark:bg-slate-950 dark:text-slate-100">
      <AppSidebar
        category={category}
        localView={localView}
        jobView={jobView}
        systemPage={systemPage}
        requestCount={requests.length}
        advertCount={adverts.length}
        theme={theme}
        mobileOpen={mobileMenuOpen}
        onCategoryChange={navigateCategory}
        onLocalViewChange={navigateLocalView}
        onJobViewChange={navigateJobView}
        onSystemPageChange={navigateSystemPage}
        onThemeToggle={toggleTheme}
        onMobileToggle={() => setMobileMenuOpen((open) => !open)}
        onMobileClose={() => setMobileMenuOpen(false)}
      />

      <div className="min-w-0 lg:pl-64">
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          {systemPage === 'settings' ? (
            <SettingsPage theme={theme} onThemeToggle={toggleTheme} onReport={() => setReportTarget('')} onClearData={clearLocalData} />
          ) : systemPage === 'admin' ? (
            <AdminControl signedIn={adminSignedIn} requests={requests} adverts={adverts} workers={workers} applications={applications} reports={reports} reviews={reviews} onSignIn={() => setAdminSignedIn(true)} onSignOut={signOutAdmin} onUpdateReport={updateReport} onRemoveReview={(id) => setReviews((previous) => previous.filter((review) => review.id !== id))} onReport={(targetName) => setReportTarget(targetName)} />
          ) : category === 'jobs' ? (
            <JobAdverts adverts={adverts} onAddAdvert={addAdvert} onRemoveAdvert={removeAdvert} onApply={addApplication} onReport={(targetName) => setReportTarget(targetName)} view={jobView} onViewChange={setJobView} />
          ) : localView === 'post' ? (
            lastPosted ? (
              <ConfirmationCard request={lastPosted} onViewBoard={() => goToBoard(lastPosted.id)} onPostAnother={() => setLastPosted(null)} />
            ) : (
              <>
                <div className="mb-6">
                  <p className="mb-2 text-sm font-semibold text-teal-700 dark:text-teal-400">LocalBridge</p>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">Post a Request</h1>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Tell us what you need and how to reach you — the matchmaker takes it from there.</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-colors dark:border-slate-800 dark:bg-slate-900 sm:p-7"><PostRequestForm onSubmit={addRequest} /></div>
              </>
            )
          ) : (
            <RequestsBoard requests={requests} onToggleStatus={toggleStatus} onRemoveRequest={removeRequest} onReport={(targetName) => setReportTarget(targetName)} workers={workers} onAddWorker={addWorker} highlightId={highlightId} onGoToPost={() => navigateLocalView('post')} />
          )}
        </main>

        <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400 transition-colors dark:border-slate-800 dark:text-slate-500">JobDrop · LocalBridge for quick jobs and JobAlert for employment</footer>
      </div>

      {reportTarget !== null && <ReportModal targetName={reportTarget} onClose={() => setReportTarget(null)} onSubmit={addReport} />}
    </div>
  );
}
