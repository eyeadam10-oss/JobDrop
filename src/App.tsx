import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, X } from 'lucide-react';
import AuthModal from '@/auth/AuthModal';
import { useAuth } from '@/auth/authContext';
import { canViewPage } from '@/auth/permissions';
import AppSidebar from '@/components/layout/AppSidebar';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, primaryButtonClass } from '@/components/ui/styles';
import AdminControl from '@/features/admin/AdminControl';
import StaffLogin from '@/features/admin/StaffLogin';
import ChatPage from '@/features/chat/ChatPage';
import CommunityPage from '@/features/community/CommunityPage';
import HomePage from '@/features/home/HomePage';
import JobAdverts from '@/features/jobs/JobAdverts';
import ConfirmationCard from '@/features/local/ConfirmationCard';
import PostRequestForm from '@/features/local/PostRequestForm';
import RequestsBoard from '@/features/local/RequestsBoard';
import ReportModal from '@/features/report/ReportModal';
import SettingsPage from '@/features/settings/SettingsPage';
import { STAFF_PATH } from '@/constants';
import { useAppData } from '@/hooks/useAppData';
import { useChats } from '@/hooks/useChats';
import { usePaymentSettings } from '@/hooks/usePaymentSettings';
import { postingFee } from '@/lib/payments';
import { cx, errorMessage, scrollToTop } from '@/lib/utils';
import type { NewServiceRequest, Page, Profile, ServiceRequest, Trade } from '@/types';

/** True when the site was opened at the staff address, e.g. jobdrop.example/admin. */
const openedAtStaffPath = () => window.location.pathname.replace(/\/+$/, '').toLowerCase() === STAFF_PATH;

/** Where someone lands when they have not picked a page: staff in Admin Control, members on JobAlert. */
function landingPage(signedIn: boolean, profile: Profile | null): Page {
  if (profile?.isAdmin) return 'admin';
  return signedIn ? 'jobs-dashboard' : 'home';
}

export default function App() {
  const auth = useAuth();
  const data = useAppData(auth.profile, auth.ready);
  const chats = useChats(auth.profile);
  const payments = usePaymentSettings();
  /** Chat to open when going to the Chat page, e.g. after picking up a job. */
  const [chatTarget, setChatTarget] = useState<string | null>(null);

  /** The page asked for, or null to pick automatically (see landingPage). */
  const [requestedPage, setRequestedPage] = useState<Page | null>(() => (openedAtStaffPath() ? 'admin' : null));
  /** Filters handed to a board when it is opened from the front page. */
  const [boardTrade, setBoardTrade] = useState<Trade | 'All'>('All');
  const [jobSearch, setJobSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lastPosted, setLastPosted] = useState<ServiceRequest | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  /** Name to pre-fill in the report form; null while the form is closed. */
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  /** Error from a button action (remove, change status…), shown above the page. */
  const [notice, setNotice] = useState('');

  const automaticPage = landingPage(auth.signedIn, auth.profile);

  // Decide the first page once the saved login has been checked, then keep it, so logging in
  // from the front page (e.g. to leave a review) does not jump somewhere else.
  useEffect(() => {
    if (auth.ready && requestedPage === null) setRequestedPage(landingPage(auth.signedIn, auth.profile));
  }, [auth.ready, auth.signedIn, auth.profile, requestedPage]);

  const wanted = requestedPage ?? automaticPage;
  /** Admin Control was asked for by someone without staff access: show the staff login instead. */
  const staffGate = wanted === 'admin' && !auth.profile?.isAdmin;
  // A page the visitor may not open (e.g. after logging out) falls back to the automatic one.
  const page = canViewPage(wanted, auth.profile) ? wanted : automaticPage;
  const atStaffAddress = staffGate || page === 'admin';

  // Keep the address bar in step: /admin for the staff pages, the plain site address otherwise.
  useEffect(() => {
    const path = atStaffAddress ? STAFF_PATH : '/';
    if (window.location.pathname !== path) window.history.replaceState(null, '', path + window.location.search);
  }, [atStaffAddress]);

  const navigate = (next: Page) => {
    setRequestedPage(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0 });
  };

  const openTrade = (trade: Trade) => {
    setBoardTrade(trade);
    navigate('local-board');
  };

  const searchJobs = (query: string) => {
    setJobSearch(query);
    navigate('jobs-dashboard');
  };

  // Opening a page from the menu starts without the front page's filters or a chosen chat.
  const navigateFromMenu = (next: Page) => {
    setBoardTrade('All');
    setJobSearch('');
    setChatTarget(null);
    navigate(next);
  };

  const openChat = (conversationId: string) => {
    setChatTarget(conversationId);
    navigate('chat');
  };

  const pickUpJob = async (requestId: string, amount: number | null, note: string) => {
    const conversationId = await chats.pickUpJob(requestId, amount, note);
    void data.refreshRequest(requestId);
    openChat(conversationId);
  };

  // When one of my chats changes status (picked up, agreed, withdrawn…), its quick job's status
  // may have changed too, so reload that job for the LocalBridge Dashboard.
  const { refreshRequest } = data;
  /** Each chat's status when the list last changed; null until the first list has loaded. */
  const chatStatuses = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    if (!chats.loaded) {
      chatStatuses.current = null;
      return;
    }
    const previous = chatStatuses.current;
    if (previous) {
      for (const conversation of chats.conversations) {
        if (conversation.requestId && previous.get(conversation.id) !== conversation.status) void refreshRequest(conversation.requestId);
      }
    }
    chatStatuses.current = new Map(chats.conversations.map((conversation) => [conversation.id, conversation.status]));
  }, [chats.loaded, chats.conversations, refreshRequest]);

  // Show unread chats in the browser tab, e.g. "(2) JobDrop".
  const baseTitle = useRef(document.title.replace(/^\(\d+\)\s*/, ''));
  useEffect(() => {
    document.title = chats.unreadCount > 0 ? `(${chats.unreadCount}) ${baseTitle.current}` : baseTitle.current;
  }, [chats.unreadCount]);

  const runAction = (action: Promise<unknown>) => {
    setNotice('');
    action.catch((error: unknown) => setNotice(errorMessage(error)));
  };

  const openReport = (targetName = '') => setReportTarget(targetName);

  const signOutTo = (next: Page) => {
    setRequestedPage(next);
    setLastPosted(null);
    runAction(auth.signOut());
  };
  const signOut = () => signOutTo('home');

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
    setBoardTrade('All');
    navigate('local-board');
  };

  const renderPage = () => {
    if (!auth.ready || data.loading) {
      return (
        <p className="flex items-center justify-center gap-2 py-24 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading…
        </p>
      );
    }

    if (data.loadError) {
      return (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-500/30 dark:bg-red-500/10">
          <AlertTriangle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <h1 className="mt-3 text-lg font-bold text-ink-900 dark:text-white">JobDrop couldn't load the jobs</h1>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-600 dark:text-ink-300">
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
              <PostRequestForm fee={postingFee(payments.settings, 'quickJob')} onSubmit={postRequest} />
            </div>
          </div>
        );

      case 'local-board':
        return (
          <RequestsBoard
            key={boardTrade}
            initialTrade={boardTrade}
            requests={data.requests}
            workers={data.workers}
            conversations={chats.conversations}
            highlightId={highlightId}
            onPickUp={pickUpJob}
            onOpenChat={openChat}
            onRemoveRequest={(id) => runAction(removeRequest(id))}
            onReport={openReport}
            onAddWorker={data.addWorker}
            onGoToPost={() => navigate('local-post')}
          />
        );

      case 'jobs-dashboard':
      case 'jobs-advertise':
        return (
          <JobAdverts
            key={jobSearch}
            initialSearch={jobSearch}
            adverts={data.adverts}
            view={page === 'jobs-dashboard' ? 'dashboard' : 'advertise'}
            onViewChange={(view) => setRequestedPage(view === 'dashboard' ? 'jobs-dashboard' : 'jobs-advertise')}
            postingFee={postingFee(payments.settings, 'jobAdvert')}
            onAddAdvert={data.addAdvert}
            onRemoveAdvert={(id) => runAction(data.removeAdvert(id))}
            onApply={data.addApplication}
            onReport={openReport}
          />
        );

      case 'chat':
        return (
          <ChatPage
            key={chatTarget ?? 'chats'}
            chats={chats}
            requests={data.requests}
            initialConversationId={chatTarget}
            onOpenBoard={() => navigateFromMenu('local-board')}
            onReport={openReport}
            onJobChanged={(requestId) => void data.refreshRequest(requestId)}
          />
        );

      case 'community':
        return <CommunityPage onReport={openReport} />;

      case 'settings':
        return <SettingsPage onReport={() => openReport()} onSignOut={signOut} />;

      case 'admin':
        return (
          <AdminControl
            requests={data.requests}
            adverts={data.adverts}
            workers={data.workers}
            applications={data.applications}
            reports={data.reports}
            reviews={data.reviews}
            payments={payments}
            onUpdateReport={(id, status) => runAction(data.updateReportStatus(id, status))}
            onSetReviewApproved={(id, approved) => runAction(data.setReviewApproved(id, approved))}
            onRemoveReview={(id) => runAction(data.removeReview(id))}
            onReport={openReport}
          />
        );

      case 'home':
        return null; // Rendered full-width below, without the sidebar.
    }
  };

  const modals = (
    <>
      {reportTarget !== null && <ReportModal targetName={reportTarget} onClose={() => setReportTarget(null)} onSubmit={data.addReport} />}
      {auth.authPrompt && (
        <AuthModal
          key={`${auth.authPrompt.mode}-${auth.authPrompt.reason ?? ''}-${auth.authPrompt.role ?? ''}`}
          prompt={auth.authPrompt}
          onClose={auth.closeAuth}
        />
      )}
    </>
  );

  // Returning members should not see the front page (or the staff login) flash before their page.
  if (!auth.ready && (requestedPage === null || staffGate)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-50 dark:bg-ink-950">
        <Loader2 className="h-6 w-6 animate-spin text-accent-600 dark:text-accent-400" aria-label="Loading JobDrop" />
      </div>
    );
  }

  if (staffGate) {
    return (
      <>
        <StaffLogin onLeave={() => navigateFromMenu('home')} onSignOut={() => signOutTo('admin')} />
        {modals}
      </>
    );
  }

  if (page === 'home') {
    return (
      <div className="min-h-screen bg-ink-50 text-ink-900 antialiased dark:bg-ink-950 dark:text-ink-100">
        <HomePage
          requests={data.requests}
          adverts={data.adverts}
          loading={!auth.ready || data.loading}
          onNavigate={navigateFromMenu}
          onOpenTrade={openTrade}
          onSearchJobs={searchJobs}
        />
        {modals}
      </div>
    );
  }

  return (
    <div className="app-backdrop min-h-screen bg-ink-50 text-ink-900 antialiased transition-colors dark:bg-ink-950 dark:text-ink-100">
      <AppSidebar
        page={page}
        counts={{ requests: data.requests.length, adverts: data.adverts.length, unread: chats.unreadCount }}
        mobileOpen={mobileMenuOpen}
        onNavigate={navigateFromMenu}
        onMobileToggle={() => setMobileMenuOpen((open) => !open)}
        onMobileClose={() => setMobileMenuOpen(false)}
        onSignOut={signOut}
      />

      <div className="min-w-0 lg:pl-64">
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
          {auth.profileError && <Banner tone="amber" message={auth.profileError} />}
          {notice && <Banner tone="red" message={notice} onDismiss={() => setNotice('')} />}
          {renderPage()}
        </main>
        <footer className="border-t border-ink-200 py-6 text-center text-xs text-ink-400 transition-colors dark:border-ink-800 dark:text-ink-500">
          <button type="button" onClick={() => navigateFromMenu('home')} className="hover:text-accent-700 dark:hover:text-accent-400">
            JobDrop
          </button>{' '}
          · LocalBridge for quick jobs and JobAlert for employment
        </footer>
      </div>

      {modals}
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
