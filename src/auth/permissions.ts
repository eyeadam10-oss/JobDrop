// Who can see and do what. The database enforces the same rules (supabase/schema.sql);
// these only decide which pages and buttons to show.
import { sectionOfPage, type SiteSection } from '@/features/sections/siteSections';
import type { Page, Profile } from '@/types';

/** Whoever is looking: what decides which pages they see (null when not logged in). */
export type Viewer = Pick<Profile, 'role' | 'isAdmin'> | null;

/**
 * Visitors who are not logged in see only the front page, the two dashboards, Find a worker and public profiles, the Market,
 * the Shop (and their basket), JobDrop Build, the Terms and Conditions and the Privacy Policy.
 * A part of the site the team has hidden (isPublic false, see siteSections.ts) is open to the team only.
 */
export function canViewPage(page: Page, profile: Viewer, isPublic: (section: SiteSection) => boolean = () => true): boolean {
  const section = sectionOfPage(page);
  if (section && !isPublic(section) && !profile?.isAdmin) return false;
  switch (page) {
    case 'home':
    case 'terms':
    case 'privacy':
    case 'guide':
    case 'jobs-dashboard':
    case 'local-board':
    case 'market':
    case 'shop':
    case 'shop-basket':
    case 'build':
    case 'build-ready':
    case 'build-offer':
    case 'build-contact':
    case 'workers':
    case 'profile':
      return true;
    case 'jobs-advertise':
    case 'local-post':
    case 'my-quick-jobs':
    case 'my-adverts':
      return canPost(profile);
    // Anyone with an account can buy and sell on the Marketplace, whatever their role.
    case 'market-sell':
    case 'my-listings':
    case 'my-orders':
    case 'build-purchases':
    case 'my-profile':
    case 'chat':
    case 'community':
    case 'settings':
      return profile !== null;
    case 'admin':
      return profile?.isAdmin === true;
  }
}

/** Customers / employers post quick jobs and job adverts. */
export const canPost = (profile: Viewer) => profile?.role === 'customer';

/** Workers / job seekers pick up quick jobs, apply for jobs, list their availability and list their trades on their profile. */
export const canTakeWork = (profile: Profile | null) => profile?.role === 'worker';

/** The poster of a post, or an admin, can remove it or change its status. */
export const canManage = (profile: Profile | null, ownerId: string) => profile !== null && (profile.isAdmin || profile.id === ownerId);

/** Logged-in users can report posts other than their own. */
export const canReport = (profile: Profile | null, ownerId: string) => profile !== null && profile.id !== ownerId;
