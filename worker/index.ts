/**
 * JobDrop's server code, run by Cloudflare in front of the website.
 *
 * Only addresses starting with /api/ come here (see wrangler.jsonc); everything
 * else is the website itself, served from ./dist.
 *
 *   POST /api/checkout        start paying for a draft post (quick job, job advert or Marketplace listing): returns a Stripe Checkout address
 *   POST /api/confirm         after Stripe sends the payer back: publish the post if it is paid
 *   POST /api/stripe-webhook  Stripe's own notice of a payment (publishes it even if the payer never comes back)
 *   GET  /api/health          which settings are in place (yes/no only, never the values)
 *
 * Secrets, set in Cloudflare (Workers → jobdrop → Settings → Variables and Secrets),
 * or for local testing in a .dev.vars file that is never committed:
 *   STRIPE_SECRET_KEY      sk_test_… or sk_live_…
 *   STRIPE_WEBHOOK_SECRET  whsec_…
 *   SUPABASE_SECRET_KEY    sb_secret_… (Supabase → Project Settings → API Keys)
 */

interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  SITE_URL: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  SUPABASE_SECRET_KEY?: string;
}

type PostKind = 'quick' | 'advert' | 'listing';

/** What each kind of post costs and how long it stays live. Keep in step with src/lib/listing.ts and the Terms. */
const PRICES: Record<PostKind, { pence: number; days: number; table: string; name: string; columns: string }> = {
  quick: {
    pence: 100,
    days: 14,
    table: 'service_requests',
    name: 'Quick Job listing (14 days)',
    columns: 'id,poster_id,payment_status,expires_at,status,trade,location',
  },
  advert: {
    pence: 500,
    days: 30,
    table: 'job_adverts',
    name: 'Job Advert listing (30 days)',
    columns: 'id,poster_id,payment_status,expires_at,title,employer,location',
  },
  listing: {
    pence: 100,
    days: 30,
    table: 'marketplace_listings',
    name: 'Marketplace listing (30 days)',
    // The seller is called poster_id here, like on the other posts.
    columns: 'id,poster_id:seller_id,payment_status,expires_at,status,title,location',
  },
};

const isPostKind = (value: unknown): value is PostKind => value === 'quick' || value === 'advert' || value === 'listing';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]+$/;

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    try {
      if (pathname === '/api/health' && request.method === 'GET') return health(env);
      if (request.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
      if (pathname === '/api/checkout') return await checkout(request, env);
      if (pathname === '/api/confirm') return await confirm(request, env);
      if (pathname === '/api/stripe-webhook') return await webhook(request, env);
      throw new HttpError(404, 'Not found.');
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status);
      console.error(error);
      return json({ error: 'Something went wrong on our side. Please try again in a minute.' }, 500);
    }
  },
};

function health(env: Env): Response {
  return json({
    stripe: Boolean(env.STRIPE_SECRET_KEY),
    stripeMode: env.STRIPE_SECRET_KEY?.startsWith('sk_live_') ? 'live' : env.STRIPE_SECRET_KEY ? 'test' : null,
    webhook: Boolean(env.STRIPE_WEBHOOK_SECRET),
    supabase: Boolean(env.SUPABASE_SECRET_KEY),
  });
}

function requireSetup(env: Env): { stripeKey: string; supabaseKey: string } {
  if (!env.STRIPE_SECRET_KEY || !env.SUPABASE_SECRET_KEY) {
    throw new HttpError(503, "Payments aren't switched on yet. Your post is saved as a draft; please try again later.");
  }
  return { stripeKey: env.STRIPE_SECRET_KEY, supabaseKey: env.SUPABASE_SECRET_KEY };
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    if (body && typeof body === 'object') return body as Record<string, unknown>;
  } catch {
    // Fall through.
  }
  throw new HttpError(400, 'The request could not be read.');
}

// ---------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------

/** Headers for calls made as the server itself. New secret keys go in apikey only; an old service_role key is a JWT and also goes in Authorization. */
function serviceHeaders(key: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_secret_')) headers.Authorization = `Bearer ${key}`;
  return headers;
}

/** The logged-in member who sent this request, from their login token. */
async function currentUser(request: Request, env: Env): Promise<{ id: string; email: string }> {
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) throw new HttpError(401, 'Please log in to pay for a post.');
  const response = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new HttpError(401, 'Your login has expired. Please log in again.');
  const user = (await response.json()) as { id?: string; email?: string };
  if (!user.id) throw new HttpError(401, 'Your login has expired. Please log in again.');
  return { id: user.id, email: user.email ?? '' };
}

interface PostRow {
  id: string;
  poster_id: string;
  payment_status: 'draft' | 'paid';
  expires_at: string | null;
  status?: string;
  trade?: string;
  location: string;
  title?: string;
  employer?: string;
}

async function findPost(kind: PostKind, id: string, supabaseKey: string, env: Env): Promise<PostRow | null> {
  const { table, columns } = PRICES[kind];
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?id=eq.${id}&select=${columns}`, {
    headers: serviceHeaders(supabaseKey),
  });
  if (!response.ok) {
    console.error('Supabase read failed', response.status, await response.text());
    throw new HttpError(502, 'JobDrop could not find your post just now. Please try again.');
  }
  const rows = (await response.json()) as PostRow[];
  return rows[0] ?? null;
}

// ---------------------------------------------------------------------
// Stripe
// ---------------------------------------------------------------------

interface CheckoutSession {
  id: string;
  url: string | null;
  mode: string;
  payment_status: string;
  amount_total: number | null;
  currency: string | null;
  payment_intent: string | null;
  metadata: Record<string, string> | null;
}

async function stripe<T>(stripeKey: string, path: string, form?: Record<string, string>): Promise<T> {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: form ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${stripeKey}`, ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  const body = (await response.json()) as T & { error?: { message?: string } };
  if (!response.ok) {
    console.error('Stripe request failed', response.status, body.error?.message);
    throw new HttpError(502, 'The payment service is not answering right now. Please try again in a minute.');
  }
  return body;
}

/** The address to send the payer back to: this site (or the local preview), never anywhere else. */
function returnBase(request: Request, env: Env): string {
  const origin = request.headers.get('Origin');
  const allowed = [new URL(request.url).origin, env.SITE_URL, 'http://localhost:5173'];
  return origin && allowed.includes(origin) ? origin : env.SITE_URL;
}

async function checkout(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const kind = isPostKind(body.kind) ? body.kind : null;
  const id = typeof body.id === 'string' && UUID.test(body.id) ? body.id : null;
  if (!kind || !id) throw new HttpError(400, 'Choose a post to pay for.');

  const { stripeKey, supabaseKey } = requireSetup(env);
  const user = await currentUser(request, env);
  const post = await findPost(kind, id, supabaseKey, env);
  if (!post || post.poster_id !== user.id) throw new HttpError(404, 'That post was not found. It may have been removed.');

  const live = post.payment_status === 'paid' && post.expires_at !== null && new Date(post.expires_at).getTime() > Date.now();
  if (live) throw new HttpError(409, 'This post is already live, so there is nothing to pay.');
  if (kind === 'quick' && post.status === 'matched') throw new HttpError(409, 'This job has already been given to a Worker.');
  if (kind === 'listing' && post.status === 'sold') throw new HttpError(409, 'This item is marked as sold. Mark it as available again first.');

  const price = PRICES[kind];
  const description =
    kind === 'quick' ? `${post.trade} · ${post.location}` : kind === 'advert' ? `${post.title} at ${post.employer} · ${post.location}` : `${post.title} · ${post.location}`;
  const base = returnBase(request, env);
  const metadata = { kind, post_id: post.id, user_id: user.id };

  const form: Record<string, string> = {
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'gbp',
    'line_items[0][price_data][unit_amount]': String(price.pence),
    'line_items[0][price_data][product_data][name]': price.name,
    'line_items[0][price_data][product_data][description]': description.slice(0, 300),
    client_reference_id: post.id,
    success_url: `${base}/?payment=success&kind=${kind}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/?payment=cancelled&kind=${kind}`,
  };
  for (const [key, value] of Object.entries(metadata)) {
    form[`metadata[${key}]`] = value;
    form[`payment_intent_data[metadata][${key}]`] = value;
  }
  if (user.email) form.customer_email = user.email;

  const session = await stripe<CheckoutSession>(stripeKey, 'checkout/sessions', form);
  if (!session.url) throw new HttpError(502, 'The payment page could not be opened. Please try again.');
  return json({ url: session.url });
}

/** Publishes the post a Checkout session paid for. Safe to call more than once for the same session. */
async function publish(session: CheckoutSession, env: Env, supabaseKey: string): Promise<{ status: string; kind: PostKind; postId: string }> {
  const kind = session.metadata?.kind;
  const postId = session.metadata?.post_id;
  if (!isPostKind(kind) || !postId || !UUID.test(postId)) {
    throw new HttpError(400, 'This payment is not for a JobDrop post.');
  }
  if (session.mode !== 'payment' || session.payment_status !== 'paid') {
    return { status: 'unpaid', kind, postId };
  }
  if (session.currency !== 'gbp' || session.amount_total !== PRICES[kind].pence) {
    console.error('Unexpected amount', session.id, session.amount_total, session.currency);
    throw new HttpError(400, 'The amount paid does not match the posting fee. Please contact JobDrop.');
  }

  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/record_post_payment`, {
    method: 'POST',
    headers: serviceHeaders(supabaseKey),
    body: JSON.stringify({
      p_session: session.id,
      p_kind: kind,
      p_post: postId,
      p_user: session.metadata?.user_id && UUID.test(session.metadata.user_id) ? session.metadata.user_id : null,
      p_amount: session.amount_total,
      p_payment_intent: session.payment_intent,
    }),
  });
  if (!response.ok) {
    console.error('Recording the payment failed', response.status, await response.text());
    throw new HttpError(502, 'Your payment went through, but JobDrop could not publish your post yet. It will go live shortly.');
  }
  const status = (await response.json()) as string;
  return { status, kind, postId };
}

async function confirm(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const sessionId = typeof body.sessionId === 'string' && SESSION_ID.test(body.sessionId) ? body.sessionId : null;
  if (!sessionId) throw new HttpError(400, 'That payment could not be found.');

  const { stripeKey, supabaseKey } = requireSetup(env);
  const session = await stripe<CheckoutSession>(stripeKey, `checkout/sessions/${sessionId}`);
  return json(await publish(session, env, supabaseKey));
}

// ---------------------------------------------------------------------
// Stripe webhook
// ---------------------------------------------------------------------

const encoder = new TextEncoder();

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Compares two strings in constant time. */
function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

/** Checks the Stripe-Signature header: an HMAC-SHA256 of "timestamp.body" with the webhook secret, at most 5 minutes old. */
async function verifyStripeSignature(payload: string, header: string, secret: string): Promise<boolean> {
  const parts = header.split(',').map((part) => part.trim().split('='));
  const timestamp = parts.find(([key]) => key === 't')?.[1];
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value);
  if (!timestamp || signatures.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${payload}`)));
  return signatures.some((signature) => sameText(signature, expected));
}

async function webhook(request: Request, env: Env): Promise<Response> {
  if (!env.STRIPE_WEBHOOK_SECRET || !env.STRIPE_SECRET_KEY || !env.SUPABASE_SECRET_KEY) throw new HttpError(503, 'Webhook not set up.');
  const payload = await request.text();
  const valid = await verifyStripeSignature(payload, request.headers.get('Stripe-Signature') ?? '', env.STRIPE_WEBHOOK_SECRET);
  if (!valid) throw new HttpError(400, 'Invalid signature.');

  const event = JSON.parse(payload) as { type: string; data: { object: CheckoutSession } };
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const sent = event.data.object;
    // Checkout sessions from anything other than a JobDrop post are none of our business.
    if (sent.metadata?.kind && SESSION_ID.test(sent.id)) {
      // Never trust the message alone: ask Stripe for the session itself, so even a leaked
      // webhook secret can't be used to publish a post that wasn't paid for.
      const session = await stripe<CheckoutSession>(env.STRIPE_SECRET_KEY, `checkout/sessions/${sent.id}`);
      await publish(session, env, env.SUPABASE_SECRET_KEY);
    }
  }
  return json({ received: true });
}
