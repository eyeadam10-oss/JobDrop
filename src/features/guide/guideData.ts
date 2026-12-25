// What the quick guide says about the two account types. Shared by the front page's Quick guide
// section and the full guide page (/guide), so both always say the same thing.
import { BriefcaseBusiness, UserRound, type LucideIcon } from 'lucide-react';
import type { SiteSection } from '@/features/sections/siteSections';
import { POSTING_FEES } from '@/lib/listing';
import type { Page } from '@/types';

export type MemberRole = 'customer' | 'worker';

export const GUIDE_ROLES: { id: MemberRole; icon: LucideIcon; wants: string; short: string }[] = [
  { id: 'customer', icon: BriefcaseBusiness, wants: 'You want to hire people', short: 'employers' },
  { id: 'worker', icon: UserRound, wants: 'You want to find work', short: 'job seekers' },
];

export const otherRole = (role: MemberRole): MemberRole => (role === 'customer' ? 'worker' : 'customer');

/** What each account type can do. A line tied to a part of the site the team has hidden is left out with it. */
export const CAN_DO: { text: string; customer: boolean; worker: boolean; section?: SiteSection }[] = [
  { text: `Advertise a job (${POSTING_FEES.advert.price} ${POSTING_FEES.advert.duration})`, customer: true, worker: false },
  { text: 'See who applied to your adverts and open their CVs', customer: true, worker: false },
  { text: 'Post quick jobs for free', customer: true, worker: false, section: 'quick' },
  { text: 'Show your business name, logo and photos on your profile', customer: true, worker: false },
  { text: 'Apply for jobs, with a CV or cover letter if the employer asks', customer: false, worker: true },
  { text: 'Pick up quick jobs', customer: false, worker: true, section: 'quick' },
  { text: 'Show your trades, working days and photos of your work', customer: false, worker: true },
  { text: `Buy and sell work gear (${POSTING_FEES.listing.price} to list an item, no commission)`, customer: true, worker: true },
  { text: 'Buy from the JobDrop Shop', customer: true, worker: true },
  { text: 'Use Chat, the Community and group chats', customer: true, worker: true },
];

export type PageNote = { text: string; quiet?: boolean };

/** Notes beside pages that both account types see but use differently. */
export const SHARED_PAGE_NOTES: Record<MemberRole, Partial<Record<Page, PageNote>>> = {
  customer: { 'jobs-dashboard': { text: 'Look only, no Apply button', quiet: true }, 'local-board': { text: 'Look only', quiet: true } },
  worker: { 'jobs-dashboard': { text: 'You can apply for jobs' }, 'local-board': { text: 'You can pick up jobs' } },
};

/** Someone with this account type, for working out which pages they see. */
export const asRole = (role: MemberRole) => ({ role, isAdmin: false });
