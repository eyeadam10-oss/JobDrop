import type { ReactNode } from 'react';
import { BriefcaseBusiness, ClipboardList, LogIn, LogOut, Megaphone, Menu, Moon, Settings, ShieldCheck, Sun, UserPlus, X, type LucideIcon } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canViewPage } from '@/auth/permissions';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { ROLE_LABELS } from '@/constants';
import { cx } from '@/lib/utils';
import type { Page, Profile, Theme } from '@/types';

type CountKey = 'requests' | 'adverts';

interface NavItem {
  page: Page;
  label: string;
  icon: LucideIcon;
  count?: CountKey;
}

interface NavGroup {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  items: NavItem[];
}

const MAIN_GROUPS: NavGroup[] = [
  {
    title: 'LocalBridge',
    subtitle: 'Quick Jobs',
    icon: Megaphone,
    items: [
      { page: 'local-board', label: 'LocalBridge Dashboard', icon: ClipboardList, count: 'requests' },
      { page: 'local-post', label: 'Post a Quick Job', icon: Megaphone },
    ],
  },
  {
    title: 'JobAlert',
    subtitle: 'Employment & Hiring',
    icon: BriefcaseBusiness,
    items: [
      { page: 'jobs-dashboard', label: 'JobAlert Dashboard', icon: BriefcaseBusiness, count: 'adverts' },
      { page: 'jobs-advertise', label: 'Advertise a Job', icon: Megaphone },
    ],
  },
];

const SYSTEM_ITEMS: NavItem[] = [
  { page: 'settings', label: 'Settings', icon: Settings },
  { page: 'admin', label: 'Admin Control', icon: ShieldCheck },
];

const ALL_ITEMS = [...MAIN_GROUPS.flatMap((group) => group.items), ...SYSTEM_ITEMS];

interface Props {
  page: Page;
  counts: Record<CountKey, number>;
  theme: Theme;
  mobileOpen: boolean;
  onNavigate: (page: Page) => void;
  onThemeToggle: () => void;
  onMobileToggle: () => void;
  onMobileClose: () => void;
  onSignOut: () => void;
}

/** Fixed sidebar on desktop; a top bar with a slide-in drawer on mobile. Shows only the pages the visitor may open. */
export default function AppSidebar({ page, counts, theme, mobileOpen, onNavigate, onThemeToggle, onMobileToggle, onMobileClose, onSignOut }: Props) {
  const { ready, signedIn, profile, openAuth } = useAuth();
  const currentLabel = ALL_ITEMS.find((item) => item.page === page)?.label ?? '';
  const panelProps = { page, counts, theme, profile, ready, signedIn, onThemeToggle, onOpenAuth: openAuth, onSignOut };

  return (
    <>
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
        <Brand compact />
        <div className="flex items-center gap-2">
          <span className="hidden text-sm font-semibold text-slate-600 dark:text-slate-300 sm:inline">{currentLabel}</span>
          {ready && !signedIn && (
            <button type="button" onClick={() => openAuth('login')} className={cx(primaryButtonClass, 'px-3 py-1.5 text-xs')}>
              <LogIn className="h-3.5 w-3.5" /> Log in
            </button>
          )}
          <button
            type="button"
            onClick={onMobileToggle}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <SidebarPanel {...panelProps} onSelect={onNavigate} />
      </aside>

      {mobileOpen && (
        <>
          <button type="button" aria-label="Close navigation menu" onClick={onMobileClose} className="fixed inset-0 z-20 bg-slate-950/50 lg:hidden" />
          <aside className="fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 lg:hidden">
            <SidebarPanel
              {...panelProps}
              onSelect={(next) => {
                onNavigate(next);
                onMobileClose();
              }}
              onOpenAuth={(mode) => {
                openAuth(mode);
                onMobileClose();
              }}
              onSignOut={() => {
                onSignOut();
                onMobileClose();
              }}
            />
          </aside>
        </>
      )}
    </>
  );
}

interface PanelProps {
  page: Page;
  counts: Record<CountKey, number>;
  theme: Theme;
  profile: Profile | null;
  ready: boolean;
  signedIn: boolean;
  onSelect: (page: Page) => void;
  onThemeToggle: () => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onSignOut: () => void;
}

function SidebarPanel({ page, counts, theme, profile, ready, signedIn, onSelect, onThemeToggle, onOpenAuth, onSignOut }: PanelProps) {
  const visible = (item: NavItem) => canViewPage(item.page, profile);
  const groups = MAIN_GROUPS.map((group) => ({ ...group, items: group.items.filter(visible) })).filter((group) => group.items.length > 0);
  const systemItems = SYSTEM_ITEMS.filter(visible);

  const renderItem = (item: NavItem) => (
    <SidebarLink key={item.page} active={page === item.page} onClick={() => onSelect(item.page)} icon={<item.icon className="h-4 w-4" />}>
      <span>{item.label}</span>
      {item.count && <CountBadge count={counts[item.count]} />}
    </SidebarLink>
  );

  return (
    <div className="flex h-full flex-col p-5">
      <Brand />

      <nav className="mt-10 flex-1 space-y-8 overflow-y-auto" aria-label="Sidebar navigation">
        <div>
          <SectionLabel>Main Categories</SectionLabel>
          <div className="space-y-6">
            {groups.map((group) => (
              <div key={group.title}>
                <div className="flex items-center gap-2 px-3 text-sm font-bold text-slate-900 dark:text-white">
                  <group.icon className="h-4 w-4 text-teal-700 dark:text-teal-400" />
                  <span>{group.title}</span>
                </div>
                <p className="mt-1 px-9 text-[11px] font-medium text-slate-400 dark:text-slate-500">{group.subtitle}</p>
                <div className="mt-2 space-y-1">{group.items.map(renderItem)}</div>
              </div>
            ))}
          </div>
        </div>

        {systemItems.length > 0 && (
          <div>
            <SectionLabel>System</SectionLabel>
            <div className="space-y-1">{systemItems.map(renderItem)}</div>
          </div>
        )}
      </nav>

      {ready && (
        <div className="border-t border-slate-200 py-4 dark:border-slate-800">
          {profile ? (
            <div className="px-3">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{profile.fullName}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {ROLE_LABELS[profile.role]}
                {profile.isAdmin && ' · Admin'}
              </p>
            </div>
          ) : (
            <p className="px-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {signedIn ? 'Your account details are not available.' : 'Log in to post, pick up or apply for jobs.'}
            </p>
          )}
          <div className="mt-3 grid gap-2">
            {signedIn ? (
              <button type="button" onClick={onSignOut} className={cx(secondaryButtonClass, 'px-3 py-2 text-sm')}>
                <LogOut className="h-4 w-4" /> Log out
              </button>
            ) : (
              <>
                <button type="button" onClick={() => onOpenAuth('login')} className={cx(primaryButtonClass, 'px-3 py-2 text-sm')}>
                  <LogIn className="h-4 w-4" /> Log in
                </button>
                <button type="button" onClick={() => onOpenAuth('signup')} className={cx(secondaryButtonClass, 'px-3 py-2 text-sm')}>
                  <UserPlus className="h-4 w-4" /> Create account
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
        <button
          type="button"
          onClick={onThemeToggle}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-teal-700 dark:text-teal-400" />}
          {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        </button>
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="mb-4 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400 dark:text-slate-500">{children}</p>;
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cx('flex items-center gap-3', !compact && 'px-3')}>
      <img
        src="/JobDrop_Map_Pin_Logo.png"
        alt="JobDrop logo"
        className={cx(compact ? 'h-9 w-9' : 'h-11 w-11', 'rounded-xl object-cover shadow-sm ring-1 ring-slate-200 dark:ring-slate-700')}
      />
      <div>
        <p className={cx(compact ? 'text-base' : 'text-lg', 'font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white')}>JobDrop</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Local work, connected</p>
      </div>
    </div>
  );
}

function SidebarLink({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition',
        active
          ? 'bg-teal-50 text-teal-800 ring-1 ring-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
      )}
    >
      <span className={active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'}>{icon}</span>
      <span className="flex min-w-0 flex-1 items-center justify-between gap-2">{children}</span>
    </button>
  );
}

function CountBadge({ count }: { count: number }) {
  return (
    <span
      className={cx(
        'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
        count > 0 ? 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950' : 'bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400',
      )}
    >
      {count}
    </span>
  );
}
