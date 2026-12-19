import { formatPrice } from '@/lib/utils';
import type { ChatMessage, ChatStatus, Conversation } from '@/types';

/**
 * The two sides of a chat: the customer and Worker of a quick job, the seller and buyer of a Marketplace item,
 * or, for a message sent from someone's profile, the member who wrote and the worker or business they wrote to.
 */
export function chatRoles(conversation: Conversation) {
  if (conversation.topic === 'item') return { poster: 'Seller', responder: 'Buyer' };
  if (conversation.topic === 'direct') return { poster: 'Member', responder: 'Member' };
  return { poster: 'Customer', responder: 'Worker' };
}

/** The other person in a chat, from the logged-in person's side. */
export function otherPerson(conversation: Conversation, userId: string) {
  const iAmPoster = conversation.customerId === userId;
  const roles = chatRoles(conversation);
  return {
    id: iAmPoster ? conversation.workerId : conversation.customerId,
    name: iAmPoster ? conversation.workerName : conversation.customerName,
    role: iAmPoster ? roles.responder : roles.poster,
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
  const item = conversation.topic === 'item';
  const worker = conversation.workerId === userId ? 'You have' : `${conversation.workerName} has`;
  switch (message.body) {
    case 'picked_up':
      return `${who} picked up the job.`;
    case 'enquired':
      return `${who} asked about this item.`;
    case 'offer_declined':
      return `${who} declined the offer of ${price}.`;
    case 'offer_accepted':
      return item ? `${who} accepted ${price}. The price is agreed.` : `${who} accepted ${price}. ${worker} the job.`;
    case 'withdrew':
      return item ? `${who} is no longer interested.` : `${who} withdrew from the job.`;
    case 'turned_down':
      return `${who} decided not to go ahead.`;
    case 'job_taken':
      return 'The customer gave this job to another Worker.';
    case 'job_removed':
      return 'The customer removed this job.';
    case 'item_sold':
      return 'The seller marked this item as sold.';
    case 'listing_removed':
      return 'The seller removed this item.';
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
  const iAmResponder = conversation.workerId === userId;
  if (conversation.topic === 'direct') return 'This chat is closed. Send a message from their profile to start it again.';
  if (conversation.topic === 'item') {
    switch (conversation.status) {
      case 'declined':
        return iAmResponder ? 'The seller decided not to go ahead with you.' : `You decided not to go ahead with ${conversation.workerName}.`;
      case 'withdrawn':
        return iAmResponder ? "You told the seller you're no longer interested." : `${conversation.workerName} is no longer interested.`;
      case 'closed':
        return 'This item was sold or removed, so this chat is closed.';
      default:
        return '';
    }
  }
  switch (conversation.status) {
    case 'declined':
      return iAmResponder ? 'The customer decided not to go ahead with you for this job.' : `You decided not to go ahead with ${conversation.workerName}.`;
    case 'withdrawn':
      return iAmResponder ? 'You withdrew from this job.' : `${conversation.workerName} withdrew from this job.`;
    case 'closed':
      return 'This job went to someone else or was removed, so this chat is closed.';
    default:
      return '';
  }
}
