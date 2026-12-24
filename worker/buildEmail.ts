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
  /** The ready-made product the request is about, if any. */
  product_title?: string | null;
}

/** What each tick box on the form means. Keep in step with BUILD_NEEDS in src/features/build/buildOptions.ts. */
export const NEED_LABELS: Record<string, string> = {
  website: 'A website',
  hr: 'HR tool',
  rota: 'Rota management',
  inventory: 'Inventory / stock management',
  booking: 'Bookings and appointments',
  shop: 'Online shop',
  spreadsheet: 'Spreadsheets',
  other: 'Something else',
};

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

/** Visitor-typed text on one line, cut to a sensible length. */
export function oneLine(value: string, max = 120): string {
  const text = value.replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** e.g. "Thursday 24 December at 3:05 pm", in UK time. */
export function ukDateTime(iso: string): string {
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

/** One email to the team: a heading, a table of details, an optional box of text and a button. `brand` is the name at the top. */
export function teamEmailHtml(
  subject: string,
  heading: string,
  details: [string, string][],
  boxTitle: string,
  boxText: string,
  buttonUrl: string,
  buttonLabel: string,
  footer: string,
  brand = 'JobDrop Build',
): string {
  const rows = details
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;font-size:14px;line-height:20px;color:${INK_500};vertical-align:top;white-space:nowrap;">${escapeHtml(label)}</td>` +
        `<td style="padding:6px 0;font-size:15px;line-height:20px;color:${INK_900};">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
  const box = boxText
    ? `<p style="margin:0 0 8px;font-size:14px;line-height:20px;color:${INK_500};">${escapeHtml(boxTitle)}</p>\n<div style="margin:0 0 24px;padding:16px;border-radius:10px;background:${INK_100};font-size:15px;line-height:23px;color:${INK_700};">${escapeHtml(boxText.trim()).replace(/\r?\n/g, '<br>')}</div>`
    : '';
  return `<!DOCTYPE html>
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
<tr><td style="background:${INK_900};padding:18px 28px;font-size:22px;font-weight:bold;color:${GOLD_400};">${escapeHtml(brand)}</td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:28px;color:${INK_900};">${escapeHtml(heading)}</h1>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">${rows}</table>
${box}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 8px;"><tr>
<td style="border-radius:10px;background:${GOLD_500};"><a href="${escapeHtml(buttonUrl)}" style="display:inline-block;padding:12px 22px;font-size:16px;font-weight:bold;color:${INK_900};text-decoration:none;border-radius:10px;">${escapeHtml(buttonLabel)}</a></td>
</tr></table>
</td></tr>
<tr><td style="padding:18px 28px 24px;border-top:1px solid ${INK_100};font-size:13px;line-height:20px;color:${INK_500};">
${escapeHtml(footer)}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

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
    ['About the product', oneLine(row.product_title ?? '', 80)],
    ['Interested in', needs.join(', ')],
    ['JobDrop account', row.user_id ? 'Yes, they were logged in' : 'No'],
    ['Sent', when],
  ].filter((pair): pair is [string, string] => pair[1] !== '');

  const subject = `JobDrop Build request from ${name}${business ? `, ${business}` : ''}`;

  const html = teamEmailHtml(subject, `New request from ${name}`, details, 'Their message', row.message, adminUrl, 'Open Admin Control', `Reply to this email to answer ${name} directly. In Admin Control → JobDrop Build → Requests you can mark where it is up to and keep notes.`);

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

/** A paid JobDrop Build order, as build_order_paid returns it. */
export interface PaidBuildOrder {
  order_id: string;
  order_number: number;
  title: string;
  amount_pence: number;
  download_name: string | null;
  buyer_name: string;
  buyer_email: string;
  phone: string | null;
  is_offer: boolean;
}

const pounds = (pence: number) => `£${(pence / 100).toFixed(2).replace(/\.00$/, '')}`;

/** Tells the team someone has paid for a ready-made product or a personal offer, so they can set it up. */
export function buildOrderEmail(order: PaidBuildOrder, siteUrl: string): { subject: string; html: string; text: string } {
  const adminUrl = `${siteUrl.replace(/\/+$/, '')}/admin`;
  const name = oneLine(order.buyer_name, 80) || 'A JobDrop member';
  const title = oneLine(order.title, 80);
  const subject = `JobDrop Build order B-${order.order_number} paid: ${title}`;
  const details: [string, string][] = [
    ['Order', `B-${order.order_number}`],
    ['Product', title],
    ['Price paid', pounds(order.amount_pence)],
    ['Type', order.is_offer ? 'Personal offer' : 'Ready-made product at the listed price'],
    ['Download', order.download_name ? `${oneLine(order.download_name, 120)} (they can download it now)` : ''],
    ['Buyer', name],
    ['Email', oneLine(order.buyer_email, 254)],
    ['Phone', oneLine(order.phone ?? '', 40)],
  ].filter((pair): pair is [string, string] => pair[1] !== '');
  const footer = `Reply to this email to contact ${name}. In Admin Control → JobDrop Build → Orders you can mark it as being set up or done, and keep notes.`;
  const html = teamEmailHtml(subject, `${name} paid for ${title}`, details, '', '', adminUrl, 'Open Admin Control', footer);
  const text = [`${name} paid for ${title}`, '', ...details.map(([label, value]) => `${label}: ${value}`), '', `Open Admin Control: ${adminUrl}`, '', '--', footer].join('\n');
  return { subject, html, text };
}
