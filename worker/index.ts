/**
 * JobDrop's server code, run by Cloudflare in front of the website.
 *
 * Only addresses starting with /api/ come here (see wrangler.jsonc); everything
 * else is the website itself, served from ./dist.
 *
 *   POST /api/checkout        start paying for a draft post (quick job, job advert or Marketplace listing): returns a Stripe Checkout address
 *   POST /api/confirm         after Stripe sends the payer back: publish the post if it is paid
 *   POST /api/shop-checkout   start paying for a JobDrop Shop basket: holds the items and returns a Stripe Checkout address
 *   POST /api/shop-confirm    after Stripe sends the buyer back: mark the order as paid
 *   POST /api/shop-cancel     the buyer came back without paying: free the items they were holding
 *   POST /api/stripe-webhook  Stripe's own notice of a payment (records it even if the payer never comes back)
 *   POST /api/build-request   a message from the JobDrop Build page (anyone, no account needed): saves it and emails the team
 *   POST /api/build-checkout  start paying for a JobDrop Build ready-made product or personal offer: returns a Stripe Checkout address
 *   POST /api/build-confirm   after Stripe sends the buyer back: mark the JobDrop Build order as paid
 *   GET  /api/health          which settings are in place (yes/no only, never the values)
 *
 * Every 5 minutes (the cron in wrangler.jsonc) it also sends the notification emails
 * that are due (see sendNotificationEmails below and worker/emails.ts), and any
 * JobDrop Build request the team has not been emailed about yet.
 *
 * Secrets, set in Cloudflare (Workers → jobdrop → Settings → Variables and Secrets),
 * or for local testing in a .dev.vars file that is never committed:
 *   STRIPE_SECRET_KEY      sk_test_… or sk_live_… (or a restricted rk_live_… key)
 *   STRIPE_WEBHOOK_SECRET  whsec_…
 *   SUPABASE_SECRET_KEY    sb_secret_… (Supabase → Project Settings → API Keys)
 *   RESEND_API_KEY         re_… (Resend → API Keys, "Sending access" for notify.jobdrop.work)
 */

import { seoResponse } from './seo';
import { buildEmail, type QueuedEmail } from './emails';
import { buildOrderEmail, buildRequestEmail, NEED_LABELS, type BuildRequestRow, type PaidBuildOrder } from './buildEmail';
import { withSecurityHeaders } from './securityHeaders';
import { FEEDBACK_KIND_LABELS, feedbackEmail, type FeedbackRow } from './feedbackEmail';

interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  SITE_URL: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  SUPABASE_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
}

type PostKind = 'quick' | 'advert' | 'listing';

/**
 * What each kind of post costs and how long it stays live. Keep in step with src/lib/listing.ts and the Terms.
 * Quick jobs are free since supabase/014_free_quick_jobs.sql: `free` stops new payments for them, and
 * `pence` stays so a £1 payment started before then still confirms.
 * The team can switch the advert and listing fees off (supabase/024_posting_fees.sql) and set their prices
 * (025_posting_prices_and_bundles.sql) in Admin Control: see currentPrices. `pence` here is used only until then.
 */
const PRICES: Record<PostKind, { pence: number; days: number; free?: boolean; table: string; name: string; columns: string }> = {
  quick: {
    free: true,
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
    // No end date: an item stays up until it sells or the seller removes it (supabase/019_market_until_sold.sql).
    days: 0,
    table: 'marketplace_listings',
    name: 'Marketplace listing (until it sells)',
    // The seller is called poster_id here, like on the other posts.
    columns: 'id,poster_id:seller_id,payment_status,expires_at,status,title,location',
  },
};

/** How close to its end a live post can be paid for again. Keep in step with EXTEND_DAYS in src/lib/listing.ts. */
const EXTEND_WINDOW_DAYS = 3;
const EXTEND_WINDOW_MS = EXTEND_WINDOW_DAYS * 24 * 60 * 60 * 1000;

const isPostKind = (value: unknown): value is PostKind => value === 'quick' || value === 'advert' || value === 'listing';

/** The posts whose fee the team sets in Admin Control, and that bundles are sold for (supabase/025_posting_prices_and_bundles.sql). */
type PaidKind = 'advert' | 'listing';
const isPaidKind = (value: unknown): value is PaidKind => value === 'advert' || value === 'listing';

/** Where a bundle buyer can be sent back to after paying. Keep in step with BUNDLE_BACK_PAGES in src/lib/payments.ts. */
const BUNDLE_BACK_PAGES = ['market-sell', 'my-listings', 'jobs-advertise', 'my-adverts'];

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

/** Every request to jobdrop.work that this server handles (see run_worker_first in wrangler.jsonc). */
async function handleRequest(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith('/api/')) {
    // robots.txt, sitemap.xml and each public page's title, description and search data (worker/seo.ts).
    // If anything goes wrong there, the page is still served as it is.
    try {
      const page = await seoResponse(request, env);
      if (page) return page;
    } catch (error) {
      console.error('Filling in the page for search engines failed', error);
    }
    return env.ASSETS.fetch(request);
  }

  try {
    if (pathname === '/api/health' && request.method === 'GET') return health(env);
    if (request.method !== 'POST') throw new HttpError(405, 'Method not allowed.');
    if (pathname === '/api/checkout') return await checkout(request, env);
    if (pathname === '/api/confirm') return await confirm(request, env);
    if (pathname === '/api/bundle-checkout') return await bundleCheckout(request, env);
    if (pathname === '/api/bundle-confirm') return await bundleConfirm(request, env);
    if (pathname === '/api/shop-checkout') return await shopCheckout(request, env);
    if (pathname === '/api/shop-confirm') return await shopConfirm(request, env);
    if (pathname === '/api/shop-cancel') return await shopCancel(request, env);
    if (pathname === '/api/stripe-webhook') return await webhook(request, env);
    if (pathname === '/api/build-request') return await buildRequest(request, env);
    if (pathname === '/api/build-checkout') return await buildCheckout(request, env);
    if (pathname === '/api/build-confirm') return await buildConfirm(request, env);
    if (pathname === '/api/feedback') return await sendFeedback(request, env);
    throw new HttpError(404, 'Not found.');
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status);
    console.error(error);
    return json({ error: 'Something went wrong on our side. Please try again in a minute.' }, 500);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // Security settings for browsers on everything sent (worker/securityHeaders.ts).
    return withSecurityHeaders(await handleRequest(request, env), env.SUPABASE_URL);
  },

  /** Runs every 5 minutes (see wrangler.jsonc). */
  async scheduled(_controller: unknown, env: Env): Promise<void> {
    try {
      await sendNotificationEmails(env);
    } catch (error) {
      console.error('Sending notification emails failed', error);
    }
    try {
      await sendBuildRequestEmails(env);
    } catch (error) {
      console.error('Emailing JobDrop Build requests failed', error);
    }
    try {
      await sendFeedbackEmails(env);
    } catch (error) {
      console.error('Emailing website feedback failed', error);
    }
  },
};

function health(env: Env): Response {
  return json({
    stripe: Boolean(env.STRIPE_SECRET_KEY),
    stripeMode: env.STRIPE_SECRET_KEY ? (/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY) ? 'live' : 'test') : null,
    webhook: Boolean(env.STRIPE_WEBHOOK_SECRET),
    supabase: Boolean(env.SUPABASE_SECRET_KEY),
    email: Boolean(env.RESEND_API_KEY),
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

interface PriceRow {
  kind: PaidKind;
  price_pence: number;
  sale_pence: number | null;
  sale_ends_at: string | null;
}

/** A price row's cost right now: the sale price while a sale is on, otherwise the normal price. */
const priceNow = (row: PriceRow, now = Date.now()) =>
  row.sale_pence !== null && (row.sale_ends_at === null || new Date(row.sale_ends_at).getTime() > now) ? row.sale_pence : row.price_pence;

/** Reads one of the posting fee tables; null (and a log line) if it can't be read. */
async function readFeeTable<T>(env: Env, supabaseKey: string, path: string): Promise<T[] | null> {
  try {
    const response = await fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, { headers: serviceHeaders(supabaseKey) });
    if (!response.ok) {
      console.error('Reading the posting fees failed', path, response.status, await response.text());
      return null;
    }
    return (await response.json()) as T[];
  } catch (error) {
    console.error('Reading the posting fees failed', path, error);
    return null;
  }
}

/**
 * PRICES as they are now (Admin Control → Payments → Posting fees): the advert and listing prices the team set,
 * or the sale price while a sale is on (supabase/025_posting_prices_and_bundles.sql), and marked free while the
 * team has switched a fee off (supabase/024_posting_fees.sql). Whatever can't be read stays as in PRICES:
 * charged, at the standard price.
 */
async function currentPrices(supabaseKey: string, env: Env): Promise<typeof PRICES> {
  const prices = { ...PRICES, advert: { ...PRICES.advert }, listing: { ...PRICES.listing } };
  const [switches, rows] = await Promise.all([
    readFeeTable<{ kind: string; charged: boolean }>(env, supabaseKey, 'posting_fees?select=kind,charged'),
    readFeeTable<PriceRow>(env, supabaseKey, 'posting_prices?select=kind,price_pence,sale_pence,sale_ends_at'),
  ]);
  for (const row of rows ?? []) if (isPaidKind(row.kind)) prices[row.kind].pence = priceNow(row);
  for (const row of switches ?? []) if (row.charged === false && isPaidKind(row.kind)) prices[row.kind].free = true;
  return prices;
}

// ---------------------------------------------------------------------
// Stripe
// ---------------------------------------------------------------------

interface StripeAddress {
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  postal_code?: string | null;
  country?: string | null;
}

interface ShippingDetails {
  name?: string | null;
  address?: StripeAddress | null;
}

interface CheckoutSession {
  id: string;
  url: string | null;
  mode: string;
  status?: string | null;
  payment_status: string;
  amount_total: number | null;
  currency: string | null;
  payment_intent: string | null;
  metadata: Record<string, string> | null;
  customer_details?: { email?: string | null; name?: string | null; phone?: string | null } | null;
  // Newer Stripe accounts put the delivery address here; older ones use shipping_details.
  collected_information?: { shipping_details?: ShippingDetails | null } | null;
  shipping_details?: ShippingDetails | null;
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
  if (PRICES[kind].free) throw new HttpError(409, 'Quick jobs are free to post now: there is nothing to pay. Use Publish in My Quick Jobs.');

  const { stripeKey, supabaseKey } = requireSetup(env);
  const prices = await currentPrices(supabaseKey, env);
  if (prices[kind].free) {
    throw new HttpError(409, `${kind === 'advert' ? 'Job adverts' : 'Marketplace items'} are free to post right now: there is nothing to pay. Reload the page and use Publish for free.`);
  }
  const user = await currentUser(request, env);
  const post = await findPost(kind, id, supabaseKey, env);
  if (!post || post.poster_id !== user.id) throw new HttpError(404, 'That post was not found. It may have been removed.');

  // A live post can be paid for again in its last few days: the new time goes on after its current end.
  const endsAt = post.expires_at === null ? null : new Date(post.expires_at).getTime();
  const live = post.payment_status === 'paid' && (endsAt === null || endsAt > Date.now());
  if (live && kind === 'listing') {
    throw new HttpError(409, 'This item is already on the Market. It stays there until it sells or you remove it.');
  }
  if (live && (endsAt === null || endsAt - Date.now() > EXTEND_WINDOW_MS)) {
    throw new HttpError(409, `This post is already live. You can keep it up for longer in its last ${EXTEND_WINDOW_DAYS} days.`);
  }
  if (kind === 'quick' && post.status === 'matched') throw new HttpError(409, 'This job has already been given to a Worker.');
  if (kind === 'listing' && post.status === 'sold') throw new HttpError(409, 'This item is marked as sold. Mark it as available again first.');

  const price = PRICES[kind];
  // The price the team set (or the sale price, while a sale is on), read here so the page can't choose its own.
  const pence = prices[kind].pence;
  const description =
    kind === 'quick' ? `${post.trade} · ${post.location}` : kind === 'advert' ? `${post.title} at ${post.employer} · ${post.location}` : `${post.title} · ${post.location}`;
  const base = returnBase(request, env);
  // pence: what this session charges, checked again when the payment is recorded.
  const metadata = { kind, post_id: post.id, user_id: user.id, pence: String(pence) };

  const form: Record<string, string> = {
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'gbp',
    'line_items[0][price_data][unit_amount]': String(pence),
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
  // Only JobDrop's server sets a session's metadata, so its price can be trusted. Sessions started
  // before prices could change have none: they charged the fixed price.
  const charged = Number(session.metadata?.pence) || PRICES[kind].pence;
  if (session.currency !== 'gbp' || session.amount_total !== charged) {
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
// Bundles: several posts paid for together (supabase/025_posting_prices_and_bundles.sql)
// ---------------------------------------------------------------------

interface BundleRow {
  id: string;
  kind: PaidKind;
  posts: number;
  price_pence: number;
  active: boolean;
}

const BUNDLE_NAMES: Record<PaidKind, string> = { advert: 'Job Adverts', listing: 'Marketplace items' };

/** POST /api/bundle-checkout {bundleId, back}: opens Stripe's payment page for a bundle on offer. */
async function bundleCheckout(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const bundleId = typeof body.bundleId === 'string' && UUID.test(body.bundleId) ? body.bundleId : null;
  const back = typeof body.back === 'string' && BUNDLE_BACK_PAGES.includes(body.back) ? body.back : null;
  if (!bundleId) throw new HttpError(400, 'Choose a bundle to buy.');

  const { stripeKey, supabaseKey } = requireSetup(env);
  if (!request.headers.get('Authorization')) throw new HttpError(401, 'Please log in to buy a bundle.');
  const user = await currentUser(request, env);

  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/posting_bundles?id=eq.${bundleId}&select=id,kind,posts,price_pence,active`, {
    headers: serviceHeaders(supabaseKey),
  });
  if (!response.ok) {
    console.error('Reading a bundle failed', response.status, await response.text());
    throw new HttpError(502, 'JobDrop could not find that bundle just now. Please try again.');
  }
  const bundle = ((await response.json()) as BundleRow[])[0];
  if (!bundle || !bundle.active || !isPaidKind(bundle.kind)) throw new HttpError(404, 'That bundle is no longer on offer. Please choose another one.');
  if ((await currentPrices(supabaseKey, env))[bundle.kind].free) {
    throw new HttpError(409, `${bundle.kind === 'advert' ? 'Job adverts' : 'Marketplace items'} are free to post right now, so bundles for them aren't on sale. Reload the page.`);
  }

  const base = returnBase(request, env);
  const backParam = back ? `&back=${back}` : '';
  const metadata = {
    kind: 'bundle',
    bundle_id: bundle.id,
    post_kind: bundle.kind,
    posts: String(bundle.posts),
    pence: String(bundle.price_pence),
    user_id: user.id,
  };
  const form: Record<string, string> = {
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'gbp',
    'line_items[0][price_data][unit_amount]': String(bundle.price_pence),
    'line_items[0][price_data][product_data][name]': `Bundle of ${bundle.posts} ${BUNDLE_NAMES[bundle.kind]}`,
    'line_items[0][price_data][product_data][description]': 'Post whenever you like: bundle posts never run out.',
    client_reference_id: bundle.id,
    success_url: `${base}/?bundle=success&for=${bundle.kind}${backParam}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/?bundle=cancelled&for=${bundle.kind}${backParam}`,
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

/** Adds the posts a bundle payment paid for to the buyer's account. Safe to call more than once for the same session. */
async function recordBundlePayment(
  session: CheckoutSession,
  env: Env,
  supabaseKey: string,
): Promise<{ status: string; kind: PaidKind; posts: number; credits: number }> {
  const meta = session.metadata ?? {};
  const kind = meta.post_kind;
  const posts = Number(meta.posts);
  const pence = Number(meta.pence);
  if (meta.kind !== 'bundle' || !isPaidKind(kind) || !Number.isInteger(posts) || posts < 1 || !Number.isInteger(pence)) {
    throw new HttpError(400, 'This payment is not for a JobDrop bundle.');
  }
  if (session.mode !== 'payment' || session.payment_status !== 'paid') return { status: 'unpaid', kind, posts, credits: 0 };
  if (session.currency !== 'gbp' || session.amount_total !== pence) {
    console.error('Unexpected bundle amount', session.id, session.amount_total, session.currency);
    throw new HttpError(400, 'The amount paid does not match the bundle price. Please contact JobDrop.');
  }

  const result = await callRpc<{ status: string; credits: number }>(env, supabaseKey, 'record_bundle_payment', {
    p_session: session.id,
    p_user: meta.user_id && UUID.test(meta.user_id) ? meta.user_id : null,
    p_bundle: meta.bundle_id && UUID.test(meta.bundle_id) ? meta.bundle_id : null,
    p_kind: kind,
    p_posts: posts,
    p_amount: session.amount_total,
    p_payment_intent: session.payment_intent,
  });
  return { status: result.status, kind, posts, credits: Number(result.credits) || 0 };
}

/** POST /api/bundle-confirm {sessionId}: after Stripe sends the buyer back, makes sure their bundle posts were added. */
async function bundleConfirm(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const sessionId = typeof body.sessionId === 'string' && SESSION_ID.test(body.sessionId) ? body.sessionId : null;
  if (!sessionId) throw new HttpError(400, 'That payment could not be found.');
  const { stripeKey, supabaseKey } = requireSetup(env);
  const session = await stripe<CheckoutSession>(stripeKey, `checkout/sessions/${sessionId}`);
  return json(await recordBundlePayment(session, env, supabaseKey));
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
    // Checkout sessions from anything other than a JobDrop post, bundle, Shop order or JobDrop Build order are none of our business.
    if (sent.metadata?.kind && SESSION_ID.test(sent.id)) {
      // Never trust the message alone: ask Stripe for the session itself, so even a leaked
      // webhook secret can't be used to record a payment that wasn't made.
      const session = await stripe<CheckoutSession>(env.STRIPE_SECRET_KEY, `checkout/sessions/${sent.id}`);
      if (session.metadata?.kind === 'shop') await recordShopPayment(session, env, env.SUPABASE_SECRET_KEY);
      else if (session.metadata?.kind === 'build') await recordBuildPayment(session, env, env.SUPABASE_SECRET_KEY);
      else if (session.metadata?.kind === 'bundle') await recordBundlePayment(session, env, env.SUPABASE_SECRET_KEY);
      else await publish(session, env, env.SUPABASE_SECRET_KEY);
    }
  }
  return json({ received: true });
}

// ---------------------------------------------------------------------
// JobDrop Shop
// ---------------------------------------------------------------------

/** Calls a database function as the server. Errors the database raises on purpose (e.g. "only 2 left") are passed on to the buyer. */
async function callRpc<T>(env: Env, supabaseKey: string, name: string, args: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: serviceHeaders(supabaseKey),
    body: JSON.stringify(args),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { code?: string; message?: string } | null;
    if (body?.code === 'P0001' && body.message) throw new HttpError(409, body.message);
    console.error(`Supabase ${name} failed`, response.status, body?.message);
    throw new HttpError(502, 'JobDrop is not answering right now. Please try again in a minute.');
  }
  // Functions that return nothing (e.g. email_mark_sent) send back an empty reply.
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

/** A Stripe call that may be refused without that being an error for the buyer (e.g. expiring a session that was just paid). */
async function stripeTry<T>(stripeKey: string, path: string, form: Record<string, string>): Promise<T | null> {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString(),
  });
  return response.ok ? ((await response.json()) as T) : null;
}

interface ReservedOrder {
  order_id: string;
  order_number: number;
  items: { product_id: string; title: string; photo: string | null; unit_pence: number; quantity: number }[];
  delivery_pence: number;
  total_pence: number;
}

/** Buyers have half an hour on Stripe's page; the items are held a little longer (see supabase/009_shop.sql). */
const SHOP_CHECKOUT_MINUTES = 31;

async function shopCheckout(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const fulfilment = body.fulfilment === 'delivery' || body.fulfilment === 'collection' ? body.fulfilment : null;
  const rawItems = Array.isArray(body.items) ? body.items : [];
  const items = rawItems
    .map((item: unknown) => {
      const line = (item ?? {}) as Record<string, unknown>;
      return { product_id: line.productId, quantity: line.quantity };
    })
    .filter(
      (line): line is { product_id: string; quantity: number } =>
        typeof line.product_id === 'string' && UUID.test(line.product_id) && Number.isInteger(line.quantity) && (line.quantity as number) >= 1 && (line.quantity as number) <= 100,
    );
  if (!fulfilment) throw new HttpError(400, 'Choose delivery or collection.');
  if (items.length === 0 || items.length !== rawItems.length) throw new HttpError(400, 'Your basket could not be read. Please check it and try again.');

  const { stripeKey, supabaseKey } = requireSetup(env);
  const token = /^Bearer\s+(.+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) throw new HttpError(401, 'Please log in to buy from the JobDrop Shop.');
  const user = await currentUser(request, env);

  const order = await callRpc<ReservedOrder>(env, supabaseKey, 'shop_reserve_order', {
    p_user: user.id,
    p_email: user.email,
    p_items: items,
    p_fulfilment: fulfilment,
  });

  const base = returnBase(request, env);
  const metadata = { kind: 'shop', order_id: order.order_id, user_id: user.id, order_number: String(order.order_number) };
  const photoUrl = (path: string) => `${env.SUPABASE_URL}/storage/v1/object/public/shop/${path.split('/').map(encodeURIComponent).join('/')}`;

  const form: Record<string, string> = {
    mode: 'payment',
    client_reference_id: order.order_id,
    success_url: `${base}/?shop=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/?shop=cancelled&order=${order.order_id}`,
    expires_at: String(Math.floor(Date.now() / 1000) + SHOP_CHECKOUT_MINUTES * 60),
    'phone_number_collection[enabled]': 'true',
  };
  order.items.forEach((item, index) => {
    form[`line_items[${index}][quantity]`] = String(item.quantity);
    form[`line_items[${index}][price_data][currency]`] = 'gbp';
    form[`line_items[${index}][price_data][unit_amount]`] = String(item.unit_pence);
    form[`line_items[${index}][price_data][product_data][name]`] = item.title.slice(0, 250);
    if (item.photo) form[`line_items[${index}][price_data][product_data][images][0]`] = photoUrl(item.photo);
  });
  if (fulfilment === 'delivery') {
    form['shipping_address_collection[allowed_countries][0]'] = 'GB';
    if (order.delivery_pence > 0) {
      const index = order.items.length;
      form[`line_items[${index}][quantity]`] = '1';
      form[`line_items[${index}][price_data][currency]`] = 'gbp';
      form[`line_items[${index}][price_data][unit_amount]`] = String(order.delivery_pence);
      form[`line_items[${index}][price_data][product_data][name]`] = 'Delivery';
    }
  }
  for (const [key, value] of Object.entries(metadata)) {
    form[`metadata[${key}]`] = value;
    form[`payment_intent_data[metadata][${key}]`] = value;
  }
  form['payment_intent_data[description]'] = `JobDrop Shop order ${order.order_number}`;
  if (user.email) form.customer_email = user.email;

  let session: CheckoutSession;
  try {
    session = await stripe<CheckoutSession>(stripeKey, 'checkout/sessions', form);
    if (!session.url) throw new HttpError(502, 'The payment page could not be opened. Please try again.');
  } catch (error) {
    // Nothing was paid: let go of the items straight away.
    await callRpc(env, supabaseKey, 'shop_cancel_order', { p_order: order.order_id, p_user: user.id }).catch(() => undefined);
    throw error;
  }

  const saved = await fetch(`${env.SUPABASE_URL}/rest/v1/shop_orders?id=eq.${order.order_id}`, {
    method: 'PATCH',
    headers: serviceHeaders(supabaseKey),
    body: JSON.stringify({ stripe_session_id: session.id }),
  });
  if (!saved.ok) {
    console.error('Saving the Stripe session failed', saved.status, await saved.text());
    await stripeTry(stripeKey, `checkout/sessions/${session.id}/expire`, {});
    await callRpc(env, supabaseKey, 'shop_cancel_order', { p_order: order.order_id, p_user: user.id }).catch(() => undefined);
    throw new HttpError(502, 'The payment page could not be opened. Please try again.');
  }
  return json({ url: session.url });
}

/** Marks the order a Checkout session paid for as paid. Safe to call more than once for the same session. */
async function recordShopPayment(session: CheckoutSession, env: Env, supabaseKey: string): Promise<{ status: string; orderId: string; orderNumber: number | null }> {
  const orderId = session.metadata?.order_id;
  if (session.metadata?.kind !== 'shop' || !orderId || !UUID.test(orderId)) throw new HttpError(400, 'This payment is not for a JobDrop Shop order.');
  const orderNumber = Number(session.metadata.order_number) || null;
  if (session.mode !== 'payment' || session.payment_status !== 'paid') return { status: 'unpaid', orderId, orderNumber };
  if (session.currency !== 'gbp') throw new HttpError(400, 'This payment was not in pounds. Please contact JobDrop.');

  const shipping = session.collected_information?.shipping_details ?? session.shipping_details ?? null;
  const address = shipping?.address;
  const status = await callRpc<string>(env, supabaseKey, 'shop_record_payment', {
    p_order: orderId,
    p_session: session.id,
    p_amount: session.amount_total,
    p_payment_intent: session.payment_intent,
    p_ship: address
      ? {
          name: shipping?.name ?? session.customer_details?.name ?? '',
          line1: address.line1 ?? '',
          line2: address.line2 ?? '',
          city: address.city ?? '',
          postcode: address.postal_code ?? '',
          country: address.country ?? '',
        }
      : null,
    p_email: session.customer_details?.email ?? null,
    p_phone: session.customer_details?.phone ?? null,
  });
  return { status, orderId, orderNumber };
}

async function shopConfirm(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const sessionId = typeof body.sessionId === 'string' && SESSION_ID.test(body.sessionId) ? body.sessionId : null;
  if (!sessionId) throw new HttpError(400, 'That payment could not be found.');

  const { stripeKey, supabaseKey } = requireSetup(env);
  const session = await stripe<CheckoutSession>(stripeKey, `checkout/sessions/${sessionId}`);
  return json(await recordShopPayment(session, env, supabaseKey));
}

async function shopCancel(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const orderId = typeof body.orderId === 'string' && UUID.test(body.orderId) ? body.orderId : null;
  if (!orderId) throw new HttpError(400, 'That order could not be found.');

  const { stripeKey, supabaseKey } = requireSetup(env);
  const user = await currentUser(request, env);
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/shop_orders?id=eq.${orderId}&select=user_id,status,stripe_session_id`, {
    headers: serviceHeaders(supabaseKey),
  });
  const rows = response.ok ? ((await response.json()) as { user_id: string | null; status: string; stripe_session_id: string | null }[]) : [];
  const order = rows[0];
  if (!order || order.user_id !== user.id) return json({ status: 'order_missing' });
  if (order.status !== 'pending') return json({ status: order.status });

  // Close Stripe's page first, so it can't be paid after the items are let go.
  if (order.stripe_session_id && SESSION_ID.test(order.stripe_session_id)) {
    const expired = await stripeTry<CheckoutSession>(stripeKey, `checkout/sessions/${order.stripe_session_id}/expire`, {});
    if (!expired) {
      // It could not be closed, most likely because it has just been paid.
      const session = await stripe<CheckoutSession>(stripeKey, `checkout/sessions/${order.stripe_session_id}`);
      if (session.payment_status === 'paid') return json(await recordShopPayment(session, env, supabaseKey));
      if (session.status === 'open') return json({ status: 'pending' });
    }
  }
  return json({ status: await callRpc<string>(env, supabaseKey, 'shop_cancel_order', { p_order: orderId, p_user: user.id }) });
}

// ---------------------------------------------------------------------
// Notification emails
// ---------------------------------------------------------------------

// notify.jobdrop.work is set up in its own Resend account, separate from the login-code emails (jobdrop.work).
const EMAIL_FROM = 'JobDrop <notifications@notify.jobdrop.work>';
const EMAIL_REPLY_TO = 'jobdrop.work@gmail.com';
/** Enough for JobDrop's size; Cloudflare allows a Worker about 50 outside calls each run. */
const EMAILS_PER_RUN = 25;

/**
 * Asks the database which emails are due (supabase/010_notifications.sql), sends
 * them through Resend one by one, then records which went out. Anything not sent
 * is tried again on a later run.
 */
async function sendNotificationEmails(env: Env): Promise<void> {
  if (!env.RESEND_API_KEY || !env.SUPABASE_SECRET_KEY) return;
  const supabaseKey = env.SUPABASE_SECRET_KEY;

  const due = await callRpc<QueuedEmail[]>(env, supabaseKey, 'email_claim', { p_limit: EMAILS_PER_RUN });
  if (!Array.isArray(due) || due.length === 0) return;

  const sent: string[] = [];
  const failed: string[] = [];
  let problem = '';
  // Reminders quote what keeping a post up costs today (the team may have changed it, a sale may be on,
  // or the fee may be switched off: then "Ending soon" emails say "for free").
  const prices = await currentPrices(supabaseKey, env);
  for (const item of due) {
    // Stopped early (e.g. Resend said "too many"): the rest wait for the next run.
    if (problem.startsWith('429')) {
      failed.push(item.id);
      continue;
    }
    const email = buildEmail(item, env.SITE_URL, prices);
    if (!email) {
      failed.push(item.id);
      problem = 'The email could not be written.';
      continue;
    }
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        // Resend turns away requests without one (403).
        'User-Agent': 'jobdrop-notifications/1.0',
        // If this email was sent but not recorded, a second try sends nothing twice.
        'Idempotency-Key': `jobdrop-${item.id}`,
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [item.email],
        reply_to: EMAIL_REPLY_TO,
        subject: email.subject,
        html: email.html,
        text: email.text,
        headers: { 'List-Unsubscribe': `<${env.SITE_URL.replace(/\/+$/, '')}/?go=settings>` },
      }),
    }).catch((error: unknown) => {
      problem = `Resend could not be reached: ${error instanceof Error ? error.message : 'unknown error'}`;
      return null;
    });
    if (response?.ok) {
      sent.push(item.id);
    } else {
      failed.push(item.id);
      if (response) problem = `${response.status} ${(await response.text().catch(() => '')).slice(0, 200)}`;
    }
  }

  if (sent.length > 0) await callRpc(env, supabaseKey, 'email_mark_sent', { p_ids: sent });
  if (failed.length > 0) {
    console.error(`${failed.length} notification email(s) not sent:`, problem);
    await callRpc(env, supabaseKey, 'email_mark_failed', { p_ids: failed, p_note: problem });
  }
  console.log(`Notification emails: ${sent.length} sent, ${failed.length} to try again.`);
}

// ---------------------------------------------------------------------
// JobDrop Build: messages from businesses about websites and tools
// ---------------------------------------------------------------------

/** Where JobDrop Build requests are emailed. */
const BUILD_TEAM_EMAIL = 'jobdrop.work@gmail.com';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Text from the form, trimmed; a 400 with a clear message if it is missing or too long. */
function formText(body: Record<string, unknown>, field: string, label: string, max: number, min = 0): string {
  const value = typeof body[field] === 'string' ? (body[field] as string).trim() : '';
  if (value.length < min) {
    throw new HttpError(400, min <= 1 ? `Please fill in ${label}.` : `Please write at least ${min} characters in ${label}.`);
  }
  if (value.length > max) throw new HttpError(400, `${label.charAt(0).toUpperCase()}${label.slice(1)} is too long: ${max} characters at most.`);
  return value;
}

/**
 * A scrambled code for the sender's internet connection, so the database can
 * limit how many messages come from one place without keeping the address itself.
 */
async function connectionCode(request: Request, secret: string): Promise<string | null> {
  const address = request.headers.get('CF-Connecting-IP');
  if (!address) return null;
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(`jobdrop-build:${address}`)));
}

/** POST /api/build-request: anyone can send one; a logged-in member's account is noted with it. */
async function buildRequest(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);

  // A box people never see: only robots fill it in. They are told it worked, and nothing is saved.
  if (typeof body.company_fax === 'string' && body.company_fax.trim() !== '') return json({ status: 'sent' });

  const name = formText(body, 'name', 'your name', 80, 1);
  const business = formText(body, 'business', 'the business name', 120);
  const email = formText(body, 'email', 'your email address', 254, 1).toLowerCase();
  if (!EMAIL_PATTERN.test(email)) throw new HttpError(400, 'Please check your email address: it should look like name@example.com.');
  const phone = formText(body, 'phone', 'the phone number', 40);
  const website = formText(body, 'website', 'your website', 200);
  const message = formText(body, 'message', 'your message', 4000, 10);
  const productId = typeof body.productId === 'string' && UUID.test(body.productId) ? body.productId : null;
  const needs = Array.isArray(body.needs)
    ? [...new Set(body.needs.filter((need): need is string => typeof need === 'string' && Object.prototype.hasOwnProperty.call(NEED_LABELS, need)))]
    : [];

  if (!env.SUPABASE_SECRET_KEY) {
    throw new HttpError(503, `Messages can't be sent from here right now. Please email ${BUILD_TEAM_EMAIL} instead.`);
  }
  const supabaseKey = env.SUPABASE_SECRET_KEY;

  // Logged in? Then the team can see it came from a JobDrop account. Not logged in is fine too.
  let userId: string | null = null;
  if (request.headers.get('Authorization')) {
    try {
      userId = (await currentUser(request, env)).id;
    } catch {
      userId = null;
    }
  }

  const row = await callRpc<BuildRequestRow>(env, supabaseKey, 'build_request_submit', {
    p_name: name,
    p_business: business,
    p_email: email,
    p_phone: phone,
    p_website: website,
    p_needs: needs,
    p_message: message,
    p_user: userId,
    p_ip_hash: await connectionCode(request, supabaseKey),
    p_product: productId,
  });

  // Saved: the message is safe even if this email fails, because the 5-minute run tries again.
  if (row?.id && (await emailBuildRequest(env, row))) {
    await callRpc(env, supabaseKey, 'build_request_emailed', { p_request: row.id }).catch((error: unknown) => {
      console.error('Recording a JobDrop Build email failed', error);
    });
  }
  return json({ status: 'sent' });
}

/** Emails one request to the team, with replies going straight to the sender. True if Resend took it. */
async function emailBuildRequest(env: Env, row: BuildRequestRow): Promise<boolean> {
  return emailTeam(env, buildRequestEmail(row, env.SITE_URL), row.email, `jobdrop-build-${row.id}`);
}

/** Sends one email to the JobDrop team through Resend. True if Resend took it. */
async function emailTeam(env: Env, email: { subject: string; html: string; text: string }, replyTo: string, idempotencyKey: string): Promise<boolean> {
  if (!env.RESEND_API_KEY) return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'User-Agent': 'jobdrop-notifications/1.0',
      // Sending the same email again (e.g. the 5-minute run after a slow first try) never sends it twice.
      'Idempotency-Key': idempotencyKey,
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [BUILD_TEAM_EMAIL],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  }).catch((error: unknown) => {
    console.error('Resend could not be reached for an email to the JobDrop team', error);
    return null;
  });
  if (response && !response.ok) {
    console.error('Resend refused an email to the JobDrop team', response.status, (await response.text().catch(() => '')).slice(0, 200));
  }
  return Boolean(response?.ok);
}

/** Every 5 minutes: emails any request from the last day that the team has not had yet. */
async function sendBuildRequestEmails(env: Env): Promise<void> {
  if (!env.RESEND_API_KEY || !env.SUPABASE_SECRET_KEY) return;
  const supabaseKey = env.SUPABASE_SECRET_KEY;
  const due = await callRpc<BuildRequestRow[]>(env, supabaseKey, 'build_requests_to_email', {});
  if (!Array.isArray(due) || due.length === 0) return;
  let sent = 0;
  for (const row of due) {
    if (!(await emailBuildRequest(env, row))) break;
    await callRpc(env, supabaseKey, 'build_request_emailed', { p_request: row.id });
    sent += 1;
  }
  console.log(`JobDrop Build emails: ${sent} sent, ${due.length - sent} to try again.`);
}

// ---------------------------------------------------------------------
// Feedback about the website (the Feedback button on every page)
// ---------------------------------------------------------------------

/** POST /api/feedback {kind, message, page}: anyone can send it; a logged-in member's account is noted with it. */
async function sendFeedback(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);

  // A box people never see: only robots fill it in. They are told it worked, and nothing is saved.
  if (typeof body.company_fax === 'string' && body.company_fax.trim() !== '') return json({ status: 'sent' });

  const kind = typeof body.kind === 'string' && Object.prototype.hasOwnProperty.call(FEEDBACK_KIND_LABELS, body.kind) ? body.kind : null;
  if (!kind) throw new HttpError(400, 'Choose what kind of feedback it is.');
  const message = formText(body, 'message', 'your feedback', 2000, 5);
  // Which page they were on, e.g. "Quick Jobs". Set by the site, not typed, so it is only tidied.
  const page = typeof body.page === 'string' ? body.page.replace(/\s+/g, ' ').trim().slice(0, 80) : '';

  if (!env.SUPABASE_SECRET_KEY) {
    throw new HttpError(503, `Feedback can't be sent from here right now. Please email ${BUILD_TEAM_EMAIL} instead.`);
  }
  const supabaseKey = env.SUPABASE_SECRET_KEY;

  // Logged in? Then the team can see who sent it. Not logged in is fine too.
  let userId: string | null = null;
  if (request.headers.get('Authorization')) {
    try {
      userId = (await currentUser(request, env)).id;
    } catch {
      userId = null;
    }
  }

  const row = await callRpc<FeedbackRow>(env, supabaseKey, 'feedback_submit', {
    p_kind: kind,
    p_message: message,
    p_page: page,
    p_user: userId,
    p_ip_hash: await connectionCode(request, supabaseKey),
  });

  // Saved: the feedback is safe even if this email fails, because the 5-minute run tries again.
  if (row?.id && (await emailFeedback(env, row))) {
    await callRpc(env, supabaseKey, 'feedback_emailed', { p_feedback: row.id }).catch((error: unknown) => {
      console.error('Recording a feedback email failed', error);
    });
  }
  return json({ status: 'sent' });
}

/** Emails one piece of feedback to the team. True if Resend took it. */
async function emailFeedback(env: Env, row: FeedbackRow): Promise<boolean> {
  return emailTeam(env, feedbackEmail(row, env.SITE_URL), '', `jobdrop-feedback-${row.id}`);
}

/** Every 5 minutes: emails any feedback from the last day that the team has not had yet. */
async function sendFeedbackEmails(env: Env): Promise<void> {
  if (!env.RESEND_API_KEY || !env.SUPABASE_SECRET_KEY) return;
  const supabaseKey = env.SUPABASE_SECRET_KEY;
  const due = await callRpc<FeedbackRow[]>(env, supabaseKey, 'feedback_to_email', {});
  if (!Array.isArray(due) || due.length === 0) return;
  let sent = 0;
  for (const row of due) {
    if (!(await emailFeedback(env, row))) break;
    await callRpc(env, supabaseKey, 'feedback_emailed', { p_feedback: row.id });
    sent += 1;
  }
  console.log(`Feedback emails: ${sent} sent, ${due.length - sent} to try again.`);
}

// ---------------------------------------------------------------------
// JobDrop Build: buying a ready-made product or a personal offer
// ---------------------------------------------------------------------

interface StartedBuildOrder {
  order_id: string;
  order_number: number;
  title: string;
  photo: string | null;
  amount_pence: number;
  product_id: string | null;
  offer_id: string | null;
}

/** POST /api/build-checkout {productId} or {offerId}, with consent: true when there is a download. */
async function buildCheckout(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const productId = typeof body.productId === 'string' && UUID.test(body.productId) ? body.productId : null;
  const offerId = typeof body.offerId === 'string' && UUID.test(body.offerId) ? body.offerId : null;
  if ((productId === null) === (offerId === null)) throw new HttpError(400, 'Choose a product to buy.');

  const { stripeKey, supabaseKey } = requireSetup(env);
  if (!request.headers.get('Authorization')) throw new HttpError(401, 'Please log in to buy from JobDrop Build.');
  const user = await currentUser(request, env);

  const order = await callRpc<StartedBuildOrder>(env, supabaseKey, 'build_order_start', {
    p_user: user.id,
    p_email: user.email,
    p_product: productId,
    p_offer: offerId,
    p_download_consent: body.consent === true,
  });

  const base = returnBase(request, env);
  const metadata = { kind: 'build', order_id: order.order_id, user_id: user.id, order_number: String(order.order_number) };
  const photoUrl = (path: string) => `${env.SUPABASE_URL}/storage/v1/object/public/build/${path.split('/').map(encodeURIComponent).join('/')}`;
  const form: Record<string, string> = {
    mode: 'payment',
    client_reference_id: order.order_id,
    success_url: `${base}/build/purchases?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: offerId ? `${base}/build/offer/${offerId}` : `${base}/build/ready/${productId}`,
    expires_at: String(Math.floor(Date.now() / 1000) + 31 * 60),
    'phone_number_collection[enabled]': 'true',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'gbp',
    'line_items[0][price_data][unit_amount]': String(order.amount_pence),
    'line_items[0][price_data][product_data][name]': order.title.slice(0, 250),
    'payment_intent_data[description]': `JobDrop Build order B-${order.order_number}`,
  };
  if (order.photo) form['line_items[0][price_data][product_data][images][0]'] = photoUrl(order.photo);
  for (const [key, value] of Object.entries(metadata)) {
    form[`metadata[${key}]`] = value;
    form[`payment_intent_data[metadata][${key}]`] = value;
  }
  if (user.email) form.customer_email = user.email;

  const session = await stripe<CheckoutSession>(stripeKey, 'checkout/sessions', form);
  if (!session.url) throw new HttpError(502, 'The payment page could not be opened. Please try again.');

  const saved = await fetch(`${env.SUPABASE_URL}/rest/v1/build_orders?id=eq.${order.order_id}`, {
    method: 'PATCH',
    headers: serviceHeaders(supabaseKey),
    body: JSON.stringify({ stripe_session_id: session.id }),
  });
  if (!saved.ok) {
    console.error('Saving the Stripe session for a JobDrop Build order failed', saved.status, await saved.text());
    await stripeTry(stripeKey, `checkout/sessions/${session.id}/expire`, {});
    throw new HttpError(502, 'The payment page could not be opened. Please try again.');
  }
  return json({ url: session.url });
}

/** Marks the order a Checkout session paid for as paid, and tells the team. Safe to call more than once. */
async function recordBuildPayment(session: CheckoutSession, env: Env, supabaseKey: string): Promise<{ status: string; orderId: string; orderNumber: number | null }> {
  const orderId = session.metadata?.order_id;
  if (session.metadata?.kind !== 'build' || !orderId || !UUID.test(orderId)) throw new HttpError(400, 'This payment is not for a JobDrop Build order.');
  const orderNumber = Number(session.metadata.order_number) || null;
  if (session.mode !== 'payment' || session.payment_status !== 'paid') return { status: 'unpaid', orderId, orderNumber };
  if (session.currency !== 'gbp') throw new HttpError(400, 'This payment was not in pounds. Please contact JobDrop.');

  const result = await callRpc<PaidBuildOrder & { status: string; emailed: boolean }>(env, supabaseKey, 'build_order_paid', {
    p_order: orderId,
    p_session: session.id,
    p_amount: session.amount_total,
    p_payment_intent: session.payment_intent,
    p_email: session.customer_details?.email ?? null,
    p_phone: session.customer_details?.phone ?? null,
  });

  if ((result.status === 'paid' || result.status === 'already_recorded') && !result.emailed) {
    const sent = await emailTeam(env, buildOrderEmail(result, env.SITE_URL), result.buyer_email, `jobdrop-build-order-${result.order_id}`).catch(() => false);
    if (sent) await callRpc(env, supabaseKey, 'build_order_emailed', { p_order: result.order_id }).catch(() => undefined);
  }
  return { status: result.status, orderId, orderNumber: result.order_number ?? orderNumber };
}

async function buildConfirm(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const sessionId = typeof body.sessionId === 'string' && SESSION_ID.test(body.sessionId) ? body.sessionId : null;
  if (!sessionId) throw new HttpError(400, 'That payment could not be found.');
  const { stripeKey, supabaseKey } = requireSetup(env);
  const session = await stripe<CheckoutSession>(stripeKey, `checkout/sessions/${sessionId}`);
  return json(await recordBuildPayment(session, env, supabaseKey));
}
