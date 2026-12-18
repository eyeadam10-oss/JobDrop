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
export type Page =
  | 'home'
  | 'local-post'
  | 'local-board'
  | 'my-quick-jobs'
  | 'jobs-dashboard'
  | 'jobs-advertise'
  | 'my-adverts'
  | 'chat'
  | 'community'
  | 'settings'
  | 'admin'
  | 'terms';
export type JobView = 'dashboard' | 'advertise';

/** quick: a quick job (£1); advert: a job advert (£5). See src/lib/listing.ts. */
export type PostKind = 'quick' | 'advert';

/**
 * A post is saved as a draft and goes live when its posting fee is paid (supabase/007_payments.sql).
 * Only live posts appear on the dashboards; the poster sees all of theirs in My Quick Jobs / My Adverts.
 */
export type PaymentStatus = 'draft' | 'paid';

interface Listing {
  paymentStatus: PaymentStatus;
  paidAt: string | null;
  /** When it stops being live; null until it is paid. */
  expiresAt: string | null;
}

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  isAdmin: boolean;
}

export interface ServiceRequest extends Listing {
  id: string;
  posterId: string;
  /** The poster's name, taken from their account. */
  name: string;
  trade: Trade;
  location: string;
  details: string;
  timing: Timing;
  timingDate?: string;
  /** What the customer will pay, in pounds; null means "open to offers". */
  price: number | null;
  status: RequestStatus;
  /** The Worker whose offer was accepted, once the job is Matched. */
  acceptedWorkerId: string | null;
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

export interface JobAdvert extends Listing {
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
  /** Where the uploaded file is kept in the private "applications" storage bucket. */
  cvPath?: string;
  coverPath?: string;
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

/**
 * A private chat between a customer and one Worker about one quick job (see supabase/004_communication.sql).
 * open: being discussed · accepted: this Worker got the job · declined: the customer said no ·
 * withdrawn: the Worker pulled out · closed: the job went to someone else or was removed.
 */
export type ChatStatus = 'open' | 'accepted' | 'declined' | 'withdrawn' | 'closed';
export type OfferState = 'pending' | 'accepted' | 'declined';

export interface Conversation {
  id: string;
  requestId: string | null;
  /** e.g. "Cleaner · Bristol, BS7". */
  jobTitle: string;
  customerId: string;
  workerId: string;
  customerName: string;
  workerName: string;
  status: ChatStatus;
  /** The latest offer, who made it and whether it has been answered. */
  offerAmount: number | null;
  offerBy: string | null;
  offerState: OfferState | null;
  lastMessageAt: string;
  lastSenderId: string | null;
  lastPreview: string;
  customerReadAt: string | null;
  workerReadAt: string | null;
  createdAt: string;
}

/** text: a message · offer: a price offer · event: something that happened, e.g. "picked_up". */
export type ChatMessageKind = 'text' | 'offer' | 'event';

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string | null;
  kind: ChatMessageKind;
  /** The message text, or for events a code such as "offer_accepted". */
  body: string;
  amount: number | null;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: Role | '';
  body: string;
  /** Path of the picture in the "community" storage bucket. */
  imagePath: string | null;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
}

export interface CommunityComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorRole: Role | '';
  body: string;
  createdAt: string;
}

/** Preferences kept in this browser only. */
export interface AppSettings {
  emailAlerts: boolean;
  smsAlerts: boolean;
  jobMatchUpdates: boolean;
  defaultLocation: string;
  preferredContact: ContactChannel;
}

// Shapes the forms submit; the database fills in ids, owners, timestamps, statuses and payments.
export type NewServiceRequest = Omit<ServiceRequest, 'id' | 'posterId' | 'name' | 'status' | 'acceptedWorkerId' | 'createdAt' | keyof Listing>;
export type NewWorker = Omit<Worker, 'id' | 'userId'>;
export type NewJobAdvert = Omit<JobAdvert, 'id' | 'posterId' | 'applicationCount' | 'createdAt' | keyof Listing>;
export type NewJobApplication = Omit<JobApplication, 'id' | 'applicantId' | 'createdAt'>;
export type NewComplaintReport = Omit<ComplaintReport, 'id' | 'status' | 'createdAt'>;

/** Files chosen in the application form, uploaded when it is sent. */
export interface ApplicationFiles {
  cv?: File;
  cover?: File;
}
