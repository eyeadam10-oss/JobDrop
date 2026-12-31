// Paying posting fees through JobDrop's server code (worker/index.ts), which talks to Stripe.
import { supabase } from './supabase';
import type { BasketLine, Fulfilment, PostKind } from '@/types';

export async function callApi<T>(path: string, body: unknown, token?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('JobDrop could not reach the payment service. Check your internet connection and try again.');
  }
  const result = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !result) throw new Error(result?.error || 'The payment service is not available right now. Please try again in a minute.');
  return result;
}

/** Sends the poster to Stripe's secure payment page for a draft post. Stripe sends them back to /?payment=… afterwards. */
export async function startCheckout(kind: PostKind, id: string): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Please log in again to pay for your post.');
  const { url } = await callApi<{ url: string }>('/api/checkout', { kind, id }, token);
  window.location.assign(url);
}

export interface PaymentResult {
  /** published / already_recorded: the post is live. unpaid: Stripe has not taken the money (yet). post_missing: the post was removed. */
  status: 'published' | 'already_recorded' | 'unpaid' | 'post_missing';
  kind: PostKind;
  postId: string;
}

/** After Stripe sends the payer back: makes sure the paid post is published. */
export const confirmPayment = (sessionId: string) => callApi<PaymentResult>('/api/confirm', { sessionId });

export type PaymentReturn = { outcome: 'success'; kind: PostKind; sessionId: string } | { outcome: 'cancelled'; kind: PostKind };

/** What Stripe sent the payer back with: ?payment=success&kind=…&session_id=… or ?payment=cancelled&kind=…. */
export function readPaymentReturn(): PaymentReturn | null {
  const params = new URLSearchParams(window.location.search);
  const payment = params.get('payment');
  const kind = params.get('kind');
  const sessionId = params.get('session_id');
  if (kind !== 'quick' && kind !== 'advert' && kind !== 'listing') return null;
  if (payment === 'success' && sessionId) return { outcome: 'success', kind, sessionId };
  if (payment === 'cancelled') return { outcome: 'cancelled', kind };
  return null;
}

// ---------------------------------------------------------------------
// Bundles: several posts paid for together (supabase/025_posting_prices_and_bundles.sql)
// ---------------------------------------------------------------------

/** Pages a bundle buyer can be sent back to. Keep in step with BUNDLE_BACK_PAGES in worker/index.ts. */
export const BUNDLE_BACK_PAGES = ['market-sell', 'my-listings', 'jobs-advertise', 'my-adverts'] as const;
export type BundleBackPage = (typeof BUNDLE_BACK_PAGES)[number];
const isBundleBackPage = (value: string | null): value is BundleBackPage => (BUNDLE_BACK_PAGES as readonly (string | null)[]).includes(value);

/** Sends the member to Stripe's secure payment page for a bundle. Stripe sends them back to /?bundle=… afterwards, then to `back`. */
export async function startBundleCheckout(bundleId: string, back: BundleBackPage): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Please log in again to buy a bundle.');
  const { url } = await callApi<{ url: string }>('/api/bundle-checkout', { bundleId, back }, token);
  window.location.assign(url);
}

export interface BundlePaymentResult {
  /** credited / already_recorded: the posts are on their account. unpaid: Stripe has not taken the money (yet). account_missing: the account was deleted. */
  status: 'credited' | 'already_recorded' | 'unpaid' | 'account_missing';
  kind: 'advert' | 'listing';
  /** How many posts the bundle added. */
  posts: number;
  /** How many of that kind they have left now. */
  credits: number;
}

/** After Stripe sends the buyer back: makes sure the bundle's posts were added to their account. */
export const confirmBundlePayment = (sessionId: string) => callApi<BundlePaymentResult>('/api/bundle-confirm', { sessionId });

export type BundleReturn =
  | { outcome: 'success'; kind: 'advert' | 'listing'; back: BundleBackPage; sessionId: string }
  | { outcome: 'cancelled'; kind: 'advert' | 'listing'; back: BundleBackPage };

/** What Stripe sent a bundle buyer back with: ?bundle=success&for=…&back=…&session_id=… or ?bundle=cancelled&for=…&back=…. */
export function readBundleReturn(): BundleReturn | null {
  const params = new URLSearchParams(window.location.search);
  const bundle = params.get('bundle');
  const kind = params.get('for');
  const sessionId = params.get('session_id');
  const backParam = params.get('back');
  if (kind !== 'advert' && kind !== 'listing') return null;
  const back: BundleBackPage = isBundleBackPage(backParam) ? backParam : kind === 'advert' ? 'my-adverts' : 'my-listings';
  if (bundle === 'success' && sessionId) return { outcome: 'success', kind, back, sessionId };
  if (bundle === 'cancelled') return { outcome: 'cancelled', kind, back };
  return null;
}

// ---------------------------------------------------------------------
// JobDrop Shop
// ---------------------------------------------------------------------

/** Holds the basket's items and sends the buyer to Stripe's secure payment page. Stripe sends them back to /?shop=… afterwards. */
export async function startShopCheckout(items: BasketLine[], fulfilment: Fulfilment): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Please log in again to pay for your order.');
  const { url } = await callApi<{ url: string }>('/api/shop-checkout', { items, fulfilment }, token);
  window.location.assign(url);
}

export interface ShopPaymentResult {
  /** paid / already_recorded: the order is paid. unpaid: Stripe has not taken the money (yet). order_missing: the order was not found. */
  status: 'paid' | 'already_recorded' | 'unpaid' | 'order_missing';
  orderId: string;
  orderNumber: number | null;
}

/** After Stripe sends the buyer back: makes sure the order is marked as paid. */
export const confirmShopPayment = (sessionId: string) => callApi<ShopPaymentResult>('/api/shop-confirm', { sessionId });

/** The buyer came back without paying: lets go of the items held for them, so others can buy them. Returns the order's status. */
export async function cancelShopCheckout(orderId: string): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return 'pending';
  const { status } = await callApi<{ status: string }>('/api/shop-cancel', { orderId }, token);
  return status;
}

export type ShopReturn = { outcome: 'success'; sessionId: string } | { outcome: 'cancelled'; orderId: string };

/** What Stripe sent the buyer back with: ?shop=success&session_id=… or ?shop=cancelled&order=…. */
export function readShopReturn(): ShopReturn | null {
  const params = new URLSearchParams(window.location.search);
  const shop = params.get('shop');
  const sessionId = params.get('session_id');
  const orderId = params.get('order');
  if (shop === 'success' && sessionId) return { outcome: 'success', sessionId };
  if (shop === 'cancelled' && orderId) return { outcome: 'cancelled', orderId };
  return null;
}

/** Takes Stripe's details out of the address bar, so a reload doesn't handle them again. */
export function clearPaymentReturn(): void {
  if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
}
