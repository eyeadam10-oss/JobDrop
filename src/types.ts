export type Trade = 'Cleaner' | 'Car Detailer' | 'Landscaper' | 'Builder' | 'Gardener';
export type Timing = 'This Week' | 'Weekends' | 'Flexible' | 'Specific Date';
export type ContactChannel = 'Website/App message' | 'Email' | 'Phone/SMS' | 'WhatsApp';
export type RequestStatus = 'new' | 'contacting' | 'matched';
export type JobType = 'Full-time' | 'Part-time' | 'Temporary' | 'Apprenticeship';
export type ReportTarget = 'worker' | 'customer';
export type ReportStatus = 'Open' | 'Investigating' | 'Resolved';

/**
 * Chosen at sign-up: customers/employers post work; workers/job seekers take it.
 * Staff are the JobDrop team; they join only with an invite code (see supabase/003_staff.sql).
 */
export type Role = 'customer' | 'worker' | 'staff';

/** Every screen in the app. There is no router: App.tsx renders the page for this value. */
export type Page = 'home' | 'local-post' | 'local-board' | 'jobs-dashboard' | 'jobs-advertise' | 'settings' | 'admin';
export type JobView = 'dashboard' | 'advertise';

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  isAdmin: boolean;
}

export interface ServiceRequest {
  id: string;
  posterId: string;
  /** The poster's name, taken from their account. */
  name: string;
  trade: Trade;
  location: string;
  details: string;
  timing: Timing;
  timingDate?: string;
  channels: ContactChannel[];
  status: RequestStatus;
  createdAt: string;
}

export interface Worker {
  id: string;
  userId: string;
  name: string;
  trade: Trade;
  area: string;
  days: string[];
}

export interface JobAdvert {
  id: string;
  posterId: string;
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

export interface JobApplication {
  id: string;
  advertId: string;
  applicantId: string;
  advertTitle: string;
  applicantName: string;
  contact: string;
  cvFileName?: string;
  cvSummary?: string;
  coverLetter?: string;
  coverFileName?: string;
  createdAt: string;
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

/** A member's review of JobDrop itself, shown on the front page once an admin approves it. */
export interface SiteReview {
  id: string;
  authorId: string;
  /** First name and last initial, e.g. "Priya S." */
  authorName: string;
  authorRole: Role;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

export interface DailyActivity {
  day: string;
  visits: number;
  posts: number;
}

/** Public totals for the front page (see public_stats() in supabase/002_front_page.sql). */
export interface SiteStats {
  members: number;
  workers: number;
  customers: number;
  quickJobs: number;
  quickJobsMatched: number;
  jobAdverts: number;
  applications: number;
  visits: number;
  reviews: number;
  averageRating: number | null;
  /** The last 14 days, oldest first. */
  daily: DailyActivity[];
  byTrade: Partial<Record<Trade, number>>;
  /** Approved reviews per star rating, keyed "1" to "5". */
  ratingCounts: Record<string, number>;
}

/** Someone with access to Admin Control (Admin Control → Team). */
export interface StaffMember {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  isAdmin: boolean;
  createdAt: string;
}

/** An invite for a work email that has not been used yet. */
export interface StaffInvite {
  id: string;
  email: string;
  createdAt: string;
  expiresAt: string;
}

/** Preferences kept in this browser only. */
export interface AppSettings {
  emailAlerts: boolean;
  smsAlerts: boolean;
  jobMatchUpdates: boolean;
  defaultLocation: string;
  preferredContact: ContactChannel;
}

// Shapes the forms submit; the database fills in ids, owners, timestamps and statuses.
export type NewServiceRequest = Omit<ServiceRequest, 'id' | 'posterId' | 'name' | 'status' | 'createdAt'>;
export type NewWorker = Omit<Worker, 'id' | 'userId'>;
export type NewJobAdvert = Omit<JobAdvert, 'id' | 'posterId' | 'applicationCount' | 'createdAt'>;
export type NewJobApplication = Omit<JobApplication, 'id' | 'applicantId' | 'createdAt'>;
export type NewComplaintReport = Omit<ComplaintReport, 'id' | 'status' | 'createdAt'>;
