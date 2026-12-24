// Conversions between database rows (snake_case, see supabase/schema.sql) and the app's types.
import type {
  ChatGroup,
  ChatGroupMessage,
  ChatMessage,
  ChatMessageKind,
  ChatStatus,
  ChatTopic,
  CommunityComment,
  CommunityPost,
  ComplaintReport,
  Conversation,
  DailyActivity,
  Fulfilment,
  ItemCondition,
  ItemStatus,
  JobAdvert,
  JobApplication,
  JobType,
  MarketCategory,
  MarketListing,
  MemberProfile,
  NewComplaintReport,
  NewJobAdvert,
  NewJobApplication,
  NewMarketListing,
  NewServiceRequest,
  NewShopProduct,
  NewWorker,
  OfferState,
  PaymentStatus,
  Profile,
  ReportStatus,
  ReportTarget,
  RequestStatus,
  Role,
  ServiceRequest,
  ShopOrder,
  ShopOrderStatus,
  ShopProduct,
  SiteReview,
  SiteStats,
  Timing,
  Trade,
  VehicleType,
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
  // Missing until supabase/010_notifications.sql has been run: treated as switched on.
  email_messages?: boolean;
  email_applications?: boolean;
  email_reminders?: boolean;
}

export const toProfile = (row: ProfileRow, email: string): Profile => ({
  id: row.id,
  email,
  fullName: row.full_name,
  phone: row.phone,
  role: row.role,
  isAdmin: row.is_admin,
  emailPrefs: {
    messages: row.email_messages !== false,
    applications: row.email_applications !== false,
    reminders: row.email_reminders !== false,
  },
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
  // Added by supabase/004_communication.sql; missing until it has been run.
  price?: number | string | null;
  accepted_worker_id?: string | null;
  // Added by supabase/007_payments.sql; missing until it has been run.
  payment_status?: PaymentStatus;
  paid_at?: string | null;
  expires_at?: string | null;
  status: RequestStatus;
  created_at: string;
}

interface ListingRow {
  payment_status?: PaymentStatus;
  paid_at?: string | null;
  expires_at?: string | null;
}

/** Payment fields of a post. Before supabase/007_payments.sql has been run, every post counts as paid and never ends. */
const toListing = (row: ListingRow): Pick<ServiceRequest, 'paymentStatus' | 'paidAt' | 'expiresAt'> => ({
  paymentStatus: row.payment_status ?? 'paid',
  paidAt: row.paid_at ?? null,
  expiresAt: row.expires_at ?? null,
});

/** Postgres numbers may arrive as text; null stays null. */
const toAmount = (value: number | string | null | undefined): number | null => (value === null || value === undefined ? null : Number(value));

export const toServiceRequest = (row: ServiceRequestRow): ServiceRequest => ({
  id: row.id,
  posterId: row.poster_id,
  name: row.poster_name,
  trade: row.trade,
  location: row.location,
  details: row.details,
  timing: row.timing,
  timingDate: row.timing_date ?? undefined,
  price: toAmount(row.price),
  status: row.status,
  acceptedWorkerId: row.accepted_worker_id ?? null,
  ...toListing(row),
  createdAt: row.created_at,
});

export const serviceRequestInsert = (input: NewServiceRequest) => ({
  trade: input.trade,
  location: input.location,
  details: input.details,
  timing: input.timing,
  timing_date: input.timingDate ?? null,
  // Only sent when there is one, so posting still works before 004_communication.sql is run.
  ...(input.price !== null ? { price: input.price } : {}),
});

/** An edit to a quick job always sends the price, so it can be cleared to "open to offers". */
export const serviceRequestUpdate = (input: NewServiceRequest) => ({ ...serviceRequestInsert(input), price: input.price });

export interface ConversationRow {
  id: string;
  // Added by supabase/008_marketplace.sql; missing until it has been run (every chat is then about a job).
  topic?: ChatTopic;
  listing_id?: string | null;
  request_id: string | null;
  job_title: string;
  customer_id: string;
  worker_id: string;
  customer_name: string;
  worker_name: string;
  status: ChatStatus;
  offer_amount: number | string | null;
  offer_by: string | null;
  offer_state: OfferState | null;
  last_message_at: string;
  last_sender_id: string | null;
  last_preview: string;
  customer_read_at: string | null;
  worker_read_at: string | null;
  // Added by supabase/015_delete_chats.sql; missing until it has been run.
  customer_cleared_at?: string | null;
  worker_cleared_at?: string | null;
  created_at: string;
}

export const toConversation = (row: ConversationRow): Conversation => ({
  id: row.id,
  topic: row.topic ?? 'job',
  requestId: row.request_id,
  listingId: row.listing_id ?? null,
  jobTitle: row.job_title,
  customerId: row.customer_id,
  workerId: row.worker_id,
  customerName: row.customer_name,
  workerName: row.worker_name,
  status: row.status,
  offerAmount: toAmount(row.offer_amount),
  offerBy: row.offer_by,
  offerState: row.offer_state,
  lastMessageAt: row.last_message_at,
  lastSenderId: row.last_sender_id,
  lastPreview: row.last_preview,
  customerReadAt: row.customer_read_at,
  workerReadAt: row.worker_read_at,
  customerClearedAt: row.customer_cleared_at ?? null,
  workerClearedAt: row.worker_cleared_at ?? null,
  createdAt: row.created_at,
});

export interface ChatMessageRow {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  kind: ChatMessageKind;
  body: string;
  amount: number | string | null;
  created_at: string;
}

export const toChatMessage = (row: ChatMessageRow): ChatMessage => ({
  id: row.id,
  conversationId: row.conversation_id,
  senderId: row.sender_id,
  kind: row.kind,
  body: row.body,
  amount: toAmount(row.amount),
  createdAt: row.created_at,
});

export interface CommunityPostRow {
  id: string;
  author_id: string;
  author_name: string;
  author_role: Role | '';
  body: string;
  image_path: string | null;
  created_at: string;
  // Embedded counts: community_likes(count), community_comments(count).
  community_likes?: { count: number }[];
  community_comments?: { count: number }[];
}

export const toCommunityPost = (row: CommunityPostRow, likedByMe: boolean): CommunityPost => ({
  id: row.id,
  authorId: row.author_id,
  authorName: row.author_name,
  authorRole: row.author_role,
  body: row.body,
  imagePath: row.image_path,
  createdAt: row.created_at,
  likeCount: row.community_likes?.[0]?.count ?? 0,
  commentCount: row.community_comments?.[0]?.count ?? 0,
  likedByMe,
});

export interface MemberProfileRow {
  user_id: string;
  name: string;
  role: Role;
  is_business: boolean | null;
  business_name: string | null;
  headline: string;
  about: string;
  trades: string[] | null;
  area: string;
  travel_miles: number | null;
  days: string[] | null;
  photo_path: string | null;
  work_photos: string[] | null;
  visible: boolean;
  hidden_by_admin: boolean;
  member_since: string;
  completed_at: string | null;
  updated_at: string;
}

/** jobsAgreed comes from worker_jobs_agreed(), not from the row. */
export const toMemberProfile = (row: MemberProfileRow, jobsAgreed = 0): MemberProfile => ({
  userId: row.user_id,
  name: row.name,
  role: row.role,
  isBusiness: row.is_business ?? false,
  businessName: row.business_name ?? '',
  headline: row.headline,
  about: row.about,
  trades: row.trades ?? [],
  area: row.area,
  travelMiles: row.travel_miles,
  days: row.days ?? [],
  photoPath: row.photo_path,
  workPhotos: row.work_photos ?? [],
  visible: row.visible,
  hiddenByAdmin: row.hidden_by_admin,
  memberSince: row.member_since,
  completedAt: row.completed_at,
  updatedAt: row.updated_at,
  jobsAgreed,
});

export interface ChatGroupRow {
  id: string;
  name: string;
  description: string;
  kind: 'official' | 'member';
  created_by: string | null;
  created_by_name: string;
  member_count: number;
  last_message_at: string | null;
  last_preview: string;
  created_at: string;
}

export const toChatGroup = (row: ChatGroupRow): ChatGroup => ({
  id: row.id,
  name: row.name,
  description: row.description,
  kind: row.kind,
  createdBy: row.created_by,
  createdByName: row.created_by_name,
  memberCount: row.member_count,
  lastMessageAt: row.last_message_at,
  lastPreview: row.last_preview,
  createdAt: row.created_at,
});

export interface ChatGroupMessageRow {
  id: string;
  group_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: Role | '';
  body: string;
  image_path: string | null;
  created_at: string;
}

export const toChatGroupMessage = (row: ChatGroupMessageRow): ChatGroupMessage => ({
  id: row.id,
  groupId: row.group_id,
  senderId: row.sender_id,
  senderName: row.sender_name,
  senderRole: row.sender_role,
  body: row.body,
  imagePath: row.image_path,
  createdAt: row.created_at,
});

export interface CommunityCommentRow {
  id: string;
  post_id: string;
  author_id: string;
  author_name: string;
  author_role: Role | '';
  body: string;
  created_at: string;
}

export const toCommunityComment = (row: CommunityCommentRow): CommunityComment => ({
  id: row.id,
  postId: row.post_id,
  authorId: row.author_id,
  authorName: row.author_name,
  authorRole: row.author_role,
  body: row.body,
  createdAt: row.created_at,
});

/** Supabase error codes meaning a table or function does not exist yet (an SQL file has not been run). */
export const NOT_SET_UP_CODES = new Set(['PGRST202', 'PGRST205', '42P01', '42883']);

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
  payment_status?: PaymentStatus;
  paid_at?: string | null;
  expires_at?: string | null;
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
  ...toListing(row),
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

export const jobAdvertUpdate = jobAdvertInsert;

export interface MarketListingRow {
  id: string;
  seller_id: string;
  seller_name: string;
  category: MarketCategory;
  vehicle_type: VehicleType | null;
  title: string;
  description: string;
  condition: ItemCondition;
  price: number | string;
  location: string;
  vehicle_year: number | null;
  vehicle_mileage: string | null;
  photos: string[] | null;
  show_phone: boolean;
  status: ItemStatus;
  sold_at: string | null;
  payment_status: PaymentStatus;
  paid_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export const toMarketListing = (row: MarketListingRow): MarketListing => ({
  id: row.id,
  sellerId: row.seller_id,
  sellerName: row.seller_name,
  category: row.category,
  vehicleType: row.vehicle_type,
  title: row.title,
  description: row.description,
  condition: row.condition,
  price: Number(row.price),
  location: row.location,
  vehicleYear: row.vehicle_year,
  vehicleMileage: row.vehicle_mileage ?? '',
  photos: row.photos ?? [],
  showPhone: row.show_phone,
  status: row.status,
  soldAt: row.sold_at,
  ...toListing(row),
  createdAt: row.created_at,
});

/** What the Sell form saves. Vehicle details are only kept for work vehicles. */
export const marketListingWrite = (input: NewMarketListing, photos: string[]) => {
  const vehicle = input.category === 'vehicles';
  return {
    category: input.category,
    vehicle_type: vehicle ? input.vehicleType : null,
    title: input.title,
    description: input.description,
    condition: input.condition,
    price: input.price,
    location: input.location,
    vehicle_year: vehicle ? input.vehicleYear : null,
    vehicle_mileage: vehicle && input.vehicleMileage ? input.vehicleMileage : null,
    photos,
    show_phone: input.showPhone,
  };
};

export interface ShopProductRow {
  id: string;
  title: string;
  description: string;
  category: MarketCategory;
  condition: ItemCondition;
  price: number | string;
  delivery_price: number | string | null;
  collection_available: boolean;
  collection_note: string | null;
  stock: number;
  /** Worked out by the database: see available_stock in supabase/009_shop.sql. */
  available_stock?: number | null;
  photos: string[] | null;
  published: boolean;
  created_at: string;
}

/** Products with how many can be bought right now. */
export const SHOP_PRODUCT_COLUMNS = '*,available_stock';

export const toShopProduct = (row: ShopProductRow): ShopProduct => ({
  id: row.id,
  title: row.title,
  description: row.description,
  category: row.category,
  condition: row.condition,
  price: Number(row.price),
  deliveryPrice: row.delivery_price === null ? null : Number(row.delivery_price),
  collectionAvailable: row.collection_available,
  collectionNote: row.collection_note ?? '',
  stock: row.stock,
  available: row.available_stock ?? row.stock,
  photos: row.photos ?? [],
  published: row.published,
  createdAt: row.created_at,
});

export const shopProductWrite = (input: NewShopProduct, photos: string[]) => ({
  title: input.title,
  description: input.description,
  category: input.category,
  condition: input.condition,
  price: input.price,
  delivery_price: input.deliveryPrice,
  collection_available: input.collectionAvailable,
  collection_note: input.collectionAvailable ? input.collectionNote : '',
  stock: input.stock,
  photos,
  published: input.published,
});

export interface ShopOrderItemRow {
  id: string;
  product_id: string | null;
  title: string;
  photo: string | null;
  unit_pence: number;
  quantity: number;
}

export interface ShopOrderRow {
  id: string;
  order_number: number;
  user_id: string | null;
  buyer_name: string;
  buyer_email: string;
  status: ShopOrderStatus;
  fulfilment: Fulfilment;
  items_pence: number;
  delivery_pence: number;
  total_pence: number;
  ship_name: string | null;
  ship_line1: string | null;
  ship_line2: string | null;
  ship_city: string | null;
  ship_postcode: string | null;
  ship_country: string | null;
  phone: string | null;
  staff_note: string | null;
  created_at: string;
  paid_at: string | null;
  dispatched_at: string | null;
  completed_at: string | null;
  shop_order_items: ShopOrderItemRow[] | null;
}

/** Orders with their items, newest first. */
export const SHOP_ORDER_COLUMNS = '*,shop_order_items(*)';

export const toShopOrder = (row: ShopOrderRow): ShopOrder => ({
  id: row.id,
  orderNumber: row.order_number,
  userId: row.user_id,
  buyerName: row.buyer_name,
  buyerEmail: row.buyer_email,
  status: row.status,
  fulfilment: row.fulfilment,
  itemsPence: row.items_pence,
  deliveryPence: row.delivery_pence,
  totalPence: row.total_pence,
  shipping: row.ship_line1
    ? {
        name: row.ship_name ?? '',
        line1: row.ship_line1,
        line2: row.ship_line2 ?? '',
        city: row.ship_city ?? '',
        postcode: row.ship_postcode ?? '',
        country: row.ship_country ?? '',
      }
    : null,
  phone: row.phone ?? '',
  staffNote: row.staff_note ?? '',
  createdAt: row.created_at,
  paidAt: row.paid_at,
  dispatchedAt: row.dispatched_at,
  completedAt: row.completed_at,
  items: (row.shop_order_items ?? []).map((item) => ({
    id: item.id,
    productId: item.product_id,
    title: item.title,
    photo: item.photo,
    unitPence: item.unit_pence,
    quantity: item.quantity,
  })),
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
  cv_path?: string | null;
  cover_path?: string | null;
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
  cvPath: row.cv_path ?? undefined,
  coverPath: row.cover_path ?? undefined,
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
  // Only sent with a file, so applying still works before 007_payments.sql is run.
  ...(input.cvPath ? { cv_path: input.cvPath } : {}),
  ...(input.coverPath ? { cover_path: input.coverPath } : {}),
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
