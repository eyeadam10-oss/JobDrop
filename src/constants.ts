import type { ContactChannel, JobType, ReportTarget, RequestStatus, Role, Timing, Trade } from './types';

/**
 * Keys for the preferences kept in this browser. Posts, accounts and everything
 * shared live in Supabase. Do not rename these, or saved preferences are lost.
 */
export const STORAGE_KEYS = {
  theme: 'localbridge.theme', // light / dark
  palette: 'jobdrop.palette', // colour theme
  settings: 'jobdrop.settings',
  visitRecorded: 'jobdrop.visit-recorded', // sessionStorage: one counted visit per browser session
  teamDevice: 'jobdrop.team-device', // localStorage: a JobDrop team phone or computer, whose visits are not counted
} as const;

/**
 * The front page shows a real total only once it reaches this number; below it,
 * that spot invites people to be among the first instead. Numbers are never made up.
 */
export const SHOW_STATS_FROM = {
  members: 25,
  quickJobs: 10,
  jobAdverts: 10,
  posts: 10,
  visits: 100,
  reviews: 3,
} as const;

export const ROLE_LABELS: Record<Role, string> = {
  customer: 'Customer / Employer',
  worker: 'Worker / Job seeker',
  staff: 'JobDrop team',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  customer: 'Post quick jobs for local pros and advertise jobs.',
  worker: 'Pick up quick jobs and apply for advertised jobs.',
  staff: 'Run JobDrop from Admin Control.',
};

/** The same while Quick Jobs is hidden (Admin Control → Site sections). */
export const ROLE_DESCRIPTIONS_WITHOUT_QUICK_JOBS: Record<Role, string> = {
  customer: 'Advertise jobs and hire people.',
  worker: 'Find work and apply for advertised jobs.',
  staff: 'Run JobDrop from Admin Control.',
};

/** The address of the staff login page. */
export const STAFF_PATH = '/admin';

/** The address of the Terms and Conditions page: jobdrop.work/terms. */
export const TERMS_PATH = '/terms';

/** The address of the Privacy Policy page: jobdrop.work/privacy. */
export const PRIVACY_PATH = '/privacy';

/** The address of the full how-to guide: jobdrop.work/guide. */
export const GUIDE_PATH = '/guide';

export const TRADES: Trade[] = [
  'Cleaner',
  'Car Detailer',
  'Landscaper',
  'Builder',
  'Gardener',
  'Plumber',
  'Electrician',
  'Painter & Decorator',
  'Carpenter',
  'Roofer',
  'Plasterer',
  'Tiler',
  'Handyman',
  'Removals',
  'Window Cleaner',
];

/** The trades with their own photo on the front page. The others are listed underneath them. */
export const HOME_TRADES = ['Cleaner', 'Car Detailer', 'Landscaper', 'Builder', 'Gardener'] as const satisfies readonly Trade[];
export type HomeTrade = (typeof HOME_TRADES)[number];

/** A Worker can list up to this many trades on their profile (the database checks the same). */
export const MAX_PROFILE_TRADES = 5;

/** The address of the Find a worker page; a profile is at /workers/<account id>. */
export const WORKERS_PATH = '/workers';
/** A member's profile is at /profile/<account id>. */
export const PROFILE_PATH = '/profile';
/** The public pages' own addresses, so they can be shared and found on Google (worker/seo.ts fills in their titles). */
export const JOBS_PATH = '/jobs';
export const QUICK_JOBS_PATH = '/quick-jobs';
export const MARKET_PATH = '/market';
export const SHOP_PATH = '/shop';
export const BUILD_PATH = '/build';
export const BUILD_READY_PATH = '/build/ready';
export const BUILD_OFFER_PATH = '/build/offer';
export const BUILD_PURCHASES_PATH = '/build/purchases';
export const BUILD_CONTACT_PATH = '/build/contact';
export const TIMINGS: Timing[] = ['This Week', 'Weekends', 'Flexible', 'Specific Date'];
export const CHANNELS: ContactChannel[] = ['Website/App message', 'Email', 'Phone/SMS', 'WhatsApp'];
export const JOB_TYPES: JobType[] = ['Full-time', 'Part-time', 'Temporary', 'Apprenticeship'];
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Offered when removing a post. Used only for the confirmation step; never stored. */
export const REMOVAL_REASONS = ['Spam / Off-topic', 'Incomplete details', 'Against policy', 'Duplicate'];

export const REPORT_REASONS = ['Spam / off-topic', 'Harassment or unsafe behavior', 'Misleading information', 'Policy violation', 'Other'];

export const REPORT_TARGET_LABELS: Record<ReportTarget, string> = {
  worker: 'Worker reported by Customer',
  customer: 'Customer reported by Worker',
};

/**
 * A quick job's status follows its chats: a Worker picks it up → "Workers interested";
 * an offer is accepted → "Matched". Nobody sets it by hand.
 */
export const STATUS_META: Record<RequestStatus, { label: string; classes: string }> = {
  new: {
    label: 'New',
    classes: 'bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
  },
  contacting: {
    label: 'Workers interested',
    classes: 'bg-accent-100 text-accent-800 ring-accent-200 dark:bg-accent-500/15 dark:text-accent-300 dark:ring-accent-500/30',
  },
  matched: {
    label: 'Matched',
    classes: 'bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
  },
};

/** The most anyone can ask or offer for a quick job, in pounds (the database checks the same). */
export const MAX_PRICE = 100_000;

export const TRADE_STYLES: Record<Trade, { icon: string; badge: string }> = {
  Cleaner: { icon: '🧹', badge: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30' },
  'Car Detailer': { icon: '🚗', badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30' },
  Landscaper: { icon: '🌿', badge: 'bg-green-50 text-green-700 ring-green-200 dark:bg-green-500/15 dark:text-green-300 dark:ring-green-500/30' },
  Builder: { icon: '🏗️', badge: 'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30' },
  Gardener: { icon: '🌱', badge: 'bg-lime-50 text-lime-700 ring-lime-200 dark:bg-lime-500/15 dark:text-lime-300 dark:ring-lime-500/30' },
  Plumber: { icon: '🔧', badge: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30' },
  Electrician: { icon: '⚡', badge: 'bg-yellow-50 text-yellow-700 ring-yellow-200 dark:bg-yellow-500/15 dark:text-yellow-300 dark:ring-yellow-500/30' },
  'Painter & Decorator': { icon: '🎨', badge: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:ring-fuchsia-500/30' },
  Carpenter: { icon: '🪚', badge: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30' },
  Roofer: { icon: '🏠', badge: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30' },
  Plasterer: { icon: '🪣', badge: 'bg-stone-50 text-stone-700 ring-stone-200 dark:bg-stone-500/15 dark:text-stone-300 dark:ring-stone-500/30' },
  Tiler: { icon: '🔲', badge: 'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30' },
  Handyman: { icon: '🛠️', badge: 'bg-slate-50 text-slate-700 ring-slate-200 dark:bg-slate-500/15 dark:text-slate-300 dark:ring-slate-500/30' },
  Removals: { icon: '📦', badge: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30' },
  'Window Cleaner': { icon: '🪟', badge: 'bg-cyan-50 text-cyan-700 ring-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:ring-cyan-500/30' },
};
