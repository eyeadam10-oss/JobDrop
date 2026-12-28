// Posting fees for LocalBridge quick jobs and JobAlert job adverts.
// Whether they are charged is switched on and off in Admin Control → Payments
// (stored in the site_settings table, see supabase/005_payments.sql).

import { formatPrice } from '@/lib/utils';

export type PostingSection = 'quickJob' | 'jobAdvert';

export interface PaymentSettings {
  enabled: boolean;
  quickJobFee: number;
  jobAdvertFee: number;
}

/** Used until the settings load, or when supabase/005_payments.sql has not been run: posting is free. */
export const FREE_POSTING: PaymentSettings = { enabled: false, quickJobFee: 0, jobAdvertFee: 0 };

/**
 * Set to true once a payment provider (e.g. Stripe Checkout) is connected in payPostingFee below.
 * Until then, turning payments on pauses paid posting instead of letting posts through unpaid.
 */
export const PAYMENT_PROVIDER_CONNECTED = false;

/** The fee to post in a section right now; 0 means posting is free. */
export function postingFee(settings: PaymentSettings, section: PostingSection): number {
  if (!settings.enabled) return 0;
  return section === 'quickJob' ? settings.quickJobFee : settings.jobAdvertFee;
}

/**
 * Takes the posting fee before a post is published. Resolves when paid; throws a message to show otherwise.
 * This is the one place to connect a payment provider.
 */
export async function payPostingFee(section: PostingSection, amount: number): Promise<void> {
  if (amount <= 0) return;
  if (!PAYMENT_PROVIDER_CONNECTED) {
    const what = section === 'quickJob' ? 'quick jobs' : 'job adverts';
    throw new Error(`Posting ${what} costs ${formatPrice(amount)}, but online payment is not available yet. Please try again later.`);
  }
  // Connect the payment provider here, e.g. start a Stripe Checkout session and wait for it to succeed.
  throw new Error('Payment could not be taken. Please try again.');
}
