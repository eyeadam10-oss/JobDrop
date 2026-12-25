// Feedback about the website: the Feedback button on every page sends it to the server
// (worker/index.ts, POST /api/feedback), which saves it (supabase/018_feedback.sql) and
// emails it to the JobDrop team. The team reads it in Admin Control → Website feedback.
import { supabase } from '@/lib/supabase';
import type { FeedbackKind, FeedbackStatus } from '@/types';

/** The team's inbox: for anyone who needs an answer. */
export const FEEDBACK_EMAIL = 'jobdrop.work@gmail.com';

export const FEEDBACK_LIMITS = { messageMin: 5, message: 2000 };

/** The choices on the form. Keep the labels in step with FEEDBACK_KIND_LABELS in worker/feedbackEmail.ts. */
export const FEEDBACK_KINDS: { id: FeedbackKind; label: string; question: string; placeholder: string }[] = [
  {
    id: 'idea',
    label: 'An idea',
    question: "What's your idea?",
    placeholder: 'e.g. It would help if I could save Marketplace items to look at later.',
  },
  {
    id: 'problem',
    label: "Something isn't working",
    question: 'What went wrong, and what were you trying to do?',
    placeholder: 'e.g. I pressed "Send" on the Marketplace and nothing happened. I was on my phone.',
  },
  {
    id: 'praise',
    label: 'Something I like',
    question: 'What do you like?',
    placeholder: 'e.g. Listing my van on the Marketplace was really easy.',
  },
  {
    id: 'other',
    label: 'Other',
    question: 'Your feedback',
    placeholder: 'Tell us anything about the website.',
  },
];

export const feedbackKindLabel = (kind: FeedbackKind) => FEEDBACK_KINDS.find((option) => option.id === kind)?.label ?? 'Other';

/** Where each piece of feedback is up to, in Admin Control. */
export const FEEDBACK_STATUSES: { id: FeedbackStatus; label: string; className: string }[] = [
  { id: 'new', label: 'New', className: 'bg-accent-100 text-accent-800 dark:bg-accent-500/15 dark:text-accent-300' },
  { id: 'read', label: 'Seen', className: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300' },
  { id: 'done', label: 'Dealt with', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' },
];

/**
 * Sends feedback to the JobDrop team. If the sender is logged in, their login goes with it so the
 * team can see who sent it. `page` is the page they were on; `trap` is a box people never see (see the form).
 */
export async function submitFeedback(kind: FeedbackKind, message: string, page: string, trap: string): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  let response: Response;
  try {
    response = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ kind, message, page, company_fax: trap }),
    });
  } catch {
    throw new Error('JobDrop could not be reached. Check your internet connection and try again.');
  }
  const result = (await response.json().catch(() => null)) as { status?: string; error?: string } | null;
  if (!response.ok || result?.status !== 'sent') {
    throw new Error(result?.error || `Your feedback could not be sent right now. Please try again in a minute, or email ${FEEDBACK_EMAIL}.`);
  }
}
