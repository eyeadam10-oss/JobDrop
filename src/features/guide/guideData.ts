// What the guide page (/guide) says about the two account types.
import type { SiteSection } from '@/features/sections/siteSections';
import { POSTING_FEES } from '@/lib/listing';
import type { Page } from '@/types';

export type MemberRole = 'customer' | 'worker';

/** A short name for the people with each account type: "Only employers see this". */
export const ROLE_SHORT_NAMES: Record<MemberRole, string> = { customer: 'employers', worker: 'job seekers' };

export const otherRole = (role: MemberRole): MemberRole => (role === 'customer' ? 'worker' : 'customer');

/**
 * What each account type can do, with what posting costs now (e.g. { advert: '£5', listing: '£1' }, or 'Free' while
 * the team has switched a fee off). A line tied to a part of the site the team has hidden is left out with it.
 */
export const canDo = (prices: { advert: string; listing: string }): { text: string; customer: boolean; worker: boolean; section?: SiteSection }[] => [
  {
    text:
      prices.advert === 'Free'
        ? `Advertise a job (free right now, live ${POSTING_FEES.advert.duration})`
        : `Advertise a job (${prices.advert} ${POSTING_FEES.advert.duration})`,
    customer: true,
    worker: false,
    section: 'jobs',
  },
  { text: 'See who applied to your adverts and open their CVs', customer: true, worker: false, section: 'jobs' },
  { text: 'Post quick jobs for free', customer: true, worker: false, section: 'quick' },
  { text: 'Show your business name, logo and photos on your profile', customer: true, worker: false },
  { text: 'Apply for jobs, with a CV or cover letter if the employer asks', customer: false, worker: true, section: 'jobs' },
  { text: 'Pick up quick jobs', customer: false, worker: true, section: 'quick' },
  { text: 'Show your trades, working days and photos of your work', customer: false, worker: true },
  {
    text: `Buy and sell work gear (${prices.listing === 'Free' ? 'free' : prices.listing} to list an item, no commission)`,
    customer: true,
    worker: true,
    section: 'market',
  },
  { text: 'Buy from the JobDrop Shop', customer: true, worker: true, section: 'shop' },
  { text: 'Message people in Chat', customer: true, worker: true, section: 'chat' },
  { text: 'Post in the Community and join group chats', customer: true, worker: true, section: 'community' },
];

export type PageNote = { text: string; quiet?: boolean };

/** Notes beside pages that both account types see but use differently. */
export const SHARED_PAGE_NOTES: Record<MemberRole, Partial<Record<Page, PageNote>>> = {
  customer: { 'jobs-dashboard': { text: 'Look only, no Apply button', quiet: true }, 'local-board': { text: 'Look only', quiet: true } },
  worker: { 'jobs-dashboard': { text: 'You can apply for jobs' }, 'local-board': { text: 'You can pick up jobs' } },
};

/** Someone with this account type, for working out which pages they see. */
export const asRole = (role: MemberRole) => ({ role, isAdmin: false });
