export type Trade = 'Cleaner' | 'Car Detailer' | 'Landscaper' | 'Builder' | 'Gardener';

export type Timing = 'This Week' | 'Weekends' | 'Flexible' | 'Specific Date';

export type ContactChannel = 'Website/App message' | 'Email' | 'Phone/SMS' | 'WhatsApp';

export type RequestStatus = 'new' | 'contacting' | 'matched';

export interface ServiceRequest {
  id: string;
  trade: Trade;
  location: string;
  details: string;
  timing: Timing;
  timingDate?: string;
  channels: ContactChannel[];
  name: string;
  contact: string;
  status: RequestStatus;
  createdAt: string;
}

export interface Worker {
  id: string;
  name: string;
  trade: Trade;
  area: string;
  days: string[];
}

export type JobType = 'Full-time' | 'Part-time' | 'Temporary' | 'Apprenticeship';

export type JobView = 'dashboard' | 'advertise';

export type SystemPage = 'settings' | 'admin';

export type ReportTarget = 'worker' | 'customer';
export type ReportStatus = 'Open' | 'Investigating' | 'Resolved';

export interface AppSettings {
  emailAlerts: boolean;
  smsAlerts: boolean;
  jobMatchUpdates: boolean;
  defaultLocation: string;
  preferredContact: ContactChannel;
  displayName: string;
}

export interface ComplaintReport {
  id: string;
  target: ReportTarget;
  targetName: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: string;
}

export interface JobApplication {
  id: string;
  advertId: string;
  advertTitle: string;
  applicantName: string;
  contact: string;
  cvFileName?: string;
  cvSummary?: string;
  coverLetter?: string;
  coverFileName?: string;
  createdAt: string;
}

export interface Review {
  id: string;
  subjectType: 'worker' | 'customer';
  subjectName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface JobAdvert {
  id: string;
  title: string;
  employer: string;
  location: string;
  jobType: JobType;
  pay?: string;
  description: string;
  requireCv: boolean;
  requireCoverLetter: boolean;
  applicationCount: number;
  createdAt: string;
}

export const JOB_TYPES: JobType[] = ['Full-time', 'Part-time', 'Temporary', 'Apprenticeship'];

export const TRADES: Trade[] = ['Cleaner', 'Car Detailer', 'Landscaper', 'Builder', 'Gardener'];

export const TIMINGS: Timing[] = ['This Week', 'Weekends', 'Flexible', 'Specific Date'];

export const CHANNELS: ContactChannel[] = ['Website/App message', 'Email', 'Phone/SMS', 'WhatsApp'];

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const STATUS_META: Record<RequestStatus, { label: string; classes: string }> = {
  new: {
    label: 'New — Needs Match',
    classes: 'bg-amber-100 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
  },
  contacting: {
    label: 'Contacting Pros',
    classes: 'bg-teal-100 text-teal-800 ring-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30',
  },
  matched: {
    label: 'Matched',
    classes: 'bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
  },
};

export const TRADE_STYLES: Record<Trade, { icon: string; badge: string }> = {
  Cleaner: { icon: '🧹', badge: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30' },
  'Car Detailer': { icon: '🚗', badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/30' },
  Landscaper: { icon: '🌿', badge: 'bg-green-50 text-green-700 ring-green-200 dark:bg-green-500/15 dark:text-green-300 dark:ring-green-500/30' },
  Builder: { icon: '🏗️', badge: 'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30' },
  Gardener: { icon: '🌱', badge: 'bg-lime-50 text-lime-700 ring-lime-200 dark:bg-lime-500/15 dark:text-lime-300 dark:ring-lime-500/30' },
};
