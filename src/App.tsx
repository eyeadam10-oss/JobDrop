import { useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, X } from 'lucide-react';
import AuthModal from '@/auth/AuthModal';
import { useAuth } from '@/auth/authContext';
import { canViewPage } from '@/auth/permissions';
import AppSidebar from '@/components/layout/AppSidebar';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, primaryButtonClass } from '@/components/ui/styles';
import AdminControl from '@/features/admin/AdminControl';
import JobAdverts from '@/features/jobs/JobAdverts';
import ConfirmationCard from '@/features/local/ConfirmationCard';
import PostRequestForm from '@/features/local/PostRequestForm';
import RequestsBoard from '@/features/local/RequestsBoard';
import ReportModal from '@/features/report/ReportModal';
import SettingsPage from '@/features/settings/SettingsPage';
import { useAppData } from '@/hooks/useAppData';
import { useTheme } from '@/hooks/useTheme';
import { cx, errorMessage, scrollToTop } from '@/lib/utils';
import type { NewServiceRequest, Page, ServiceRequest } from '@/types';

/** Visitors land here first. */
const HOME_PAGE: Page = 'jobs-dashboard';

export default function App() {
  const auth = useAuth();
  const data = useAppData(auth.profile, auth.ready);
  const { theme, toggleTheme } = useTheme();

  const [requestedPage, setRequestedPage] = useState<Page>(HOME_PAGE);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lastPosted, setLastPosted] = useState<ServiceRequest | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  /** Name to pre-fill in the report form; null while the form is closed. */
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  /** Error from a button action (remove, change status…), shown above the page. */
  const [notice, setNotice] = useState('');

  // A page the visitor may not open (e.g. after logging out) falls back to the home page.
  const page = canViewPage(requestedPage, auth.profile) ? requestedPage : HOME_PAGE;

  const runAction = (action: Promise<unknown>) => {
    setNotice('');
    action.catch((error: unknown) => setNotice(errorMessage(error)));
  };

  const openReport = (targetName = '') => setReportTarget(targetName);

  const signOut = () => {
    setRequestedPage(HOME_PAGE);
    setLastPosted(null);
    runAction(auth.signOut());
  };

  const postRequest = async (input: NewServiceRequest) => {
    setLastPosted(await data.addRequest(input));
    scrollToTop();
  };

  const removeRequest = async (id: string) => {
    await data.removeRequest(id);
    setHighlightId((current) => (current === id ? null : current));
  };

  const showOnBoard = (id: string) => {
    setHighlightId(id);
    setRequestedPage('local-board');
    scrollToTop();
  };

  const renderPage = () => {
    if (!auth.ready || data.loading) {
      return (
        <p className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading…
        </p>
      );
    }

    if (data.loadError) {
      return (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-500/30 dark:bg-red-500/10">
          <AlertTriangle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <h1 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">JobDrop couldn't load the jobs</h1>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-300">
            Check your internet connection and try again. If this keeps happening, the database may not be set up yet ({data.loadError}).
          </p>
          <button type="button" onClick={data.reload} className={cx(primaryButtonClass, 'mt-5 px-5 py-2.5 text-sm')}>
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
        </div>
      );
    }

    switch (page) {
      case 'local-post':
        return lastPosted ? (
          <ConfirmationCard request={lastPosted} onViewBoard={() => showOnBoard(lastPosted.id)} onPostAnother={() => setLastPosted(null)} />
        ) : (
          <div className="space-y-6">
            <PageHeader eyebrow="LocalBridge" title="Post a Request" description="Tell us what you need — local pros can see it and pick it up." />
            <div className={cx(cardClass, 'p-5 sm:p-7')}>
              <PostRequestForm onSubmit={postRequest} />
            </div>
          </div>
        );

      case 'local-board':
        return (
          <RequestsBoard
            requests={data.requests}
            workers={data.workers}
            highlightId={highlightId}
            onAdvanceStatus={(id) => runAction(data.advanceRequestStatus(id))}
            onRemoveRequest={(id) => runAction(removeRequest(id))}
            onReport={openReport}
            onAddWorker={data.addWorker}
            onGoToPost={() => setRequestedPage('local-post')}
          />
        );

      case 'jobs-dashboard':
      case 'jobs-advertise':
        return (
          <JobAdverts
            adverts={data.adverts}
            view={page === 'jobs-dashboard' ? 'dashboard' : 'advertise'}
            onViewChange={(view) => setRequestedPage(view === 'dashboard' ? 'jobs-dashboard' : 'jobs-advertise')}
            onAddAdvert={data.addAdvert}
            onRemoveAdvert={(id) => runAction(data.removeAdvert(id))}
            onApply={data.addApplication}
            onReport={openReport}
          />
        );

      case 'settings':
        return <SettingsPage theme={theme} onThemeToggle={toggleTheme} onReport={() => openReport()} onSignOut={signOut} />;

      case 'admin':
        return (
          <AdminControl
            requests={data.requests}
            adverts={data.adverts}
            workers={data.workers}
            applications={data.applications}
            reports={data.reports}
            reviews={data.reviews}
            onUpdateReport={(id, status) => runAction(data.updateReportStatus(id, status))}
            onRemoveReview={(id) => runAction(data.removeReview(id))}
            onReport={openReport}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased transition-colors dark:bg-slate-950 dark:text-slate-100">
      <AppSidebar
        page={page}
        counts={{ requests: data.requests.length, adverts: data.adverts.length }}
        theme={theme}
        mobileOpen={mobileMenuOpen}
        onNavigate={setRequestedPage}
        onThemeToggle={toggleTheme}
        onMobileToggle={() => setMobileMenuOpen((open) => !open)}
        onMobileClose={() => setMobileMenuOpen(false)}
        onSignOut={signOut}
      />

      <div className="min-w-0 lg:pl-64">
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
          {auth.profileError && <Banner tone="amber" message={auth.profileError} />}
          {notice && <Banner tone="red" message={notice} onDismiss={() => setNotice('')} />}
          {renderPage()}
        </main>
        <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400 transition-colors dark:border-slate-800 dark:text-slate-500">
          JobDrop · LocalBridge for quick jobs and JobAlert for employment
        </footer>
      </div>

      {reportTarget !== null && <ReportModal targetName={reportTarget} onClose={() => setReportTarget(null)} onSubmit={data.addReport} />}
      {auth.authPrompt && <AuthModal key={`${auth.authPrompt.mode}-${auth.authPrompt.reason ?? ''}`} prompt={auth.authPrompt} onClose={auth.closeAuth} />}
    </div>
  );
}

function Banner({ tone, message, onDismiss }: { tone: 'red' | 'amber'; message: string; onDismiss?: () => void }) {
  return (
    <div
      role="alert"
      className={cx(
        'mb-6 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium',
        tone === 'red'
          ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300'
          : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
      )}
    >
      <span className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        {message}
      </span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
