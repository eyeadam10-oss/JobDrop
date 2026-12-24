/**
 * The email the JobDrop team gets when someone sends feedback with the
 * Feedback button (see supabase/018_feedback.sql and sendFeedback in
 * worker/index.ts). It goes only to the team. Everything in it was typed
 * by a visitor, so teamEmailHtml escapes it.
 */
import { oneLine, teamEmailHtml, ukDateTime } from './buildEmail';

/** One piece of feedback, as the database returns it (feedback_for_server). */
export interface FeedbackRow {
  id: string;
  user_id: string | null;
  kind: string;
  message: string;
  page: string;
  created_at: string;
  /** The sender's profile name, if they were logged in. */
  member_name?: string | null;
}

/** What each choice on the form means. Keep in step with FEEDBACK_KINDS in src/features/feedback/feedbackOptions.ts. */
export const FEEDBACK_KIND_LABELS: Record<string, string> = {
  idea: 'An idea',
  problem: "Something isn't working",
  praise: 'Something I like',
  other: 'Other',
};

export function feedbackEmail(row: FeedbackRow, siteUrl: string): { subject: string; html: string; text: string } {
  const site = siteUrl.replace(/\/+$/, '');
  const adminUrl = `${site}/admin`;
  const kind = FEEDBACK_KIND_LABELS[row.kind] ?? 'Other';
  const member = oneLine(row.member_name ?? '', 80);
  const from = row.user_id ? (member ? `${member} (JobDrop member)` : 'A JobDrop member') : 'A visitor who was not logged in';

  const details: [string, string][] = [
    ['Kind', kind],
    ['From', from],
    ['Page', oneLine(row.page, 80)],
    ['Sent', ukDateTime(row.created_at)],
  ].filter((pair): pair is [string, string] => pair[1] !== '');

  const subject = `JobDrop feedback: ${kind}`;
  const footer = row.user_id
    ? 'This was sent with the Feedback button. In Admin Control → Website feedback you can mark it as seen or dealt with, keep notes, and open their profile to message them.'
    : 'This was sent with the Feedback button. They were not logged in, so there is no way to reply. In Admin Control → Website feedback you can mark it as seen or dealt with and keep notes.';

  const html = teamEmailHtml(subject, `New feedback: ${kind}`, details, 'What they wrote', row.message, adminUrl, 'Open Admin Control', footer, 'JobDrop');

  const text = [
    `New JobDrop feedback: ${kind}`,
    '',
    ...details.map(([label, value]) => `${label}: ${value}`),
    '',
    'What they wrote:',
    row.message.trim(),
    '',
    `Open Admin Control: ${adminUrl}`,
    '',
    '--',
    footer,
  ].join('\n');

  return { subject, html, text };
}
