// The site menu: its groups and pages, in order. AppSidebar draws it; the guide page (/guide)
// shows it for each account type. Who sees which page is decided by canViewPage (auth/permissions.ts).
import {
  BriefcaseBusiness,
  Hammer,
  House,
  Megaphone,
  MessagesSquare,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Store,
  type LucideIcon,
} from 'lucide-react';
import { canViewPage, type Viewer } from '@/auth/permissions';
import { sectionOfPage, type SiteSection } from '@/features/sections/siteSections';
import type { Page } from '@/types';

export type CountKey = 'requests' | 'adverts' | 'listings' | 'products' | 'basket' | 'unread' | 'groups';

export interface NavItem {
  page: Page;
  label: string;
  icon: LucideIcon;
}

export interface SubItem {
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

export interface NavGroup {
  id: string;
  title: string;
  icon: LucideIcon;
  items: SubItem[];
  /** The part of the site the team can hide (Admin Control → Site sections): then only the team sees this group. */
  section?: SiteSection;
}

export const MAIN_GROUPS: NavGroup[] = [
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
    section: 'jobs',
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
    section: 'market',
    items: [
      { page: 'market', label: 'Market', hint: 'Browse items for sale', count: 'listings' },
      // The listing fee in this hint is filled in by menuFor, as the team set it in Admin Control.
      { page: 'market-sell', label: 'Sell an item', hint: '£1 to list · no commission' },
      { page: 'my-listings', label: 'My Listings', hint: 'Drafts, edits and sold' },
    ],
  },
  {
    id: 'shop',
    title: 'JobDrop Shop',
    icon: ShoppingBag,
    section: 'shop',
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

export const SYSTEM_ITEMS: NavItem[] = [
  { page: 'settings', label: 'Settings', icon: Settings },
  { page: 'admin', label: 'Admin Control', icon: ShieldCheck },
];

export const HOME_ITEM: NavItem = { page: 'home', label: 'Home', icon: House };

/** A page in the menu; hidden when it alone is hidden from everyone but the team (Chat, Community). */
export type MenuItem = SubItem & { hidden: boolean };
export type MenuGroup = Omit<NavGroup, 'items'> & { items: MenuItem[]; hidden: boolean };

/**
 * The menu someone sees: the groups and pages their account may open. A part of the site the team
 * has hidden (Admin Control → Site sections) is left out for everyone but the team, who see it marked hidden.
 * listingPrice: what listing a Marketplace item costs now, e.g. "£1", "50p" or "Free" while the fee is switched off (usePostingFees).
 */
export function menuFor(
  profile: Viewer,
  isPublic: (section: SiteSection) => boolean,
  listingPrice = '£1',
): { groups: MenuGroup[]; systemItems: NavItem[] } {
  const isHidden = (section: SiteSection | null | undefined) => section !== null && section !== undefined && !isPublic(section);
  const groups = MAIN_GROUPS.filter((group) => !group.section || isPublic(group.section) || profile?.isAdmin)
    .map((group) => {
      const hidden = isHidden(group.section);
      return {
        ...group,
        // A page of a hidden group isn't marked again: the group already says Hidden.
        items: group.items
          .filter((item) => canViewPage(item.page, profile, isPublic))
          .map((item) => ({
            ...item,
            ...(item.page === 'market-sell' ? { hint: `${listingPrice} to list · no commission` } : {}),
            hidden: !hidden && isHidden(sectionOfPage(item.page)),
          })),
        hidden,
      };
    })
    .filter((group) => group.items.length > 0);
  const systemItems = SYSTEM_ITEMS.filter((item) => canViewPage(item.page, profile));
  return { groups, systemItems };
}
