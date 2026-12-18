import type { ReactNode } from 'react';
import {
  BriefcaseBusiness,
  ClipboardList,
  House,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  MessagesSquare,
  Settings,
  ShieldCheck,
  UserPlus,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canViewPage } from '@/auth/permissions';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { ROLE_LABELS } from '@/constants';
import { cx } from '@/lib/utils';
import { ThemePicker } from '@/theme/ThemePicker';
import type { Page, Profile } from '@/types';

type CountKey = 'requests' | 'adverts' | 'unread';

interface NavItem {
  page: Page;
  label: string;
  icon: LucideIcon;
  count?: CountKey;
  /** Show the count only when there is something new, as an alert. */
  alertOnly?: boolean;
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
  {
    title: 'Communication',
    subtitle: 'Chat & Community',
    icon: MessagesSquare,
    items: [
      { page: 'chat', label: 'Chat', icon: MessageCircle, count: 'unread', alertOnly: true },
      { page: 'community', label: 'Community', icon: UsersRound },
    ],
  },
];

const SYSTEM_ITEMS: NavItem[] = [
  { page: 'settings', label: 'Settings', icon: Settings },
  { page: 'admin', label: 'Admin Control', icon: ShieldCheck },
];

const HOME_ITEM: NavItem = { page: 'home', label: 'Home', icon: House };

const ALL_ITEMS = [HOME_ITEM, ...MAIN_GROUPS.flatMap((group) => group.items), ...SYSTEM_ITEMS];

interface Props {
  page: Page;
  counts: Record<CountKey, number>;
  mobileOpen: boolean;
  onNavigate: (page: Page) => void;
  onMobileToggle: () => void;
  onMobileClose: () => void;
  onSignOut: () => void;
}

/** Fixed sidebar on desktop; a top bar with a slide-in drawer on mobile. Shows only the pages the visitor may open. */
export default function AppSidebar({ page, counts, mobileOpen, onNavigate, onMobileToggle, onMobileClose, onSignOut }: Props) {
  const { ready, signedIn, profile, openAuth } = useAuth();
  const currentLabel = ALL_ITEMS.find((item) => item.page === page)?.label ?? '';
  const panelProps = { page, counts, profile, ready, signedIn, onOpenAuth: openAuth, onSignOut };

  return (
    <>
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-ink-200 bg-white/90 px-4 py-3 backdrop-blur-lg dark:border-ink-800 dark:bg-ink-900/90 lg:hidden">
        <button type="button" onClick={() => onNavigate('home')} aria-label="JobDrop home">
          <Brand compact />
        </button>
        <div className="flex items-center gap-2">
          <span className="hidden text-sm font-semibold text-ink-600 dark:text-ink-300 md:inline">{currentLabel}</span>
          <ThemePicker />
          {ready && !signedIn && (
            <button type="button" onClick={() => openAuth('login')} className={cx(primaryButtonClass, 'px-3 py-1.5 text-xs')}>
              <LogIn className="h-3.5 w-3.5" /> Log in
            </button>
          )}
          <button
            type="button"
            onClick={onMobileToggle}
            aria-label={mobileOpen ? 'Close navigation menu' : counts.unread > 0 ? 'Open navigation menu (new messages)' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="relative rounded-lg p-2 text-ink-600 transition hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            {!mobileOpen && counts.unread > 0 && (
              <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-accent-600 ring-2 ring-white dark:bg-accent-400 dark:ring-ink-900" />
            )}
          </button>
        </div>
      </div>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-ink-200 bg-white dark:border-ink-800 dark:bg-ink-900 lg:flex">
        <SidebarPanel {...panelProps} onSelect={onNavigate} />
      </aside>

      {mobileOpen && (
        <>
          <button type="button" aria-label="Close navigation menu" onClick={onMobileClose} className="fixed inset-0 z-20 bg-ink-950/50 lg:hidden" />
          <aside className="fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-ink-200 bg-white shadow-2xl dark:border-ink-800 dark:bg-ink-900 lg:hidden">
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
  profile: Profile | null;
  ready: boolean;
  signedIn: boolean;
  onSelect: (page: Page) => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onSignOut: () => void;
}

function SidebarPanel({ page, counts, profile, ready, signedIn, onSelect, onOpenAuth, onSignOut }: PanelProps) {
  const visible = (item: NavItem) => canViewPage(item.page, profile);
  const groups = MAIN_GROUPS.map((group) => ({ ...group, items: group.items.filter(visible) })).filter((group) => group.items.length > 0);
  const systemItems = SYSTEM_ITEMS.filter(visible);

  const renderItem = (item: NavItem) => (
    <SidebarLink key={item.page} active={page === item.page} onClick={() => onSelect(item.page)} icon={<item.icon className="h-4 w-4" />}>
      <span>{item.label}</span>
      {item.count && (!item.alertOnly || counts[item.count] > 0) && (
        <CountBadge count={counts[item.count]} label={item.alertOnly ? `${counts[item.count]} unread` : undefined} />
      )}
    </SidebarLink>
  );

  return (
    <div className="flex h-full flex-col p-5">
      <button type="button" onClick={() => onSelect('home')} className="text-left" aria-label="JobDrop home">
        <Brand />
      </button>

      <nav className="mt-8 flex-1 space-y-8 overflow-y-auto" aria-label="Sidebar navigation">
        <div className="space-y-1">{renderItem(HOME_ITEM)}</div>
        <div>
          <SectionLabel>Main Categories</SectionLabel>
          <div className="space-y-6">
            {groups.map((group) => (
              <div key={group.title}>
                <div className="flex items-center gap-2 px-3 text-sm font-bold text-ink-900 dark:text-white">
                  <group.icon className="h-4 w-4 text-accent-700 dark:text-accent-400" />
                  <span>{group.title}</span>
                </div>
                <p className="mt-1 px-9 text-[11px] font-medium text-ink-400 dark:text-ink-500">{group.subtitle}</p>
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
        <div className="border-t border-ink-200 py-4 dark:border-ink-800">
          {profile ? (
            <div className="px-3">
              <p className="truncate text-sm font-bold text-ink-900 dark:text-white">{profile.fullName}</p>
              <p className="text-xs text-ink-500 dark:text-ink-400">
                {ROLE_LABELS[profile.role]}
                {profile.isAdmin && ' · Admin'}
              </p>
            </div>
          ) : (
            <p className="px-3 text-xs leading-relaxed text-ink-500 dark:text-ink-400">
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

      <div className="border-t border-ink-200 pt-4 dark:border-ink-800">
        <ThemePicker variant="row" placement="top-start" />
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow mb-4 px-3 text-ink-400 dark:text-ink-500">{children}</p>;
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className={cx('flex items-center gap-3', !compact && 'px-3')}>
      <img
        src="/JobDrop_Map_Pin_Logo.png"
        alt=""
        className={cx(compact ? 'h-9 w-9' : 'h-11 w-11', 'rounded-xl object-cover shadow-sm ring-1 ring-ink-200 dark:ring-ink-700')}
      />
      <span>
        <span className={cx(compact ? 'text-base' : 'text-lg', 'block font-extrabold leading-tight tracking-tight text-ink-900 dark:text-white')}>JobDrop</span>
        <span className="block text-[11px] text-ink-500 dark:text-ink-400">Local work, connected</span>
      </span>
    </span>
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
          ? 'bg-accent-50 text-accent-800 ring-1 ring-accent-200 dark:bg-accent-500/15 dark:text-accent-300 dark:ring-accent-500/30'
          : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-white',
      )}
    >
      <span className={active ? 'text-accent-700 dark:text-accent-400' : 'text-ink-400 dark:text-ink-500'}>{icon}</span>
      <span className="flex min-w-0 flex-1 items-center justify-between gap-2">{children}</span>
    </button>
  );
}

function CountBadge({ count, label }: { count: number; label?: string }) {
  return (
    <span
      aria-label={label}
      className={cx(
        'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
        count > 0 ? 'bg-accent-600 text-white dark:bg-accent-500 dark:text-ink-950' : 'bg-ink-200 text-ink-500 dark:bg-ink-700 dark:text-ink-400',
      )}
    >
      {count}
    </span>
  );
}
