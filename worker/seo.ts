// What search engines and link previews see: robots.txt, sitemap.xml, and for each public page
// its own title, description, address, picture and structured data (e.g. Google for Jobs).
// The website itself is one page (src/App.tsx) that shows the right content once it loads; this
// fills in the page's <head> before it is sent, using only what visitors may see anyway (the
// public key, so the database's own rules apply). Keep the addresses in step with src/App.tsx.

export interface SeoEnv {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  SUPABASE_URL: string;
  SUPABASE_PUBLISHABLE_KEY: string;
  SITE_URL: string;
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
// ?v=3: a new address when the picture changes, so Facebook and WhatsApp fetch it again instead of a saved copy.
const DEFAULT_IMAGE = '/og-image.jpg?v=3';
const SITE_NAME = 'JobDrop';

interface PageInfo {
  title: string;
  description: string;
  /** The page's address without the site, e.g. /jobs/<id>. */
  path: string;
  /** A picture for link previews; the JobDrop picture unless given. */
  image?: string;
  /** schema.org data for search engines. */
  jsonLd?: unknown;
  /** Keep this page out of search results (private, or no longer there). */
  noindex?: boolean;
  status?: number;
}

/** The fixed public pages: address → title and description. */
const STATIC_PAGES: Record<string, { title: string; description: string }> = {
  '/': {
    title: 'JobDrop: local help and local jobs, all in one place',
    description:
      'JobDrop connects people who need a hand with trusted local pros, businesses with people looking for work, and tradespeople with the vans, tools and workwear they need.',
  },
  '/jobs': {
    title: 'Job Adverts: local jobs across the UK | JobDrop',
    description: 'Full-time, part-time and temporary jobs and apprenticeships with local UK employers. Clear pay, hours and location, and you apply straight from the advert.',
  },
  '/quick-jobs': {
    title: 'Quick Jobs: get local help with jobs around the home | JobDrop',
    description:
      'Need a cleaner, plumber, electrician, builder or gardener? Post a quick job for free and local pros pick it up, or find local work you can do this week.',
  },
  '/workers': {
    title: 'Find a local worker: trades and photos of their work | JobDrop',
    description: 'Browse local workers by trade and area, see photos of their work and message them on JobDrop.',
  },
  '/market': {
    title: 'Marketplace: buy and sell work vans, tools and workwear | JobDrop',
    description:
      'Buy and sell work vans, pickups, lorries, tractors and plant, tools, workwear and equipment with local people and businesses. £1 to list, no commission when it sells.',
  },
  '/shop': {
    title: 'JobDrop Shop: new and used work gear | JobDrop',
    description: 'New and used tools, workwear and equipment sold by JobDrop at fixed prices. Pay securely by card, then choose delivery or collection.',
  },
  '/build': {
    title: 'JobDrop Build: websites, business tools and spreadsheets made for you | JobDrop',
    description:
      'JobDrop builds websites, tools and spreadsheets for UK businesses: HR, rota management, stock and inventory, bookings and online shops. Buy a ready-made one, or tell us what you need for a free quote, with training and free support included.',
  },
  '/build/ready': {
    title: 'Ready-made business tools and spreadsheets | JobDrop Build',
    description:
      'Ready-made tools and spreadsheets built by JobDrop for UK businesses, with the price shown. Buy one by card, or ask us to change it for your business.',
  },
  '/build/contact': {
    title: 'Message the JobDrop Build team | JobDrop',
    description: 'Tell the JobDrop Build team about your business and the website or tool you need. We will get in touch with questions, then send you a free quote.',
  },
  '/terms': {
    title: 'Terms and Conditions | JobDrop',
    description: 'The rules for using JobDrop: Quick Jobs, Job Adverts, the Marketplace, the JobDrop Shop and JobDrop Build.',
  },
  '/guide': {
    title: 'How to use JobDrop: quick guide | JobDrop',
    description:
      'Step by step, with pictures: how to create your free JobDrop account, which account type to choose, what you see after you log in, and how to set up your profile.',
  },
  '/privacy': { title: 'Privacy Policy | JobDrop', description: 'What information JobDrop keeps, why, for how long, and your rights under UK GDPR.' },
};

/** Pages search engines should never list. */
const PRIVATE_PATHS = new Set(['/admin', '/build/purchases']);

/**
 * The pages of each part of the site the team can hide (supabase/020 and 023, src/features/sections/siteSections.ts).
 * While a part is hidden, its pages are left out of the sitemap and kept out of search results.
 */
const SECTION_PATHS: { section: string; pattern: RegExp }[] = [
  { section: 'quick', pattern: /^\/(quick-jobs|workers)$/ },
  { section: 'build', pattern: new RegExp(`^/build(/ready(/${UUID})?|/contact)?$`) },
  { section: 'jobs', pattern: new RegExp(`^/jobs(/${UUID})?$`) },
  { section: 'market', pattern: new RegExp(`^/market(/${UUID})?$`) },
  { section: 'shop', pattern: /^\/shop$/ },
];

/** The front page while Quick Jobs is hidden: no promise of local help around the home. */
const HOME_WITHOUT_QUICK_JOBS = {
  title: 'JobDrop: local jobs and work gear, all in one place',
  description:
    'JobDrop connects local businesses with people looking for work, and tradespeople with the vans, tools and workwear they need. Job adverts, a Marketplace for work gear with no commission, and the JobDrop Shop.',
};

/** The front page while the Marketplace is shown: it leads with selling (src/App.tsx gives the tab the same titles).
 *  "Free… no fees" only while listing is free (Admin Control → Posting fees). */
const HOME_MARKET_FREE = {
  title: 'JobDrop: Drop it. Sell it. Free, local, no fees',
  description:
    'Buy and sell work vans, tools, workwear and equipment with people near you on JobDrop. Free to list, it stays up until it sells, and no commission.',
};
const HOME_MARKET_CHARGED = {
  title: 'JobDrop: Drop it. Sell it. Local, no commission',
  description:
    "Buy and sell work vans, tools, workwear and equipment with people near you on JobDrop. Your item stays up until it sells, and there's no commission.",
};

const sectionOfPath = (path: string) => SECTION_PATHS.find(({ pattern }) => pattern.test(path))?.section ?? null;

/** The parts of the site the team has hidden. If the switches cannot be read (e.g. not set up yet), everything counts as shown. */
async function hiddenSections(env: SeoEnv): Promise<Set<string>> {
  try {
    const rows = await readPublic<{ id: string; visible: boolean }>(env, 'site_sections?select=id,visible');
    return new Set(rows.filter((row) => !row.visible).map((row) => row.id));
  } catch {
    return new Set();
  }
}

/** Whether the Marketplace listing fee is switched off (Admin Control → Posting fees, supabase/024_posting_fees.sql). */
async function listingIsFree(env: SeoEnv): Promise<boolean> {
  try {
    const rows = await readPublic<{ kind: string; charged: boolean }>(env, 'posting_fees?select=kind,charged');
    return rows.some((row) => row.kind === 'listing' && row.charged === false);
  } catch {
    return false;
  }
}

/** The Market's description while listing is free. */
const MARKET_FREE_DESCRIPTION =
  'Buy and sell work vans, pickups, lorries, tractors and plant, tools, workwear and equipment with local people and businesses. Free to list, no commission when it sells.';

// ---------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------

/** Handles robots.txt, sitemap.xml and the public pages; null for anything else (served as it is). */
export async function seoResponse(request: Request, env: SeoEnv): Promise<Response | null> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const url = new URL(request.url);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '').toLowerCase() : '/';

  if (path === '/robots.txt') return robots(env);
  if (path === '/sitemap.xml') return sitemap(env);

  const info = await pageInfo(path, env);
  if (!info) {
    // A file of the site (e.g. the logo) is served as it is. Any other address isn't a JobDrop page: the site
    // still opens (on its front page), but Google is told "404 Not Found", not a second copy of the front page.
    if (/\.[a-z0-9]+$/i.test(path)) return null;
    return renderPage(request, env, { title: 'Page not found | JobDrop', description: STATIC_PAGES['/'].description, path, noindex: true, status: 404 });
  }
  const section = sectionOfPath(path);
  if ((section && !info.noindex) || path === '/') {
    const hidden = await hiddenSections(env);
    if (section && hidden.has(section)) info.noindex = true;
    if (path === '/') {
      if (!hidden.has('market')) Object.assign(info, (await listingIsFree(env)) ? HOME_MARKET_FREE : HOME_MARKET_CHARGED);
      else if (hidden.has('quick')) Object.assign(info, HOME_WITHOUT_QUICK_JOBS);
    }
  }
  if (path === '/market' && !info.noindex) {
    // Free while the team has switched the listing fee off; otherwise the price they set (or a sale price).
    if (await listingIsFree(env)) info.description = MARKET_FREE_DESCRIPTION;
    else {
      const price = await listingPrice(env);
      if (price) info.description = info.description.replace('£1 to list', `${price} to list`);
    }
  }
  return renderPage(request, env, info);
}

/** What listing an item costs now, as the team set it in Admin Control (sale included), e.g. "£1" or "50p"; null if it can't be read. */
async function listingPrice(env: SeoEnv): Promise<string | null> {
  try {
    const [row] = await readPublic<{ price_pence: number; sale_pence: number | null; sale_ends_at: string | null }>(
      env,
      'posting_prices?kind=eq.listing&select=price_pence,sale_pence,sale_ends_at',
    );
    if (!row) return null;
    const onSale = row.sale_pence !== null && (row.sale_ends_at === null || new Date(row.sale_ends_at).getTime() > Date.now());
    const pence = onSale && row.sale_pence !== null ? row.sale_pence : row.price_pence;
    return pence < 100 ? `${pence}p` : pence % 100 === 0 ? `£${pence / 100}` : `£${(pence / 100).toFixed(2)}`;
  } catch {
    return null;
  }
}

async function pageInfo(path: string, env: SeoEnv): Promise<PageInfo | null> {
  const fixed = STATIC_PAGES[path];
  if (fixed) return { ...fixed, path, jsonLd: path === '/' ? siteJsonLd(env) : undefined };
  if (PRIVATE_PATHS.has(path)) return { title: 'JobDrop', description: STATIC_PAGES['/'].description, path, noindex: true };

  let match = new RegExp(`^/jobs/(${UUID})$`).exec(path);
  if (match) return advertPage(match[1], env);
  match = new RegExp(`^/market/(${UUID})$`).exec(path);
  if (match) return listingPage(match[1], env);
  match = new RegExp(`^/profile/(${UUID})$`).exec(path);
  if (match) return profilePage(match[1], env);
  match = new RegExp(`^/build/ready/(${UUID})$`).exec(path);
  if (match) return buildProductPage(match[1], env);
  // A personal offer is for one person only: never in search results.
  if (new RegExp(`^/build/offer/(${UUID})$`).test(path)) return { title: 'Your personal price | JobDrop Build', description: STATIC_PAGES['/build'].description, path, noindex: true };
  return null;
}

// ---------------------------------------------------------------------
// Reading public data (the database's rules decide what visitors may see)
// ---------------------------------------------------------------------

async function readPublic<Row>(env: SeoEnv, query: string): Promise<Row[]> {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/${query}`, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY } });
  if (!response.ok) throw new Error(`Supabase read failed: ${response.status}`);
  return (await response.json()) as Row[];
}

const publicPhoto = (env: SeoEnv, bucket: string, path: string) =>
  `${env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;

/** Text on one line, cut to about the length search results show. */
function summary(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : clean;
}

const gone = (path: string, what: string): PageInfo => ({
  title: `${what} is no longer available | JobDrop`,
  description: STATIC_PAGES['/'].description,
  path,
  noindex: true,
  status: 404,
});

// ---- Job adverts → Google for Jobs ----------------------------------

interface AdvertRow {
  id: string;
  title: string;
  employer: string;
  location: string;
  job_type: string;
  pay: string | null;
  description: string;
  created_at: string;
  paid_at: string | null;
  expires_at: string | null;
}

const EMPLOYMENT_TYPES: Record<string, string> = {
  'Full-time': 'FULL_TIME',
  'Part-time': 'PART_TIME',
  Temporary: 'TEMPORARY',
  Apprenticeship: 'OTHER',
};

/** "Leeds, LS1 4AP" → town and postcode, so Google can place the job. */
function splitLocation(location: string): { addressLocality: string; postalCode?: string } {
  const match = /^(.*?)[,\s]*\b([A-Z]{1,2}\d[A-Z\d]?(?:\s*\d[A-Z]{2})?)\s*$/i.exec(location.trim());
  if (match && match[1].trim()) return { addressLocality: match[1].trim().replace(/,$/, ''), postalCode: match[2].toUpperCase() };
  return { addressLocality: location.trim() };
}

const PAY_UNITS: [RegExp, string][] = [
  [/hour|hr\b|p\/h|ph\b/i, 'HOUR'],
  [/day|daily/i, 'DAY'],
  [/week|wk\b|pw\b/i, 'WEEK'],
  [/month|pcm|pm\b/i, 'MONTH'],
  [/year|annum|annual|pa\b|p\.a\.|salary/i, 'YEAR'],
];

/** "£12.50 per hour", "£24,000 - £28,000 a year" → Google's salary format; null if it can't be read. */
function salary(pay: string | null): unknown {
  if (!pay) return null;
  // Only amounts in pounds, so "40 hours a week" isn't read as pay: "£12", "£24k", "£12 - 14", "£24,000 to £28,000".
  const amount = (digits: string | undefined, thousands: string | undefined) => (digits ? Number(digits) * (thousands ? 1000 : 1) : NaN);
  const match = /£\s*(\d+(?:\.\d+)?)\s*(k\b)?(?:\s*(?:-|–|to)\s*£?\s*(\d+(?:\.\d+)?)\s*(k\b)?)?/i.exec(pay.replace(/,/g, ''));
  const numbers = match ? [amount(match[1], match[2]), amount(match[3], match[4])].filter((n) => n > 0) : [];
  const unit = PAY_UNITS.find(([pattern]) => pattern.test(pay))?.[1];
  if (numbers.length === 0 || !unit) return null;
  const value =
    numbers.length >= 2
      ? { '@type': 'QuantitativeValue', minValue: Math.min(numbers[0], numbers[1]), maxValue: Math.max(numbers[0], numbers[1]), unitText: unit }
      : { '@type': 'QuantitativeValue', value: numbers[0], unitText: unit };
  return { '@type': 'MonetaryAmount', currency: 'GBP', value };
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

/** Plain text with line breaks → simple HTML paragraphs, as Google asks for in job descriptions. */
const paragraphs = (text: string) =>
  text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('');

async function advertPage(id: string, env: SeoEnv): Promise<PageInfo> {
  const path = `/jobs/${id}`;
  const [advert] = await readPublic<AdvertRow>(env, `job_adverts?id=eq.${id}&select=id,title,employer,location,job_type,pay,description,created_at,paid_at,expires_at`);
  if (!advert) return gone(path, 'This job advert');

  const pay = advert.pay ? ` · ${advert.pay}` : '';
  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org/',
    '@type': 'JobPosting',
    title: advert.title,
    description: paragraphs(advert.description),
    identifier: { '@type': 'PropertyValue', name: SITE_NAME, value: advert.id },
    datePosted: advert.paid_at ?? advert.created_at,
    employmentType: EMPLOYMENT_TYPES[advert.job_type] ?? 'OTHER',
    hiringOrganization: { '@type': 'Organization', name: advert.employer },
    jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', ...splitLocation(advert.location), addressCountry: 'GB' } },
    directApply: true,
  };
  if (advert.expires_at) jsonLd.validThrough = advert.expires_at;
  const baseSalary = salary(advert.pay);
  if (baseSalary) jsonLd.baseSalary = baseSalary;

  return {
    title: `${advert.title} at ${advert.employer}, ${advert.location} | JobDrop`,
    description: summary(`${advert.job_type} job in ${advert.location}${pay}. ${advert.description}`),
    path,
    jsonLd,
  };
}

// ---- Marketplace items ------------------------------------------------

interface ListingRow {
  id: string;
  title: string;
  description: string;
  price: number | string;
  location: string;
  condition: string;
  photos: string[] | null;
  seller_name: string;
}

const CONDITIONS: Record<string, string> = {
  new: 'https://schema.org/NewCondition',
  like_new: 'https://schema.org/UsedCondition',
  good: 'https://schema.org/UsedCondition',
  fair: 'https://schema.org/UsedCondition',
  spares: 'https://schema.org/DamagedCondition',
};

async function listingPage(id: string, env: SeoEnv): Promise<PageInfo> {
  const path = `/market/${id}`;
  const [item] = await readPublic<ListingRow>(env, `marketplace_listings?id=eq.${id}&select=id,title,description,price,location,condition,photos,seller_name`);
  if (!item) return gone(path, 'This item');

  const price = Number(item.price);
  const priceText = `£${price.toLocaleString('en-GB', { maximumFractionDigits: 2 })}`;
  const photos = (item.photos ?? []).map((photo) => publicPhoto(env, 'marketplace', photo));
  return {
    title: `${item.title}, ${priceText} in ${item.location} | JobDrop Marketplace`,
    description: summary(`${priceText} · ${item.location}. ${item.description}`),
    path,
    image: photos[0],
    jsonLd: {
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: item.title,
      description: summary(item.description, 5000),
      ...(photos.length > 0 ? { image: photos } : {}),
      offers: {
        '@type': 'Offer',
        url: `${env.SITE_URL}${path}`,
        price: price.toFixed(2),
        priceCurrency: 'GBP',
        availability: 'https://schema.org/InStock',
        itemCondition: CONDITIONS[item.condition] ?? 'https://schema.org/UsedCondition',
        seller: { '@type': 'Person', name: item.seller_name },
      },
    },
  };
}

// ---- JobDrop Build ready-made products --------------------------------

interface BuildProductRow {
  title: string;
  summary: string;
  description: string;
  price_pence: number;
  photos: string[] | null;
}

async function buildProductPage(id: string, env: SeoEnv): Promise<PageInfo> {
  const path = `/build/ready/${id}`;
  const [product] = await readPublic<BuildProductRow>(env, `build_products?id=eq.${id}&published=eq.true&select=title,summary,description,price_pence,photos`);
  if (!product) return gone(path, 'This product');

  const price = product.price_pence / 100;
  const priceText = `£${price.toLocaleString('en-GB', { maximumFractionDigits: 2 })}`;
  const photos = (product.photos ?? []).map((photo) => publicPhoto(env, 'build', photo));
  return {
    title: `${product.title}, ${priceText} | JobDrop Build`,
    description: summary(`${priceText}. ${product.summary || product.description}`),
    path,
    image: photos[0],
    jsonLd: {
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.title,
      description: summary(product.description, 5000),
      ...(photos.length > 0 ? { image: photos } : {}),
      brand: { '@type': 'Brand', name: 'JobDrop' },
      offers: {
        '@type': 'Offer',
        url: `${env.SITE_URL}${path}`,
        price: price.toFixed(2),
        priceCurrency: 'GBP',
        availability: 'https://schema.org/InStock',
        seller: { '@type': 'Organization', name: 'JobDrop' },
      },
    },
  };
}

// ---- Profiles ---------------------------------------------------------

interface ProfileRow {
  name: string;
  role: string;
  is_business: boolean;
  business_name: string;
  headline: string;
  about: string;
  trades: string[];
  area: string;
  photo_path: string | null;
}

async function profilePage(id: string, env: SeoEnv): Promise<PageInfo> {
  const path = `/profile/${id}`;
  // Visitors (and so search engines) can only read profiles their owners show to everyone.
  const [profile] = await readPublic<ProfileRow>(env, `member_profiles?user_id=eq.${id}&select=name,role,is_business,business_name,headline,about,trades,area,photo_path`);
  if (!profile) return { title: 'Profile | JobDrop', description: STATIC_PAGES['/'].description, path, noindex: true };

  const business = profile.is_business && profile.business_name ? profile.business_name : '';
  const name = business || profile.name;
  const what = business ? profile.headline : profile.trades.join(', ');
  const where = profile.area ? ` in ${profile.area}` : '';
  return {
    title: `${name}${what ? `, ${what}` : ''}${where} | JobDrop`,
    description: summary([profile.headline, profile.about].filter(Boolean).join('. ') || `${name} on JobDrop${where}.`),
    path,
    image: profile.photo_path ? publicPhoto(env, 'worker-photos', profile.photo_path) : undefined,
  };
}

// ---- The whole site ---------------------------------------------------

const siteJsonLd = (env: SeoEnv) => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${env.SITE_URL}/#organization`,
      name: SITE_NAME,
      url: env.SITE_URL,
      logo: `${env.SITE_URL}/images/logo-512.png`,
      email: 'jobdrop.work@gmail.com',
    },
    { '@type': 'WebSite', '@id': `${env.SITE_URL}/#website`, name: SITE_NAME, url: env.SITE_URL, publisher: { '@id': `${env.SITE_URL}/#organization` } },
  ],
});

// ---------------------------------------------------------------------
// Writing the page
// ---------------------------------------------------------------------

async function renderPage(request: Request, env: SeoEnv, info: PageInfo): Promise<Response> {
  // The website's page, fetched fresh (no "not modified" answer, which would have no page to fill in).
  const page = await env.ASSETS.fetch(new Request(new URL('/', request.url), { headers: { Accept: 'text/html' } }));
  if (!page.ok || !(page.headers.get('Content-Type') ?? '').includes('text/html')) return page;

  const address = `${env.SITE_URL}${info.path === '/' ? '/' : info.path}`;
  const image = info.image ?? `${env.SITE_URL}${DEFAULT_IMAGE}`;
  const ownImage = info.image !== undefined;
  const meta = (attribute: 'name' | 'property', key: string, value: string) => ({
    selector: `meta[${attribute}="${key}"]`,
    value,
  });
  const replacements = [
    meta('name', 'description', info.description),
    meta('property', 'og:url', address),
    meta('property', 'og:title', info.title),
    meta('property', 'og:description', info.description),
    meta('property', 'og:image', image),
    meta('name', 'twitter:title', info.title),
    meta('name', 'twitter:description', info.description),
    meta('name', 'twitter:image', image),
  ];

  let rewriter = new HTMLRewriter().on('title', { element: (element) => void element.setInnerContent(info.title) });
  for (const { selector, value } of replacements) {
    rewriter = rewriter.on(selector, { element: (element) => void element.setAttribute('content', value) });
  }
  if (ownImage) {
    // The size, type and description given are for the JobDrop picture, not this one.
    for (const key of ['og:image:width', 'og:image:height', 'og:image:type', 'og:image:alt']) {
      rewriter = rewriter.on(`meta[property="${key}"]`, { element: (element) => void element.remove() });
    }
  }

  const extra = [
    info.noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${escapeHtml(address)}" />`,
    // "<" is written as \u003c so nothing in the data can end the script early.
    info.jsonLd ? `<script type="application/ld+json">${JSON.stringify(info.jsonLd).replace(/</g, '\\u003c')}</script>` : '',
  ].join('');
  rewriter = rewriter.on('head', { element: (element) => void element.append(extra, { html: true }) });

  const filled = rewriter.transform(page);
  const headers = new Headers(filled.headers);
  headers.delete('ETag');
  headers.delete('Content-Length');
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  return new Response(request.method === 'HEAD' ? null : filled.body, { status: info.status ?? 200, headers });
}

// ---------------------------------------------------------------------
// robots.txt and sitemap.xml
// ---------------------------------------------------------------------

function robots(env: SeoEnv): Response {
  const body = ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /api/', '', `Sitemap: ${env.SITE_URL}/sitemap.xml`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}

async function sitemap(env: SeoEnv): Promise<Response> {
  const urls: { path: string; lastmod?: string }[] = Object.keys(STATIC_PAGES).map((path) => ({ path }));
  const safely = async <Row>(query: string) => {
    try {
      return await readPublic<Row>(env, query);
    } catch (error) {
      console.error('Sitemap read failed', query, error);
      return [];
    }
  };
  const [adverts, items, profiles, buildProducts, hidden] = await Promise.all([
    safely<{ id: string; paid_at: string | null; created_at: string }>('job_adverts?select=id,paid_at,created_at&order=created_at.desc&limit=1000'),
    safely<{ id: string; paid_at: string | null; created_at: string }>('marketplace_listings?select=id,paid_at,created_at&order=created_at.desc&limit=1000'),
    safely<{ user_id: string; updated_at: string }>('member_profiles?select=user_id,updated_at&order=updated_at.desc&limit=1000'),
    safely<{ id: string; updated_at: string }>('build_products?published=eq.true&select=id,updated_at&order=updated_at.desc&limit=500'),
    hiddenSections(env),
  ]);
  for (const product of buildProducts) urls.push({ path: `/build/ready/${product.id}`, lastmod: product.updated_at });
  for (const advert of adverts) urls.push({ path: `/jobs/${advert.id}`, lastmod: advert.paid_at ?? advert.created_at });
  for (const item of items) urls.push({ path: `/market/${item.id}`, lastmod: item.paid_at ?? item.created_at });
  for (const profile of profiles) urls.push({ path: `/profile/${profile.user_id}`, lastmod: profile.updated_at });
  // Parts of the site the team has hidden are left out.
  const listed = urls.filter(({ path }) => {
    const section = sectionOfPath(path);
    return !section || !hidden.has(section);
  });

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...listed.map(
      ({ path, lastmod }) =>
        `  <url><loc>${escapeHtml(`${env.SITE_URL}${path}`)}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}</url>`,
    ),
    '</urlset>',
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
