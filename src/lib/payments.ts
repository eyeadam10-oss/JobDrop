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
