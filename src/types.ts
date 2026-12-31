export type Trade =
  | 'Cleaner'
  | 'Car Detailer'
  | 'Landscaper'
  | 'Builder'
  | 'Gardener'
  | 'Plumber'
  | 'Electrician'
  | 'Painter & Decorator'
  | 'Carpenter'
  | 'Roofer'
  | 'Plasterer'
  | 'Tiler'
  | 'Handyman'
  | 'Removals'
  | 'Window Cleaner';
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
  | 'market'
  | 'market-sell'
  | 'my-listings'
  | 'shop'
  | 'shop-basket'
  | 'my-orders'
  | 'build'
  | 'build-ready'
  | 'build-offer'
  | 'build-purchases'
  | 'build-contact'
  | 'chat'
  | 'community'
  | 'workers'
  | 'profile'
  | 'my-profile'
  | 'settings'
  | 'admin'
  | 'terms'
  | 'privacy'
  | 'guide';
export type JobView = 'dashboard' | 'advertise';

/** quick: a quick job (free); advert: a job advert; listing: a Marketplace item. Their prices: src/features/fees/postingFees.ts. */
export type PostKind = 'quick' | 'advert' | 'listing';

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
  /** Which notification emails this member wants (Settings → Email notifications). */
  emailPrefs: EmailPrefs;
}

export interface EmailPrefs {
  /** New chat messages and offers. */
  messages: boolean;
  /** New applications to their job adverts. */
  applications: boolean;
  /** A post is about to end. */
  reminders: boolean;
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

/** Marketplace sections (see src/features/market/marketOptions.ts for their names). */
export type MarketCategory = 'vehicles' | 'tools' | 'workwear' | 'equipment' | 'other';
/** Kinds of work vehicle. Ordinary cars can't be listed. */
export type VehicleType = 'van' | 'pickup' | 'tipper' | 'lorry' | 'tractor' | 'plant' | 'trailer' | 'other_vehicle';
export type ItemCondition = 'new' | 'like_new' | 'good' | 'fair' | 'spares';
export type ItemStatus = 'available' | 'sold';

/** Something a member is selling on the Marketplace (see supabase/008_marketplace.sql). */
export interface MarketListing extends Listing {
  id: string;
  sellerId: string;
  sellerName: string;
  category: MarketCategory;
  /** Only for work vehicles. */
  vehicleType: VehicleType | null;
  title: string;
  description: string;
  condition: ItemCondition;
  /** Asking price in pounds. */
  price: number;
  location: string;
  vehicleYear: number | null;
  /** e.g. "85,000 miles" or "2,300 hours"; empty when not given. */
  vehicleMileage: string;
  /** Paths in the public "marketplace" storage bucket; the first is the cover photo. */
  photos: string[];
  /** Logged-in members can ask to see the seller's phone number. */
  showPhone: boolean;
  status: ItemStatus;
  soldAt: string | null;
  createdAt: string;
}

/** Something JobDrop itself sells in the JobDrop Shop (see supabase/009_shop.sql). */
export interface ShopProduct {
  id: string;
  title: string;
  description: string;
  category: MarketCategory;
  condition: ItemCondition;
  /** Price in pounds. */
  price: number;
  /** Delivery price in pounds; 0 is free delivery, null means collection only. */
  deliveryPrice: number | null;
  collectionAvailable: boolean;
  /** e.g. "Collect from Bristol, BS7"; empty when not given. */
  collectionNote: string;
  /** How many JobDrop has. */
  stock: number;
  /** How many can be bought right now: the stock, minus items held for people paying. */
  available: number;
  /** Paths in the public "shop" storage bucket; the first is the cover photo. */
  photos: string[];
  /** Hidden products are only seen by staff. */
  published: boolean;
  createdAt: string;
}

export type Fulfilment = 'delivery' | 'collection';
export type ShopOrderStatus = 'pending' | 'paid' | 'dispatched' | 'ready' | 'completed' | 'cancelled' | 'refunded';

export interface ShopOrderItem {
  id: string;
  productId: string | null;
  title: string;
  photo: string | null;
  unitPence: number;
  quantity: number;
}

export interface ShippingAddress {
  name: string;
  line1: string;
  line2: string;
  city: string;
  postcode: string;
  country: string;
}

/** An order from the JobDrop Shop. Amounts are in pence, as Stripe charged them. */
export interface ShopOrder {
  id: string;
  orderNumber: number;
  userId: string | null;
  buyerName: string;
  buyerEmail: string;
  status: ShopOrderStatus;
  fulfilment: Fulfilment;
  itemsPence: number;
  deliveryPence: number;
  totalPence: number;
  /** For deliveries, once paid. */
  shipping: ShippingAddress | null;
  phone: string;
  /** Seen only by staff. */
  staffNote: string;
  createdAt: string;
  paidAt: string | null;
  dispatchedAt: string | null;
  completedAt: string | null;
  items: ShopOrderItem[];
}

/** One product in the basket, kept on this device until the order is paid. */
export interface BasketLine {
  productId: string;
  quantity: number;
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
 * A private chat between two members (see supabase/004_communication.sql and 008_marketplace.sql).
 * job: a customer and one Worker about one quick job. item: a seller and one buyer about one Marketplace item.
 * direct: a member who wrote to a worker or business from their profile (customer = who wrote first, worker = who they wrote to).
 * open: being discussed · accepted: price agreed (for a job, this Worker got it) · declined: the poster said no ·
 * withdrawn: the Worker or buyer pulled out · closed: the job or item went to someone else, was sold or was removed.
 */
export type ChatStatus = 'open' | 'accepted' | 'declined' | 'withdrawn' | 'closed';
export type OfferState = 'pending' | 'accepted' | 'declined';
export type ChatTopic = 'job' | 'item' | 'direct';

export interface Conversation {
  id: string;
  topic: ChatTopic;
  requestId: string | null;
  listingId: string | null;
  /** e.g. "Cleaner · Bristol, BS7", or for an item "Ford Transit · £8,500". */
  jobTitle: string;
  /** The person who posted: the customer, or for an item the seller. */
  customerId: string;
  /** The person who replied: the Worker, or for an item the buyer. */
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
  /** When each person last deleted the chat from their list (supabase/015_delete_chats.sql); null if never. */
  customerClearedAt: string | null;
  workerClearedAt: string | null;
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

/** A group chat in the Community: a JobDrop room or a group a member started. */
export interface ChatGroup {
  id: string;
  name: string;
  description: string;
  kind: 'official' | 'member';
  /** Null once the person who started it has deleted their account. */
  createdBy: string | null;
  createdByName: string;
  memberCount: number;
  lastMessageAt: string | null;
  lastPreview: string;
  createdAt: string;
}

export interface ChatGroupMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderRole: Role | '';
  body: string;
  /** Path of the photo in the "community" storage bucket. */
  imagePath: string | null;
  createdAt: string;
}

/**
 * Every account's profile (supabase/013_member_profiles.sql), shown from names around the site.
 * Logged-in members can see every profile; workers and businesses can also show theirs to
 * everyone. Never holds a phone number or email address.
 */
export interface MemberProfile {
  userId: string;
  name: string;
  role: Role;
  /** Customers / employers hiring for a business. */
  isBusiness: boolean;
  businessName: string;
  /** Workers: e.g. "Reliable plumber". Businesses: what the business does. */
  headline: string;
  about: string;
  /** Workers only: up to 5, in the order chosen. Usually from TRADES. */
  trades: string[];
  area: string;
  /** Workers only: how far they travel for work, in miles; null if they didn't say. */
  travelMiles: number | null;
  /** Workers only: days they usually work, Mon … Sun. */
  days: string[];
  /** Paths in the "worker-photos" storage bucket (used for every profile's photos). */
  photoPath: string | null;
  workPhotos: string[];
  /** Shown to everyone, not just members (workers and businesses only). */
  visible: boolean;
  hiddenByAdmin: boolean;
  memberSince: string;
  /** When the member first finished My profile; null until then. */
  completedAt: string | null;
  updatedAt: string;
  /** Workers: quick jobs agreed on JobDrop (an offer accepted in Chat). */
  jobsAgreed: number;
}

/** What a member fills in on My profile. Fields that don't apply to their role are ignored. */
export interface ProfileInput {
  headline: string;
  about: string;
  trades: string[];
  area: string;
  travelMiles: number | null;
  days: string[];
  visible: boolean;
  isBusiness: boolean;
  businessName: string;
}

/** Preferences kept in this browser only. */
export interface AppSettings {
  defaultLocation: string;
  preferredContact: ContactChannel;
}

// Shapes the forms submit; the database fills in ids, owners, timestamps, statuses and payments.
export type NewServiceRequest = Omit<ServiceRequest, 'id' | 'posterId' | 'name' | 'status' | 'acceptedWorkerId' | 'createdAt' | keyof Listing>;
export type NewWorker = Omit<Worker, 'id' | 'userId'>;
export type NewJobAdvert = Omit<JobAdvert, 'id' | 'posterId' | 'applicationCount' | 'createdAt' | keyof Listing>;
/** A Marketplace item as the Sell form gives it; photos are uploaded separately (see ListingPhotos). */
export type NewMarketListing = Omit<MarketListing, 'id' | 'sellerId' | 'sellerName' | 'photos' | 'status' | 'soldAt' | 'createdAt' | keyof Listing>;
/** A Shop product as staff fill it in; photos are uploaded separately. */
export type NewShopProduct = Omit<ShopProduct, 'id' | 'available' | 'photos' | 'createdAt'>;
export type NewJobApplication = Omit<JobApplication, 'id' | 'applicantId' | 'createdAt'>;
export type NewComplaintReport = Omit<ComplaintReport, 'id' | 'status' | 'createdAt'>;

/** Files chosen in the application form, uploaded when it is sent. */
export interface ApplicationFiles {
  cv?: File;
  cover?: File;
}

/** Photos in the Sell form (or a Shop product form), in order: ones already uploaded (by path) and new ones to upload. */
export type ListingPhoto = { kind: 'saved'; path: string } | { kind: 'new'; file: File; previewUrl: string };

/** What someone would like JobDrop Build to make for their business (supabase/016_jobdrop_build.sql). */
export type BuildNeed = 'website' | 'hr' | 'rota' | 'inventory' | 'booking' | 'shop' | 'spreadsheet' | 'other';
/** Where a JobDrop Build request is up to: new → contacted → quoted → in_progress → done, or declined. */
export type BuildStatus = 'new' | 'contacted' | 'quoted' | 'in_progress' | 'done' | 'declined';

/** A message sent from the JobDrop Build page. Only the JobDrop team can see these. */
export interface BuildRequest {
  id: string;
  /** The sender's JobDrop account, if they were logged in. */
  userId: string | null;
  name: string;
  business: string;
  email: string;
  phone: string;
  website: string;
  needs: BuildNeed[];
  message: string;
  /** The ready-made product the request is about, if any. */
  productId: string | null;
  status: BuildStatus;
  staffNote: string;
  createdAt: string;
  updatedAt: string;
}

/** What the JobDrop Build form sends to the server (worker/index.ts, POST /api/build-request). */
export interface BuildRequestForm {
  name: string;
  business: string;
  email: string;
  phone: string;
  website: string;
  needs: BuildNeed[];
  message: string;
  /** The ready-made product they are asking about, if any. */
  productId?: string | null;
}

/** A ready-made JobDrop Build product (supabase/017_build_products.sql). Prices are in pence. */
export interface BuildProduct {
  id: string;
  title: string;
  summary: string;
  description: string;
  category: BuildNeed;
  pricePence: number;
  includes: string[];
  /** Paths in the public "build" bucket; the first is the cover photo. */
  photos: string[];
  /** A file buyers download after paying (private "build-downloads" bucket). */
  downloadPath: string | null;
  downloadName: string | null;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

/** What the team fills in to add or change a ready-made product (photos and the file are handled separately). */
export interface NewBuildProduct {
  title: string;
  summary: string;
  description: string;
  category: BuildNeed;
  pricePence: number;
  includes: string[];
  published: boolean;
}

/** The download file in the product form: kept, a new one to upload, or none. */
export type BuildDownload = { kind: 'saved'; path: string; name: string } | { kind: 'new'; file: File } | null;

/** paid: new, to set up · in_progress: being set up · done · cancelled · refunded. */
export type BuildOrderStatus = 'paid' | 'in_progress' | 'done' | 'cancelled' | 'refunded';

/** A paid JobDrop Build order (a ready-made product or a personal offer). */
export interface BuildOrder {
  id: string;
  orderNumber: number;
  userId: string | null;
  productId: string | null;
  offerId: string | null;
  title: string;
  photo: string | null;
  amountPence: number;
  downloadPath: string | null;
  downloadName: string | null;
  buyerName: string;
  buyerEmail: string;
  phone: string | null;
  status: BuildOrderStatus;
  staffNote: string;
  createdAt: string;
  paidAt: string | null;
}

/** A price the team set for one person. Only the team sees these in full. */
export interface BuildOffer {
  id: string;
  requestId: string | null;
  productId: string | null;
  title: string;
  details: string;
  pricePence: number;
  status: 'open' | 'paid' | 'withdrawn';
  expiresAt: string;
  createdAt: string;
  paidAt: string | null;
}

/** What the person with an offer's link sees. */
export interface BuildOfferView {
  id: string;
  title: string;
  details: string;
  pricePence: number;
  status: 'open' | 'paid' | 'withdrawn' | 'expired';
  expiresAt: string;
  product: { id: string; title: string; category: BuildNeed; photos: string[]; downloadName: string | null; published: boolean } | null;
}

// ---- Feedback about the website (supabase/018_feedback.sql) ----

/** idea: "An idea", problem: "Something isn't working", praise: "Something I like", other. */
export type FeedbackKind = 'idea' | 'problem' | 'praise' | 'other';

/** new → read (seen by the team) → done (dealt with). */
export type FeedbackStatus = 'new' | 'read' | 'done';

/** One piece of feedback, as the JobDrop team sees it in Admin Control. */
export interface SiteFeedback {
  id: string;
  /** Set when the sender was logged in. */
  userId: string | null;
  kind: FeedbackKind;
  message: string;
  /** The page they were on, e.g. "Quick Jobs". */
  page: string;
  status: FeedbackStatus;
  staffNote: string;
  createdAt: string;
  updatedAt: string;
}
