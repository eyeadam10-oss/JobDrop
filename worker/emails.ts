/**
 * The notification emails JobDrop sends (see supabase/010_notifications.sql for when).
 *
 * They never contain what someone wrote: only who, which job or item, and a link
 * back to JobDrop. Names and titles are typed by members, so they are always escaped.
 */

export type PostKind = 'quick' | 'advert' | 'listing';

/** One email the database says is due, from email_claim. */
export interface QueuedEmail {
  id: string;
  kind: 'message' | 'application' | 'reminder';
  email: string;
  name: string;
  data: Record<string, unknown> | null;
}

export interface BuiltEmail {
  subject: string;
  html: string;
  text: string;
}

/** What each kind of post costs and how long paying adds; `free` posts are renewed for nothing. */
export type Fees = Record<PostKind, { pence: number; days: number; free?: boolean }>;

const POSTS: Record<PostKind, { name: string; page: string; pageName: string }> = {
  quick: { name: 'quick job', page: 'my-quick-jobs', pageName: 'My Quick Jobs' },
  advert: { name: 'job advert', page: 'my-adverts', pageName: 'My Adverts' },
  listing: { name: 'Marketplace item', page: 'my-listings', pageName: 'My Listings' },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Member-typed text on one line, cut to a sensible length. */
function clean(value: unknown, max = 80): string {
  const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 1);

const priceText = (pence: number) => `£${pence % 100 === 0 ? pence / 100 : (pence / 100).toFixed(2)}`;

/** e.g. "Monday 21 December at 3:05 pm", in UK time. */
function ukDateTime(iso: unknown): string | null {
  if (typeof iso !== 'string') return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long' }).format(date);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
  return `${day} at ${time.replace(/\s/g, ' ').toLowerCase()}`;
}

interface Content {
  subject: string;
  heading: string;
  /** Plain text; titles in quotes are added by the caller. */
  paragraphs: string[];
  button: { label: string; url: string };
}

/** The subject, HTML and plain text of one email, or null if the database sent something unexpected. */
export function buildEmail(item: QueuedEmail, siteUrl: string, fees: Fees): BuiltEmail | null {
  const site = siteUrl.replace(/\/+$/, '');
  const content = contentFor(item, site, fees);
  if (!content) return null;
  const firstName = clean(item.name, 40).split(' ')[0] || 'there';
  const settingsUrl = `${site}/?go=settings`;
  return {
    subject: content.subject,
    html: renderHtml(content, firstName, settingsUrl),
    text: renderText(content, firstName, settingsUrl),
  };
}

function contentFor(item: QueuedEmail, site: string, fees: Fees): Content | null {
  const data = item.data ?? {};
  const title = clean(data.title, 90);

  if (item.kind === 'message') {
    const chat = typeof data.chat === 'string' && UUID.test(data.chat) ? data.chat : null;
    if (!chat) return null;
    const from = clean(data.from, 50) || 'Someone';
    const messages = count(data.count);
    const offer = data.offer === true;
    const what =
      messages > 1 ? `${messages} messages${offer ? ', including a price offer,' : ''}` : offer ? 'a price offer' : 'a message';
    return {
      subject: offer ? `${from} sent you an offer on JobDrop` : `New message from ${from} on JobDrop`,
      heading: offer ? 'You have a new offer' : 'You have a new message',
      paragraphs: [
        // A message sent from someone's profile isn't about a job or item, so there's nothing to name.
        data.topic === 'direct' ? `${from} sent you ${what} on JobDrop.` : `${from} sent you ${what} about “${title || 'your chat'}”.`,
        "Open the chat on JobDrop to read it and reply. We won't email you about this chat again until you've opened it.",
      ],
      button: { label: 'Open the chat', url: `${site}/?go=chat&chat=${chat}` },
    };
  }

  if (item.kind === 'application') {
    if (!title) return null;
    const applications = count(data.count);
    return {
      subject: applications > 1 ? `${applications} new applications for ${title}` : `New application for ${title}`,
      heading: applications > 1 ? `${applications} new applications` : 'You have a new application',
      paragraphs: [
        applications > 1
          ? `${applications} people have applied for your job advert “${title}”.`
          : `Someone has applied for your job advert “${title}”.`,
        'Open My Adverts on JobDrop to see who applied, with their CV and cover letter if they sent one.',
      ],
      button: { label: 'See applications', url: `${site}/?go=my-adverts` },
    };
  }

  if (item.kind === 'reminder') {
    const kind = data.post_kind;
    if (kind !== 'quick' && kind !== 'advert' && kind !== 'listing') return null;
    const ends = ukDateTime(data.expires_at);
    if (!ends) return null;
    const post = POSTS[kind];
    const fee = fees[kind];
    return {
      subject: `Your ${post.name} ends on ${ends.split(' at ')[0]}`,
      heading: `Your ${post.name} ends soon`,
      paragraphs: [
        `Your ${post.name} “${title}” comes off JobDrop on ${ends}.`,
        `If you still need it, you can keep it up for another ${fee.days} days ${fee.free ? 'for free' : `for ${priceText(fee.pence)}`} from ${post.pageName}. The extra days are added after the current end date. If you don't need it any more, there's nothing to do.`,
      ],
      button: { label: `Open ${post.pageName}`, url: `${site}/?go=${post.page}` },
    };
  }

  return null;
}

// Night & Gold colours, from src/theme/palettes.ts.
const INK_900 = '#171b22';
const INK_700 = '#383c45';
const INK_500 = '#6c727d';
const INK_100 = '#eeeff1';
const GOLD_400 = '#d9a845';
const GOLD_500 = '#c8902f';

function renderHtml(content: Content, firstName: string, settingsUrl: string): string {
  const paragraphs = content.paragraphs
    .map((text) => `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:${INK_700};">${escapeHtml(text)}</p>`)
    .join('');
  const url = escapeHtml(content.button.url);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(content.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${INK_100};font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${INK_100};padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;">
<tr><td style="background:${INK_900};padding:18px 28px;font-size:22px;font-weight:bold;color:${GOLD_400};">JobDrop</td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:28px;color:${INK_900};">${escapeHtml(content.heading)}</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:${INK_700};">Hi ${escapeHtml(firstName)},</p>
${paragraphs}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 8px;"><tr>
<td style="border-radius:10px;background:${GOLD_500};"><a href="${url}" style="display:inline-block;padding:12px 22px;font-size:16px;font-weight:bold;color:${INK_900};text-decoration:none;border-radius:10px;">${escapeHtml(content.button.label)}</a></td>
</tr></table>
</td></tr>
<tr><td style="padding:18px 28px 24px;border-top:1px solid ${INK_100};font-size:13px;line-height:20px;color:${INK_500};">
You're getting this email because you have a JobDrop account. To choose which emails you get, go to <a href="${escapeHtml(settingsUrl)}" style="color:${INK_500};">Settings → Email notifications</a>.<br>
Replies to this email go to the JobDrop team, not to other members.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function renderText(content: Content, firstName: string, settingsUrl: string): string {
  return [
    `Hi ${firstName},`,
    '',
    ...content.paragraphs.flatMap((text) => [text, '']),
    `${content.button.label}: ${content.button.url}`,
    '',
    '--',
    `You're getting this email because you have a JobDrop account. To choose which emails you get, go to Settings → Email notifications: ${settingsUrl}`,
    'Replies to this email go to the JobDrop team, not to other members.',
  ].join('\n');
}
