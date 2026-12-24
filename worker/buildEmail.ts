/**
 * The email the JobDrop team gets when someone sends a message from the
 * JobDrop Build page (see supabase/016_jobdrop_build.sql and buildRequest in
 * worker/index.ts). It goes only to the team, so it includes what they wrote.
 * Everything in it was typed by a visitor, so it is always escaped.
 */

/** One request, as the database returns it. */
export interface BuildRequestRow {
  id: string;
  name: string;
  business: string;
  email: string;
  phone: string;
  website: string;
  needs: string[];
  message: string;
  user_id: string | null;
  created_at: string;
}

/** What each tick box on the form means. Keep in step with BUILD_NEEDS in src/features/build/buildOptions.ts. */
export const NEED_LABELS: Record<string, string> = {
  website: 'A website',
  hr: 'HR tool',
  rota: 'Rota management',
  inventory: 'Inventory / stock management',
  booking: 'Bookings and appointments',
  shop: 'Online shop',
  other: 'Something else',
};

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

/** Visitor-typed text on one line, cut to a sensible length. */
function oneLine(value: string, max = 120): string {
  const text = value.replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** e.g. "Thursday 24 December at 3:05 pm", in UK time. */
function ukDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long' }).format(date);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: '2-digit', hour12: true }).format(date);
  return `${day} at ${time.replace(/\s/g, ' ').toLowerCase()}`;
}

const INK_900 = '#171b22';
const INK_700 = '#383c45';
const INK_500 = '#6c727d';
const INK_100 = '#eeeff1';
const GOLD_400 = '#d9a845';
const GOLD_500 = '#c8902f';

export function buildRequestEmail(row: BuildRequestRow, siteUrl: string): { subject: string; html: string; text: string } {
  const site = siteUrl.replace(/\/+$/, '');
  const adminUrl = `${site}/admin`;
  const name = oneLine(row.name, 80) || 'Someone';
  const business = oneLine(row.business, 120);
  const needs = row.needs.map((need) => NEED_LABELS[need] ?? need);
  const when = ukDateTime(row.created_at);

  const details: [string, string][] = [
    ['Name', name],
    ['Business', business],
    ['Email', oneLine(row.email, 254)],
    ['Phone', oneLine(row.phone, 40)],
    ['Their website', oneLine(row.website, 200)],
    ['Interested in', needs.join(', ')],
    ['JobDrop account', row.user_id ? 'Yes, they were logged in' : 'No'],
    ['Sent', when],
  ].filter((pair): pair is [string, string] => pair[1] !== '');

  const subject = `JobDrop Build request from ${name}${business ? `, ${business}` : ''}`;

  const rows = details
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;font-size:14px;line-height:20px;color:${INK_500};vertical-align:top;white-space:nowrap;">${escapeHtml(label)}</td>` +
        `<td style="padding:6px 0;font-size:15px;line-height:20px;color:${INK_900};">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
  const message = escapeHtml(row.message.trim()).replace(/\r?\n/g, '<br>');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${INK_100};font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${INK_100};padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
<tr><td style="background:${INK_900};padding:18px 28px;font-size:22px;font-weight:bold;color:${GOLD_400};">JobDrop Build</td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:28px;color:${INK_900};">New request from ${escapeHtml(name)}</h1>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">${rows}</table>
<p style="margin:0 0 8px;font-size:14px;line-height:20px;color:${INK_500};">Their message</p>
<div style="margin:0 0 24px;padding:16px;border-radius:10px;background:${INK_100};font-size:15px;line-height:23px;color:${INK_700};">${message}</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 8px;"><tr>
<td style="border-radius:10px;background:${GOLD_500};"><a href="${escapeHtml(adminUrl)}" style="display:inline-block;padding:12px 22px;font-size:16px;font-weight:bold;color:${INK_900};text-decoration:none;border-radius:10px;">Open Admin Control</a></td>
</tr></table>
</td></tr>
<tr><td style="padding:18px 28px 24px;border-top:1px solid ${INK_100};font-size:13px;line-height:20px;color:${INK_500};">
Reply to this email to answer ${escapeHtml(name)} directly. In Admin Control → JobDrop Build → Requests you can mark where it is up to and keep notes.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    `New JobDrop Build request from ${name}`,
    '',
    ...details.map(([label, value]) => `${label}: ${value}`),
    '',
    'Their message:',
    row.message.trim(),
    '',
    `Open Admin Control: ${adminUrl}`,
    '',
    '--',
    `Reply to this email to answer ${name} directly. In Admin Control → JobDrop Build → Requests you can mark where it is up to and keep notes.`,
  ].join('\n');

  return { subject, html, text };
}
