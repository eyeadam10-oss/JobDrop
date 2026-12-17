export type Trade = 'Cleaner' | 'Car Detailer' | 'Landscaper' | 'Builder' | 'Gardener';
export type Timing = 'This Week' | 'Weekends' | 'Flexible' | 'Specific Date';
export type ContactChannel = 'Website/App message' | 'Email' | 'Phone/SMS' | 'WhatsApp';
export type RequestStatus = 'new' | 'contacting' | 'matched';
export type JobType = 'Full-time' | 'Part-time' | 'Temporary' | 'Apprenticeship';
export type ReportTarget = 'worker' | 'customer';
export type ReportStatus = 'Open' | 'Investigating' | 'Resolved';
export type Theme = 'light' | 'dark';

/** Chosen at sign-up: customers/employers post work; workers/job seekers take it. */
export type Role = 'customer' | 'worker';

/** Every screen in the app. There is no router: App.tsx renders the page for this value. */
export type Page = 'local-post' | 'local-board' | 'jobs-dashboard' | 'jobs-advertise' | 'settings' | 'admin';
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

export interface Review {
  id: string;
  subjectType: 'worker' | 'customer';
  subjectName: string;
  rating: number;
  comment: string;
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

// Shapes the forms submit; the database fills in ids, owners, timestamps and statuses.
export type NewServiceRequest = Omit<ServiceRequest, 'id' | 'posterId' | 'name' | 'status' | 'createdAt'>;
export type NewWorker = Omit<Worker, 'id' | 'userId'>;
export type NewJobAdvert = Omit<JobAdvert, 'id' | 'posterId' | 'applicationCount' | 'createdAt'>;
export type NewJobApplication = Omit<JobApplication, 'id' | 'applicantId' | 'createdAt'>;
export type NewComplaintReport = Omit<ComplaintReport, 'id' | 'status' | 'createdAt'>;
