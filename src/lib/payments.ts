// Paying posting fees through JobDrop's server code (worker/index.ts), which talks to Stripe.
import { supabase } from './supabase';
import type { PostKind } from '@/types';

async function callApi<T>(path: string, body: unknown, token?: string): Promise<T> {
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

/** Takes Stripe's details out of the address bar, so a reload doesn't handle them again. */
export function clearPaymentReturn(): void {
  if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
}
