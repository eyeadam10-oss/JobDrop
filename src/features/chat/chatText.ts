import { formatPrice } from '@/lib/utils';
import type { ChatMessage, ChatStatus, Conversation } from '@/types';

/** The other person in a chat, from the logged-in person's side. */
export function otherPerson(conversation: Conversation, userId: string) {
  const iAmCustomer = conversation.customerId === userId;
  return {
    id: iAmCustomer ? conversation.workerId : conversation.customerId,
    name: iAmCustomer ? conversation.workerName : conversation.customerName,
    role: iAmCustomer ? 'Worker' : 'Customer',
  };
}

/** "You", or the name of whoever sent a message. */
export function senderName(conversation: Conversation, senderId: string | null, userId: string): string {
  if (senderId === userId) return 'You';
  if (senderId === conversation.customerId) return conversation.customerName;
  if (senderId === conversation.workerId) return conversation.workerName;
  return 'Someone';
}

/** The sentence shown in the chat for something that happened, e.g. an accepted offer. */
export function eventText(message: ChatMessage, conversation: Conversation, userId: string): string {
  const who = senderName(conversation, message.senderId, userId);
  const price = message.amount !== null ? formatPrice(message.amount) : '';
  const worker = conversation.workerId === userId ? 'You have' : `${conversation.workerName} has`;
  switch (message.body) {
    case 'picked_up':
      return `${who} picked up the job.`;
    case 'offer_declined':
      return `${who} declined the offer of ${price}.`;
    case 'offer_accepted':
      return `${who} accepted ${price}. ${worker} the job.`;
    case 'withdrew':
      return `${who} withdrew from the job.`;
    case 'turned_down':
      return `${who} decided not to go ahead.`;
    case 'job_taken':
      return 'The customer gave this job to another Worker.';
    case 'job_removed':
      return 'The customer removed this job.';
    default:
      return message.body;
  }
}

export const CHAT_STATUS_META: Record<ChatStatus, { label: string; classes: string }> = {
  open: {
    label: 'Discussing',
    classes: 'bg-accent-100 text-accent-800 ring-accent-200 dark:bg-accent-500/15 dark:text-accent-300 dark:ring-accent-500/30',
  },
  accepted: {
    label: 'Agreed',
    classes: 'bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
  },
  declined: { label: 'Not going ahead', classes: 'bg-ink-100 text-ink-600 ring-ink-200 dark:bg-ink-800 dark:text-ink-400 dark:ring-ink-700' },
  withdrawn: { label: 'Withdrawn', classes: 'bg-ink-100 text-ink-600 ring-ink-200 dark:bg-ink-800 dark:text-ink-400 dark:ring-ink-700' },
  closed: { label: 'Closed', classes: 'bg-ink-100 text-ink-600 ring-ink-200 dark:bg-ink-800 dark:text-ink-400 dark:ring-ink-700' },
};

/** Why a chat can no longer be used, from the logged-in person's side. */
export function closedText(conversation: Conversation, userId: string): string {
  const iAmWorker = conversation.workerId === userId;
  switch (conversation.status) {
    case 'declined':
      return iAmWorker ? 'The customer decided not to go ahead with you for this job.' : `You decided not to go ahead with ${conversation.workerName}.`;
    case 'withdrawn':
      return iAmWorker ? 'You withdrew from this job.' : `${conversation.workerName} withdrew from this job.`;
    case 'closed':
      return 'This job went to someone else or was removed, so this chat is closed.';
    default:
      return '';
  }
}
