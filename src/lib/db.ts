// Conversions between database rows (snake_case, see supabase/schema.sql) and the app's types.
import type {
  ComplaintReport,
  ContactChannel,
  DailyActivity,
  JobAdvert,
  JobApplication,
  JobType,
  NewComplaintReport,
  NewJobAdvert,
  NewJobApplication,
  NewServiceRequest,
  NewWorker,
  Profile,
  ReportStatus,
  ReportTarget,
  RequestStatus,
  Role,
  ServiceRequest,
  SiteReview,
  SiteStats,
  Timing,
  Trade,
  Worker,
} from '@/types';

interface QueryResult {
  data: unknown;
  error: { message: string } | null;
}

/** Returns the rows of a Supabase result, or throws its error. */
export function rowsOf<Row>({ data, error }: QueryResult): Row[] {
  if (error) throw new Error(error.message);
  return (data ?? []) as Row[];
}

/** Returns the single row of a Supabase `.single()` result, or throws its error. */
export function rowOf<Row>({ data, error }: QueryResult): Row {
  if (error) throw new Error(error.message);
  if (!data) throw new Error('Nothing was returned. Please try again.');
  return data as Row;
}

export interface ProfileRow {
  id: string;
  full_name: string;
  phone: string;
  role: Role;
  is_admin: boolean;
}

export const toProfile = (row: ProfileRow, email: string): Profile => ({
  id: row.id,
  email,
  fullName: row.full_name,
  phone: row.phone,
  role: row.role,
  isAdmin: row.is_admin,
});

export interface ServiceRequestRow {
  id: string;
  poster_id: string;
  poster_name: string;
  trade: Trade;
  location: string;
  details: string;
  timing: Timing;
  timing_date: string | null;
  channels: ContactChannel[];
  status: RequestStatus;
  created_at: string;
}

export const toServiceRequest = (row: ServiceRequestRow): ServiceRequest => ({
  id: row.id,
  posterId: row.poster_id,
  name: row.poster_name,
  trade: row.trade,
  location: row.location,
  details: row.details,
  timing: row.timing,
  timingDate: row.timing_date ?? undefined,
  channels: row.channels,
  status: row.status,
  createdAt: row.created_at,
});

export const serviceRequestInsert = (input: NewServiceRequest) => ({
  trade: input.trade,
  location: input.location,
  details: input.details,
  timing: input.timing,
  timing_date: input.timingDate ?? null,
  channels: input.channels,
});

export interface WorkerRow {
  id: string;
  user_id: string;
  name: string;
  trade: Trade;
  area: string;
  days: string[];
}

export const toWorker = (row: WorkerRow): Worker => ({
  id: row.id,
  userId: row.user_id,
  name: row.name,
  trade: row.trade,
  area: row.area,
  days: row.days,
});

export const workerInsert = (input: NewWorker) => ({ name: input.name, trade: input.trade, area: input.area, days: input.days });

export interface JobAdvertRow {
  id: string;
  poster_id: string;
  title: string;
  employer: string;
  location: string;
  job_type: JobType;
  pay: string | null;
  description: string;
  require_cv: boolean;
  require_cover_letter: boolean;
  application_count: number;
  created_at: string;
}

export const toJobAdvert = (row: JobAdvertRow): JobAdvert => ({
  id: row.id,
  posterId: row.poster_id,
  title: row.title,
  employer: row.employer,
  location: row.location,
  jobType: row.job_type,
  pay: row.pay ?? undefined,
  description: row.description,
  requireCv: row.require_cv,
  requireCoverLetter: row.require_cover_letter,
  applicationCount: row.application_count,
  createdAt: row.created_at,
});

export const jobAdvertInsert = (input: NewJobAdvert) => ({
  title: input.title,
  employer: input.employer,
  location: input.location,
  job_type: input.jobType,
  pay: input.pay ?? null,
  description: input.description,
  require_cv: input.requireCv,
  require_cover_letter: input.requireCoverLetter,
});

export interface JobApplicationRow {
  id: string;
  advert_id: string;
  applicant_id: string;
  advert_title: string;
  applicant_name: string;
  contact: string;
  cv_file_name: string | null;
  cv_summary: string | null;
  cover_letter: string | null;
  cover_file_name: string | null;
  created_at: string;
}

export const toJobApplication = (row: JobApplicationRow): JobApplication => ({
  id: row.id,
  advertId: row.advert_id,
  applicantId: row.applicant_id,
  advertTitle: row.advert_title,
  applicantName: row.applicant_name,
  contact: row.contact,
  cvFileName: row.cv_file_name ?? undefined,
  cvSummary: row.cv_summary ?? undefined,
  coverLetter: row.cover_letter ?? undefined,
  coverFileName: row.cover_file_name ?? undefined,
  createdAt: row.created_at,
});

export const jobApplicationInsert = (input: NewJobApplication) => ({
  advert_id: input.advertId,
  advert_title: input.advertTitle,
  applicant_name: input.applicantName,
  contact: input.contact,
  cv_file_name: input.cvFileName ?? null,
  cv_summary: input.cvSummary ?? null,
  cover_letter: input.coverLetter ?? null,
  cover_file_name: input.coverFileName ?? null,
});

export interface ReportRow {
  id: string;
  target: ReportTarget;
  target_name: string;
  reason: string;
  details: string;
  status: ReportStatus;
  created_at: string;
}

export const toReport = (row: ReportRow): ComplaintReport => ({
  id: row.id,
  target: row.target,
  targetName: row.target_name,
  reason: row.reason,
  details: row.details,
  status: row.status,
  createdAt: row.created_at,
});

export const reportInsert = (input: NewComplaintReport) => ({
  target: input.target,
  target_name: input.targetName,
  reason: input.reason,
  details: input.details,
});

export interface SiteReviewRow {
  id: string;
  author_id: string;
  author_name: string;
  author_role: Role;
  rating: number;
  comment: string;
  approved: boolean;
  created_at: string;
}

export const toSiteReview = (row: SiteReviewRow): SiteReview => ({
  id: row.id,
  authorId: row.author_id,
  authorName: row.author_name,
  authorRole: row.author_role,
  rating: row.rating,
  comment: row.comment,
  approved: row.approved,
  createdAt: row.created_at,
});

export interface SiteStatsRow {
  members: number;
  workers: number;
  customers: number;
  quick_jobs: number;
  quick_jobs_matched: number;
  job_adverts: number;
  applications: number;
  visits: number;
  reviews: number;
  average_rating: number | string | null;
  daily: DailyActivity[] | null;
  by_trade: Partial<Record<Trade, number>> | null;
  rating_counts: Record<string, number> | null;
}

export const toSiteStats = (row: SiteStatsRow): SiteStats => ({
  members: Number(row.members),
  workers: Number(row.workers),
  customers: Number(row.customers),
  quickJobs: Number(row.quick_jobs),
  quickJobsMatched: Number(row.quick_jobs_matched),
  jobAdverts: Number(row.job_adverts),
  applications: Number(row.applications),
  visits: Number(row.visits),
  reviews: Number(row.reviews),
  averageRating: row.average_rating === null ? null : Number(row.average_rating),
  daily: (row.daily ?? []).map((day) => ({ day: day.day, visits: Number(day.visits), posts: Number(day.posts) })),
  byTrade: row.by_trade ?? {},
  ratingCounts: row.rating_counts ?? {},
});
