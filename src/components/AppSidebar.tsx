import { BriefcaseBusiness, ClipboardList, Menu, Megaphone, Moon, Settings, ShieldCheck, Sun, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { JobView, SystemPage } from '../types';

type Category = 'local' | 'jobs';
type LocalView = 'post' | 'board';

interface Props {
  category: Category;
  localView: LocalView;
  jobView: JobView;
  systemPage: SystemPage | null;
  requestCount: number;
  advertCount: number;
  theme: 'light' | 'dark';
  mobileOpen: boolean;
  onCategoryChange: (category: Category) => void;
  onLocalViewChange: (view: LocalView) => void;
  onJobViewChange: (view: JobView) => void;
  onSystemPageChange: (page: SystemPage) => void;
  onThemeToggle: () => void;
  onMobileToggle: () => void;
  onMobileClose: () => void;
}

export default function AppSidebar({
  category,
  localView,
  jobView,
  systemPage,
  requestCount,
  advertCount,
  theme,
  mobileOpen,
  onCategoryChange,
  onLocalViewChange,
  onJobViewChange,
  onSystemPageChange,
  onThemeToggle,
  onMobileToggle,
  onMobileClose,
}: Props) {
  const currentLabel = systemPage === 'settings'
    ? 'Settings'
    : systemPage === 'admin'
      ? 'Admin Control'
      : category === 'local'
        ? localView === 'board' ? 'LocalBridge Dashboard' : 'Post a Quick Job'
        : jobView === 'dashboard' ? 'JobAlert Dashboard' : 'Advertise a Job';

  return (
    <>
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
        <Brand compact />
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">{currentLabel}</span>
          <button type="button" onClick={onMobileToggle} aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'} className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && <button type="button" aria-label="Close navigation menu" onClick={onMobileClose} className="fixed inset-0 z-20 bg-slate-950/50 lg:hidden" />}

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <SidebarPanel {...{ category, localView, jobView, systemPage, requestCount, advertCount, theme, onCategoryChange, onLocalViewChange, onJobViewChange, onSystemPageChange, onThemeToggle }} />
      </aside>

      {mobileOpen && (
        <aside className="fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 lg:hidden">
          <SidebarPanel {...{ category, localView, jobView, systemPage, requestCount, advertCount, theme, onCategoryChange, onLocalViewChange, onJobViewChange, onSystemPageChange, onThemeToggle }} onNavigate={onMobileClose} />
        </aside>
      )}
    </>
  );
}

interface PanelProps {
  category: Category;
  localView: LocalView;
  jobView: JobView;
  systemPage: SystemPage | null;
  requestCount: number;
  advertCount: number;
  theme: 'light' | 'dark';
  onCategoryChange: (category: Category) => void;
  onLocalViewChange: (view: LocalView) => void;
  onJobViewChange: (view: JobView) => void;
  onSystemPageChange: (page: SystemPage) => void;
  onThemeToggle: () => void;
  onNavigate?: () => void;
}

function SidebarPanel({
  category,
  localView,
  jobView,
  systemPage,
  requestCount,
  advertCount,
  theme,
  onCategoryChange,
  onLocalViewChange,
  onJobViewChange,
  onSystemPageChange,
  onThemeToggle,
  onNavigate,
}: PanelProps) {
  const selectLocal = (view: LocalView) => {
    onCategoryChange('local');
    onLocalViewChange(view);
    onNavigate?.();
  };

  const selectJobs = (view: JobView) => {
    onCategoryChange('jobs');
    onJobViewChange(view);
    onNavigate?.();
  };

  const selectSystem = (page: SystemPage) => {
    onSystemPageChange(page);
    onNavigate?.();
  };

  return (
    <div className="flex h-full flex-col p-5">
      <Brand />

      <nav className="mt-10 flex-1 space-y-8" aria-label="Sidebar navigation">
        <div>
          <p className="mb-4 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">Main Categories</p>
          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-2 px-3 text-sm font-bold text-slate-900 dark:text-white">
                <Megaphone className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                <span>LocalBridge</span>
              </div>
              <p className="mt-1 px-9 text-[11px] font-medium text-slate-400 dark:text-slate-500">Quick Jobs</p>
              <div className="mt-2 space-y-1">
                <SidebarLink active={category === 'local' && localView === 'board'} onClick={() => selectLocal('board')} icon={<ClipboardList className="h-4 w-4" />}>
                  <span>LocalBridge Dashboard</span>
                  <CountBadge count={requestCount} />
                </SidebarLink>
                <SidebarLink active={category === 'local' && localView === 'post'} onClick={() => selectLocal('post')} icon={<Megaphone className="h-4 w-4" />}>
                  Post a Quick Job
                </SidebarLink>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 px-3 text-sm font-bold text-slate-900 dark:text-white">
                <BriefcaseBusiness className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                <span>JobAlert</span>
              </div>
              <p className="mt-1 px-9 text-[11px] font-medium text-slate-400 dark:text-slate-500">Employment &amp; Hiring</p>
              <div className="mt-2 space-y-1">
                <SidebarLink active={category === 'jobs' && jobView === 'dashboard'} onClick={() => selectJobs('dashboard')} icon={<BriefcaseBusiness className="h-4 w-4" />}>
                  <span>JobAlert Dashboard</span>
                  <CountBadge count={advertCount} />
                </SidebarLink>
                <SidebarLink active={category === 'jobs' && jobView === 'advertise'} onClick={() => selectJobs('advertise')} icon={<Megaphone className="h-4 w-4" />}>
                  Advertise a Job
                </SidebarLink>
              </div>
            </div>
          </div>
        </div>

        <div>
          <p className="mb-4 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">System</p>
          <div className="space-y-1">
            <SidebarLink active={systemPage === 'settings'} onClick={() => selectSystem('settings')} icon={<Settings className="h-4 w-4" />}>
              Settings
            </SidebarLink>
            <SidebarLink active={systemPage === 'admin'} onClick={() => selectSystem('admin')} icon={<ShieldCheck className="h-4 w-4" />}>
              Admin Control
            </SidebarLink>
          </div>
        </div>
      </nav>

      <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
        <button type="button" onClick={onThemeToggle} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white">
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-teal-700 dark:text-teal-400" />}
          {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        </button>
      </div>
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex items-center gap-3 ${compact ? '' : 'px-3'}`}>
      <img src="/JobDrop_Map_Pin_Logo.png" alt="JobDrop logo" className={`${compact ? 'h-9 w-9' : 'h-11 w-11'} rounded-xl object-cover shadow-sm ring-1 ring-slate-200 dark:ring-slate-700`} />
      <div>
        <p className={`${compact ? 'text-base' : 'text-lg'} font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white`}>JobDrop</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Local work, connected</p>
      </div>
    </div>
  );
}

function SidebarLink({ active = false, onClick, icon, children }: { active?: boolean; onClick?: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${active ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'}`}>
      <span className={active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'}>{icon}</span>
      <span className="flex min-w-0 flex-1 items-center justify-between gap-2">{children}</span>
    </button>
  );
}

function CountBadge({ count }: { count: number }) {
  return <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${count > 0 ? 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950' : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400'}`}>{count}</span>;
}
