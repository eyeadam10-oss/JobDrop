// Security settings sent with every page, file and /api answer, telling browsers how to protect visitors:
// always use https, never show JobDrop inside another website's page (stops "clickjacking"), and only run
// JobDrop's own code, talking only to JobDrop and its database (Supabase).
//
// public/_headers sends the same settings with the files Cloudflare serves without this server
// (pages such as /chat, the website's code, pictures). Keep the two the same.

/** Used if SUPABASE_URL is missing, which should never happen (it is set in wrangler.jsonc). */
const DEFAULT_SUPABASE = 'https://tgkklmgrgkanfupgoyws.supabase.co';

export function securityHeaders(supabaseUrl: string | undefined): Record<string, string> {
  let supabase = DEFAULT_SUPABASE;
  try {
    if (supabaseUrl) supabase = new URL(supabaseUrl).origin;
  } catch {
    // Keep the default.
  }
  // Live updates (chats, group chats) come over a WebSocket from the same address.
  const realtime = supabase.replace(/^https:/, 'wss:');

  return {
    // Browsers that have visited once always use https for a year, even if someone types http://.
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self'",
      // React and the charts set some styles directly on elements.
      "style-src 'self' 'unsafe-inline'",
      // Photos come from Supabase Storage; previews of photos being added are blob: and data: addresses.
      `img-src 'self' data: blob: ${supabase}`,
      "font-src 'self' data:",
      `connect-src 'self' ${supabase} ${realtime}`,
      "media-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      'upgrade-insecure-requests',
    ].join('; '),
  };
}

/** The same response, with the security settings added. */
export function withSecurityHeaders(response: Response, supabaseUrl: string | undefined): Response {
  const secured = new Response(response.body, response);
  for (const [name, value] of Object.entries(securityHeaders(supabaseUrl))) secured.headers.set(name, value);
  return secured;
}
