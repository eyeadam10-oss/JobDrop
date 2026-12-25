import { useState, type ReactNode } from 'react';
import {
  BriefcaseBusiness,
  ChevronRight,
  Hammer,
  House,
  LogIn,
  LogOut,
  Megaphone,
  Menu,
  MessagesSquare,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canViewPage } from '@/auth/permissions';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { ROLE_LABELS } from '@/constants';
import { useSiteSections, type SiteSection } from '@/features/sections/siteSections';
import { cx } from '@/lib/utils';
import { ThemePicker } from '@/theme/ThemePicker';
import type { Page, Profile } from '@/types';

type CountKey = 'requests' | 'adverts' | 'listings' | 'products' | 'basket' | 'unread' | 'groups';

interface NavItem {
  page: Page;
  label: string;
  icon: LucideIcon;
}

interface SubItem {
  page: Page;
  label: string;
  /** Small second line under the label. */
  hint: string;
  count?: CountKey;
  /** Show the count only when there is something new, as an alert. */
  alertOnly?: boolean;
  /** What the alert count means, for screen readers: "unread" unless given. */
  alertLabel?: string;
}

interface NavGroup {
  id: string;
  title: string;
  icon: LucideIcon;
  items: SubItem[];
  /** The part of the site the team can hide (Admin Control → Site sections): then only the team sees this group. */
  section?: SiteSection;
}

const MAIN_GROUPS: NavGroup[] = [
  {
    id: 'quick-jobs',
    title: 'Quick Jobs',
    icon: Megaphone,
    section: 'quick',
    items: [
      { page: 'local-board', label: 'Dashboard', hint: 'Find jobs to pick up', count: 'requests' },
      { page: 'local-post', label: 'Post a Quick Job', hint: 'Get help from local pros' },
      { page: 'my-quick-jobs', label: 'My Quick Jobs', hint: 'Your jobs and edits' },
      { page: 'workers', label: 'Find a worker', hint: 'Local pros and their work' },
    ],
  },
  {
    id: 'job-adverts',
    title: 'Job Adverts',
    icon: BriefcaseBusiness,
    items: [
      { page: 'jobs-dashboard', label: 'Dashboard', hint: 'Browse and apply', count: 'adverts' },
      { page: 'jobs-advertise', label: 'Advertise a Job', hint: 'Find staff to hire' },
      { page: 'my-adverts', label: 'My Adverts', hint: 'Edits and applicants' },
    ],
  },
  {
    id: 'marketplace',
    title: 'Marketplace',
    icon: Store,
    items: [
      { page: 'market', label: 'Market', hint: 'Browse items for sale', count: 'listings' },
      { page: 'market-sell', label: 'Sell an item', hint: '£1 to list · no commission' },
      { page: 'my-listings', label: 'My Listings', hint: 'Drafts, edits and sold' },
    ],
  },
  {
    id: 'shop',
    title: 'JobDrop Shop',
    icon: ShoppingBag,
    items: [
      { page: 'shop', label: 'Shop', hint: 'New and used work gear', count: 'products' },
      { page: 'shop-basket', label: 'Basket', hint: 'Pay securely by card', count: 'basket', alertOnly: true, alertLabel: 'in your basket' },
      { page: 'my-orders', label: 'My Orders', hint: 'Track what you bought' },
    ],
  },
  {
    id: 'build',
    title: 'JobDrop Build',
    icon: Hammer,
    section: 'build',
    items: [
      { page: 'build', label: 'What we build', hint: 'Websites, tools and spreadsheets' },
      { page: 'build-ready', label: 'Ready-made', hint: 'Products you can buy now' },
      { page: 'build-contact', label: 'Message the team', hint: 'Tell us what you need' },
      { page: 'build-purchases', label: 'My purchases', hint: 'Orders and downloads' },
    ],
  },
  {
    id: 'communication',
    title: 'Communication',
    icon: MessagesSquare,
    items: [
      { page: 'chat', label: 'Chat', hint: 'Messages and offers', count: 'unread', alertOnly: true },
      { page: 'community', label: 'Community', hint: 'Posts and group chats', count: 'groups', alertOnly: true, alertLabel: 'new group messages' },
      { page: 'my-profile', label: 'My profile', hint: 'Who you are and your work' },
    ],
  },
];

const SYSTEM_ITEMS: NavItem[] = [
  { page: 'settings', label: 'Settings', icon: Settings },
  { page: 'admin', label: 'Admin Control', icon: ShieldCheck },
];

const HOME_ITEM: NavItem = { page: 'home', label: 'Home', icon: House };

/** The name of each page for the mobile top bar, e.g. "Quick Jobs · Dashboard". */
const PAGE_LABELS = new Map<Page, string>([
  [HOME_ITEM.page, HOME_ITEM.label],
  ...MAIN_GROUPS.flatMap((group) => group.items.map((item): [Page, string] => [item.page, `${group.title} · ${item.label}`])),
  ...SYSTEM_ITEMS.map((item): [Page, string] => [item.page, item.label]),
  ['terms', 'Terms and Conditions'],
  ['privacy', 'Privacy Policy'],
  ['profile', 'Profile'],
]);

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
  const currentLabel = PAGE_LABELS.get(page) ?? '';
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
            aria-label={mobileOpen ? 'Close navigation menu' : counts.unread + counts.groups > 0 ? 'Open navigation menu (new messages)' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="relative rounded-lg p-2 text-ink-600 transition hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            {!mobileOpen && counts.unread + counts.groups > 0 && (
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

/** A group opened or closed by hand, and the page that was open at the time. */
interface GroupToggle {
  open: boolean;
  page: Page;
}

function SidebarPanel({ page, counts, profile, ready, signedIn, onSelect, onOpenAuth, onSignOut }: PanelProps) {
  const [toggles, setToggles] = useState<Record<string, GroupToggle>>({});
  const { isPublic } = useSiteSections();
  // A hidden part of the site leaves the menu for everyone but the team, who see it marked "Hidden".
  const groups = MAIN_GROUPS.filter((group) => !group.section || isPublic(group.section) || profile?.isAdmin)
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canViewPage(item.page, profile, isPublic)),
      hidden: group.section !== undefined && !isPublic(group.section),
    }))
    .filter((group) => group.items.length > 0);
  const systemItems = SYSTEM_ITEMS.filter((item) => canViewPage(item.page, profile));

  // A group opens by itself when you go to one of its pages, unless you closed it while on that page.
  const isOpen = (group: NavGroup) => {
    const holdsPage = group.items.some((item) => item.page === page);
    const toggle = toggles[group.id];
    if (!toggle) return holdsPage;
    return toggle.page === page ? toggle.open : toggle.open || holdsPage;
  };
  const toggleGroup = (group: NavGroup) => setToggles((current) => ({ ...current, [group.id]: { open: !isOpen(group), page } }));

  return (
    <div className="flex h-full flex-col p-5">
      <button type="button" onClick={() => onSelect('home')} className="text-left" aria-label="JobDrop home">
        <Brand />
      </button>

      <nav className="mt-7 flex-1 space-y-6 overflow-y-auto" aria-label="Sidebar navigation">
        <TopLink item={HOME_ITEM} active={page === HOME_ITEM.page} onSelect={onSelect} />

        <div>
          <SectionLabel>Main Categories</SectionLabel>
          <div className="space-y-0.5">
            {groups.map((group) => (
              <NavGroupSection
                key={group.id}
                group={group}
                page={page}
                counts={counts}
                hidden={group.hidden}
                open={isOpen(group)}
                onToggle={() => toggleGroup(group)}
                onSelect={onSelect}
              />
            ))}
          </div>
        </div>

        {systemItems.length > 0 && (
          <div>
            <SectionLabel>System</SectionLabel>
            <div className="space-y-0.5">
              {systemItems.map((item) => (
                <TopLink key={item.page} item={item} active={page === item.page} onSelect={onSelect} />
              ))}
            </div>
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

const rowClass = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition';
const idleRowClass = 'text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-white';
const activeRowClass = 'bg-accent-50 text-accent-800 dark:bg-accent-500/15 dark:text-accent-300';

function TopLink({ item, active, onSelect }: { item: NavItem; active: boolean; onSelect: (page: Page) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(item.page)}
      aria-current={active ? 'page' : undefined}
      className={cx(rowClass, active ? activeRowClass : idleRowClass)}
    >
      <item.icon className={cx('h-4 w-4 shrink-0', active ? 'text-accent-700 dark:text-accent-400' : 'text-ink-400 dark:text-ink-500')} />
      <span className="truncate">{item.label}</span>
    </button>
  );
}

interface GroupProps {
  group: NavGroup;
  page: Page;
  counts: Record<CountKey, number>;
  /** Hidden from everyone but the team (Admin Control → Site sections). */
  hidden: boolean;
  open: boolean;
  onToggle: () => void;
  onSelect: (page: Page) => void;
}

/** A main category: a header that opens or closes its list of pages, which hang off a thin guide line. */
function NavGroupSection({ group, page, counts, hidden, open, onToggle, onSelect }: GroupProps) {
  const holdsPage = group.items.some((item) => item.page === page);
  const listId = `sidebar-group-${group.id}`;
  // While closed, still show alerts (such as unread messages) on the header so nothing is missed.
  const hiddenAlerts = open ? 0 : group.items.reduce((sum, item) => sum + (item.alertOnly && item.count ? counts[item.count] : 0), 0);
  const alertLabel = group.items.find((item) => item.alertOnly)?.alertLabel ?? 'unread';

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={listId}
        className={cx(rowClass, holdsPage ? 'text-ink-900 hover:bg-ink-100 dark:text-white dark:hover:bg-ink-800' : idleRowClass)}
      >
        <group.icon className={cx('h-4 w-4 shrink-0', holdsPage ? 'text-accent-700 dark:text-accent-400' : 'text-ink-400 dark:text-ink-500')} />
        <span className={cx('flex-1 truncate', holdsPage && 'font-semibold')}>{group.title}</span>
        {hidden && (
          <span
            className="rounded-full bg-ink-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink-500 dark:bg-ink-800 dark:text-ink-400"
            title="Only the JobDrop team sees this. Show it to everyone in Admin Control → Site sections."
          >
            Hidden
          </span>
        )}
        {hiddenAlerts > 0 && <CountBadge count={hiddenAlerts} label={`${hiddenAlerts} ${alertLabel}`} />}
        <ChevronRight
          aria-hidden="true"
          className={cx('h-4 w-4 shrink-0 text-ink-400 transition-transform duration-200 motion-reduce:transition-none dark:text-ink-500', open && 'rotate-90')}
        />
      </button>

      <div
        id={listId}
        className={cx(
          'grid transition-all duration-200 ease-out motion-reduce:transition-none',
          open ? 'visible grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0',
        )}
      >
        <div className="overflow-hidden">
          <ul className="mb-1.5 ml-[1.15rem] mt-0.5 space-y-0.5 border-l border-ink-200 pl-2.5 dark:border-ink-700">
            {group.items.map((item) => (
              <li key={item.page}>
                <SubLink item={item} active={page === item.page} counts={counts} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function SubLink({ item, active, counts, onSelect }: { item: SubItem; active: boolean; counts: Record<CountKey, number>; onSelect: (page: Page) => void }) {
  const count = item.count ? counts[item.count] : 0;
  const showCount = item.count !== undefined && (!item.alertOnly || count > 0);

  return (
    <button
      type="button"
      onClick={() => onSelect(item.page)}
      aria-current={active ? 'page' : undefined}
      className={cx('relative flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left transition', active ? activeRowClass : idleRowClass)}
    >
      {active && <span aria-hidden="true" className="absolute -left-[11px] inset-y-1.5 w-0.5 rounded-full bg-accent-600 dark:bg-accent-400" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">{item.label}</span>
        <span className={cx('block truncate text-[11px]', active ? 'text-accent-700/80 dark:text-accent-300/70' : 'text-ink-400 dark:text-ink-500')}>
          {item.hint}
        </span>
      </span>
      {showCount && <CountBadge count={count} label={item.alertOnly ? `${count} ${item.alertLabel ?? 'unread'}` : undefined} />}
    </button>
  );
}

function SectionLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow mb-2 px-3 text-ink-400 dark:text-ink-500">{children}</p>;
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

function CountBadge({ count, label }: { count: number; label?: string }) {
  return (
    <span
      aria-label={label}
      className={cx(
        'shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
        count > 0 ? 'bg-accent-600 text-white dark:bg-accent-500 dark:text-ink-950' : 'bg-ink-200 text-ink-500 dark:bg-ink-700 dark:text-ink-400',
      )}
    >
      {count}
    </span>
  );
}
