// Posting fees and how long posts stay live. Keep in step with worker/index.ts,
// supabase/007_payments.sql, 008_marketplace.sql, 019_market_until_sold.sql and section 1.5 of the Terms (src/features/legal/terms.ts).
// The advert and listing prices here are the standard ones. The team can switch those fees off
// (supabase/024_posting_fees.sql) and set what they cost, with sales (025_posting_prices_and_bundles.sql),
// in Admin Control, so pages show usePostingFees().fee(kind) instead.
import type { PaymentStatus, PostKind } from '@/types';

export interface PostingFee {
  price: string;
  free: boolean;
  days: number;
  duration: string;
}

/**
 * The standard prices, and how long each kind of post stays live. Use usePostingFees().fee(kind) for what
 * posting a Job Advert or a Marketplace item costs right now.
 */
export const POSTING_FEES: Record<PostKind, PostingFee> = {
  // Free since supabase/014_free_quick_jobs.sql.
  quick: { price: 'Free', free: true, days: 14, duration: 'until someone picks it up, or 14 days' },
  advert: { price: '£5', free: false, days: 30, duration: 'for 30 days' },
  // No end date since supabase/019_market_until_sold.sql: an item stays up until it sells or the seller removes it.
  listing: { price: '£1', free: false, days: 0, duration: 'until it sells or you remove it' },
};

/** Said wherever Marketplace fees are explained. Pass what listing costs now: usePostingFees().fee('listing'). */
export const noCommissionText = (fee: { free: boolean; price: string }) =>
  fee.free
    ? 'Listing is free right now, and JobDrop takes no commission when your item sells: you keep the full price.'
    : `JobDrop takes no commission when your item sells: the ${fee.price} listing fee is all you pay, and you keep the full price.`;

export type ListingState = 'draft' | 'live' | 'expired';

interface Listed {
  paymentStatus: PaymentStatus;
  expiresAt: string | null;
}

/** Draft: not paid (or, for a free quick job, not published) yet. Live: published and not past its end date. Expired: its time is up. */
export function listingState(post: Listed, now = Date.now()): ListingState {
  if (post.paymentStatus !== 'paid') return 'draft';
  // No end date: a paid Marketplace item stays up until it sells or the seller removes it.
  if (post.expiresAt === null) return 'live';
  return new Date(post.expiresAt).getTime() > now ? 'live' : 'expired';
}

/** A live post can be paid for again in its last few days. Keep in step with EXTEND_WINDOW_DAYS in worker/index.ts. */
export const EXTEND_DAYS = 3;

/** Live and ending within EXTEND_DAYS: paying again now adds the time on after its current end. */
export function endsSoon(post: Listed, now = Date.now()): boolean {
  if (listingState(post, now) !== 'live' || post.expiresAt === null) return false;
  return new Date(post.expiresAt).getTime() - now <= EXTEND_DAYS * 24 * 60 * 60 * 1000;
}

/** Shown on the dashboards and counted on the front page. */
export const isLive = (post: Listed) => listingState(post) === 'live';

/** Ever paid for, live or not: what Admin Control counts as posted. */
export const isPaid = (post: Listed) => post.paymentStatus === 'paid';

/** A timestamp as a date in this browser's time zone, e.g. "1 January 2027". */
export const formatLongDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
