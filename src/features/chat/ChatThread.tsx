import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowLeft, CheckCircle2, Flag, HandCoins, Loader2, LogOut, Send, Tag, Trash2, UserRound, X } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { MAX_PRICE } from '@/constants';
import { MAX_LISTING_PRICE } from '@/features/market/marketOptions';
import { clearedAt, isUnread, type ChatsApi } from '@/hooks/useChats';
import { cx, errorMessage, formatDay, formatPrice, parsePrice } from '@/lib/utils';
import type { ChatMessage, Conversation, MarketListing, ServiceRequest } from '@/types';
import { CHAT_STATUS_META, closedText, eventText, otherPerson } from './chatText';
import { useChatMessages } from './useChatMessages';
import { useProfileLinks } from '@/features/profiles/profileContext';
import { roleText } from '@/features/profiles/profileText';

interface Props {
  conversation: Conversation;
  userId: string;
  /** The quick job, while it is still on the board. */
  request?: ServiceRequest;
  /** The Marketplace item, while the logged-in person can still see it. */
  listing?: MarketListing;
  chats: ChatsApi;
  onBack: () => void;
  onReport: (targetName: string) => void;
  onJobChanged: (requestId: string) => void;
}

/** What the leave button says and asks, for each side of each kind of chat. */
function leaveTexts(item: boolean, iAmResponder: boolean, otherName: string) {
  if (item) {
    return iAmResponder
      ? { title: "I'm no longer interested", question: "Tell the seller you're no longer interested? The chat closes.", confirm: 'Yes, close the chat' }
      : { title: 'Do not sell to this buyer', question: `Not go ahead with ${otherName}? They will be told, and the chat closes.`, confirm: 'Yes, close the chat' };
  }
  return iAmResponder
    ? { title: 'Withdraw from this job', question: 'Withdraw from this job? The customer will be told.', confirm: 'Yes, withdraw' }
    : { title: 'Do not go ahead with this Worker', question: `Not go ahead with ${otherName}? They will be told, and the chat closes.`, confirm: 'Yes, close the chat' };
}

/** One chat: the messages, the current offer and the message box. */
export default function ChatThread({ conversation, userId, request, listing, chats, onBack, onReport, onJobChanged }: Props) {
  /** When I deleted this chat: only newer messages are shown. */
  const myClearedAt = clearedAt(conversation, userId);
  const { messages, loading, error: loadError, refresh } = useChatMessages(conversation.id, myClearedAt);
  const [actionError, setActionError] = useState('');
  /** The confirm bar under the header: leave (withdraw / not go ahead) or delete from my list. */
  const [confirming, setConfirming] = useState<'leave' | 'delete' | null>(null);
  const confirmLeave = confirming === 'leave';
  const [deleting, setDeleting] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const other = otherPerson(conversation, userId);
  const { profileOf, open: openProfile } = useProfileLinks();
  const otherProfile = profileOf(other.id);
  // A direct chat isn't about a job or item, so say who the other person is from their profile.
  const otherRole = conversation.topic === 'direct' && otherProfile ? roleText(otherProfile) : other.role;
  const iAmWorker = conversation.workerId === userId;
  const item = conversation.topic === 'item';
  /** A message sent from someone's profile: just talking, with no job or item to agree a price for. */
  const direct = conversation.topic === 'direct';
  const leaveText = leaveTexts(item, iAmWorker, other.name);
  const summary = item ? listing?.description : request?.details;
  const status = CHAT_STATUS_META[conversation.status];
  const { markRead } = chats;

  const unread = isUnread(conversation, userId);
  useEffect(() => {
    if (unread) void markRead(conversation.id);
  }, [unread, conversation.id, markRead]);

  // Keep the newest message in view.
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages.length]);

  /** Runs a chat action, then reloads the messages and, if needed, the quick job. */
  const run = async (action: () => Promise<void>, jobMayChange = false) => {
    setActionError('');
    try {
      await action();
      await refresh();
      if (jobMayChange && conversation.requestId) onJobChanged(conversation.requestId);
      return true;
    } catch (caught) {
      setActionError(errorMessage(caught));
      return false;
    }
  };

  const leave = async () => {
    if (await run(() => chats.leaveChat(conversation.id), true)) setConfirming(null);
  };

  /** Delete from my list only, then go back to the list (the chat has gone from it). */
  const deleteChat = async () => {
    setActionError('');
    setDeleting(true);
    try {
      await chats.deleteChat(conversation.id);
      onBack();
    } catch (caught) {
      setActionError(errorMessage(caught));
      setDeleting(false);
    }
  };

  const latestOfferId = [...messages].reverse().find((message) => message.kind === 'offer')?.id;

  return (
    <section className="flex min-h-0 flex-col" aria-label={`Chat with ${other.name}`}>
      <header className="flex items-center gap-3 border-b border-ink-200 px-4 py-3 dark:border-ink-800">
        <button type="button" onClick={onBack} aria-label="Back to your chats" className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800 lg:hidden">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <Avatar name={other.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink-900 dark:text-white">
            {other.name} <span className="font-medium text-ink-500 dark:text-ink-400">· {otherRole}</span>
            {otherProfile && (
              <button
                type="button"
                onClick={() => openProfile(other.id)}
                className="ml-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-accent-700 transition hover:bg-accent-50 dark:text-accent-400 dark:hover:bg-accent-500/10"
              >
                <UserRound className="h-3.5 w-3.5" /> View profile
              </button>
            )}
          </p>
          <p className="truncate text-xs text-ink-500 dark:text-ink-400">
            {conversation.jobTitle}
            {!item && request && (request.price !== null ? ` · Customer's price ${formatPrice(request.price)}` : ' · Open to offers')}
            {item && listing?.status === 'sold' && ' · Sold'}
          </p>
        </div>
        <span className={cx('hidden shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 sm:inline-flex', status.classes)}>{status.label}</span>
        <div className="flex shrink-0 items-center gap-1">
          {conversation.status === 'open' && !direct && (
            <button
              type="button"
              onClick={() => setConfirming(confirmLeave ? null : 'leave')}
              aria-expanded={confirmLeave}
              title={leaveText.title}
              className="rounded-lg p-2 text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              <span className="sr-only">{leaveText.title}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirming(confirming === 'delete' ? null : 'delete')}
            aria-expanded={confirming === 'delete'}
            title="Delete this chat"
            className="rounded-lg p-2 text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-white"
          >
            <Trash2 className="h-4 w-4" />
            <span className="sr-only">Delete this chat</span>
          </button>
          <button
            type="button"
            onClick={() => onReport(other.name)}
            title={`Report ${other.name}`}
            className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
          >
            <Flag className="h-4 w-4" />
            <span className="sr-only">Report {other.name}</span>
          </button>
        </div>
      </header>

      {confirmLeave && conversation.status === 'open' && (
        <div className="flex flex-wrap items-center gap-2 border-b border-red-200 bg-red-50 px-4 py-2.5 text-sm dark:border-red-500/30 dark:bg-red-500/10">
          <span className="flex-1 font-semibold text-red-700 dark:text-red-300">{leaveText.question}</span>
          <button type="button" onClick={() => void leave()} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700">
            {leaveText.confirm}
          </button>
          <button type="button" onClick={() => setConfirming(null)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
            Cancel
          </button>
        </div>
      )}

      {confirming === 'delete' && (
        <div className="space-y-2 border-b border-red-200 bg-red-50 px-4 py-3 text-sm dark:border-red-500/30 dark:bg-red-500/10">
          <p className="font-semibold text-red-700 dark:text-red-300">Delete this chat from your chats?</p>
          <p className="text-xs leading-relaxed text-ink-700 dark:text-ink-200">
            It only disappears for you: {other.name} keeps their copy. If either of you writes again, the chat comes back with just the new messages.
            {conversation.status === 'open' && !direct && ` Deleting doesn't tell ${other.name} anything: to stop, use “${leaveText.title}” first.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void deleteChat()}
              disabled={deleting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />} {deleting ? 'Deleting…' : 'Yes, delete it'}
            </button>
            <button type="button" onClick={() => setConfirming(null)} disabled={deleting} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {summary && <p className="line-clamp-2 border-b border-ink-100 bg-ink-50 px-4 py-2 text-xs text-ink-600 dark:border-ink-800 dark:bg-ink-800/50 dark:text-ink-300">{summary}</p>}

      <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {loading && messages.length === 0 ? (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-ink-500 dark:text-ink-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading messages…
          </p>
        ) : (
          messages.map((message, index) => (
            <div key={message.id}>
              {(index === 0 || messages[index - 1].createdAt.slice(0, 10) !== message.createdAt.slice(0, 10)) && <DaySeparator isoTime={message.createdAt} />}
              <MessageItem message={message} conversation={conversation} userId={userId} isLatestOffer={message.id === latestOfferId} />
            </div>
          ))
        )}
        {myClearedAt && !loading && messages.length === 0 && (
          <p className="py-10 text-center text-xs text-ink-500 dark:text-ink-400">You deleted the earlier messages in this chat. New messages will appear here.</p>
        )}
        {loadError && <p className="text-center text-xs font-medium text-red-600 dark:text-red-400">{loadError}</p>}
      </div>

      {actionError && (
        <p role="alert" className="flex items-start justify-between gap-2 border-t border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {actionError}
          <button type="button" onClick={() => setActionError('')} aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </p>
      )}

      {conversation.status === 'open' && !direct && <OfferPanel conversation={conversation} userId={userId} otherName={other.name} run={run} chats={chats} />}

      {conversation.status === 'accepted' && (
        <p className="flex items-start gap-2 border-t border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="mt-px h-4 w-4 shrink-0" />
          {item ? (
            <span>
              Price agreed{conversation.offerAmount !== null && ` at ${formatPrice(conversation.offerAmount)}`}. Use this chat to arrange payment and collection. Never pay
              before you&apos;ve seen the item.
            </span>
          ) : (
            <span>
              Agreed{conversation.offerAmount !== null && ` at ${formatPrice(conversation.offerAmount)}`}. {iAmWorker ? 'You have' : `${other.name} has`} the job. Use this
              chat to arrange the details.
            </span>
          )}
        </p>
      )}

      {conversation.status === 'open' || conversation.status === 'accepted' ? (
        <Composer onSend={(body) => run(() => chats.sendMessage(conversation.id, body))} />
      ) : (
        <p className="border-t border-ink-200 bg-ink-50 px-4 py-3 text-center text-xs text-ink-500 dark:border-ink-800 dark:bg-ink-800/50 dark:text-ink-400">
          {closedText(conversation, userId)}
        </p>
      )}
    </section>
  );
}

function DaySeparator({ isoTime }: { isoTime: string }) {
  return (
    <p className="my-2 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-400 dark:text-ink-500">
      {formatDay(isoTime, { weekday: 'short', day: 'numeric', month: 'short' })}
    </p>
  );
}

const timeOfDay = (isoTime: string) => new Date(isoTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function MessageItem({ message, conversation, userId, isLatestOffer }: { message: ChatMessage; conversation: Conversation; userId: string; isLatestOffer: boolean }) {
  const mine = message.senderId === userId;

  if (message.kind === 'event') {
    return <p className="mx-auto max-w-sm text-center text-xs text-ink-500 dark:text-ink-400">{eventText(message, conversation, userId)}</p>;
  }

  if (message.kind === 'offer' && message.amount !== null) {
    const state = isLatestOffer ? conversation.offerState : null;
    return (
      <div className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
        <div className="w-56 rounded-2xl border border-accent-200 bg-accent-50 px-4 py-3 dark:border-accent-500/30 dark:bg-accent-500/10">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-accent-800 dark:text-accent-300">
            <Tag className="h-3.5 w-3.5" /> {mine ? 'Your offer' : 'Offer'}
          </p>
          <p className="mt-1 font-display text-2xl font-semibold text-ink-900 dark:text-white">{formatPrice(message.amount)}</p>
          <p className="mt-1 flex items-center justify-between gap-2 text-[11px] text-ink-500 dark:text-ink-400">
            <span>
              {state === 'pending' && 'Waiting for an answer'}
              {state === 'accepted' && 'Accepted'}
              {state === 'declined' && 'Declined'}
            </span>
            <span>{timeOfDay(message.createdAt)}</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
      <div
        className={cx(
          'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm',
          mine ? 'rounded-br-md bg-accent-700 text-white dark:bg-accent-500 dark:text-ink-950' : 'rounded-bl-md bg-ink-100 text-ink-900 dark:bg-ink-800 dark:text-ink-100',
        )}
      >
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <p className={cx('mt-0.5 text-right text-[10px]', mine ? 'text-white/70 dark:text-ink-950/60' : 'text-ink-400 dark:text-ink-500')}>{timeOfDay(message.createdAt)}</p>
      </div>
    </div>
  );
}

interface OfferPanelProps {
  conversation: Conversation;
  userId: string;
  otherName: string;
  chats: ChatsApi;
  run: (action: () => Promise<void>, jobMayChange?: boolean) => Promise<boolean>;
}

/** The latest offer with Accept / Decline, and a box to offer a different price. */
function OfferPanel({ conversation, userId, otherName, chats, run }: OfferPanelProps) {
  const [amountText, setAmountText] = useState('');
  const [formError, setFormError] = useState('');
  const [confirmAccept, setConfirmAccept] = useState(false);
  const [busy, setBusy] = useState(false);

  const pending = conversation.offerState === 'pending' && conversation.offerAmount !== null;
  const theirOffer = pending && conversation.offerBy !== userId;
  const myOffer = pending && conversation.offerBy === userId;
  const iAmCustomer = conversation.customerId === userId;
  const item = conversation.topic === 'item';
  const price = conversation.offerAmount !== null ? formatPrice(conversation.offerAmount) : '';
  const acceptQuestion = item
    ? iAmCustomer
      ? `Agree to sell for ${price}?`
      : `Agree to buy for ${price}?`
    : iAmCustomer
      ? `Give ${otherName} the job at ${price}? Any other Workers who picked it up will be told it has gone.`
      : `Agree to do the job for ${price}?`;

  const act = async (action: () => Promise<void>, jobMayChange = false) => {
    setBusy(true);
    const ok = await run(action, jobMayChange);
    setBusy(false);
    return ok;
  };

  const sendOffer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = parsePrice(amountText);
    if (amount === null || Number.isNaN(amount)) return setFormError('Enter a price, like 45 or 45.50.');
    if (amount <= 0) return setFormError('Enter a price above £0.');
    const maxPrice = item ? MAX_LISTING_PRICE : MAX_PRICE;
    if (amount > maxPrice) return setFormError(`Enter a price of up to ${formatPrice(maxPrice)}.`);
    setFormError('');
    if (await act(() => chats.makeOffer(conversation.id, amount))) setAmountText('');
  };

  return (
    <div className="space-y-2.5 border-t border-ink-200 bg-ink-50/70 px-4 py-3 dark:border-ink-800 dark:bg-ink-800/40">
      {theirOffer &&
        (confirmAccept ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="flex-1 font-semibold text-ink-900 dark:text-white">{acceptQuestion}</span>
            <button type="button" disabled={busy} onClick={() => void act(() => chats.answerOffer(conversation.id, true), true)} className={cx(primaryButtonClass, 'px-3.5 py-1.5 text-xs disabled:opacity-60')}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Yes, agree
            </button>
            <button type="button" onClick={() => setConfirmAccept(false)} className={cx(secondaryButtonClass, 'px-3.5 py-1.5 text-xs')}>
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="flex-1 text-ink-700 dark:text-ink-200">
              <span className="font-semibold text-ink-900 dark:text-white">{otherName}</span> offers <span className="font-bold text-ink-900 dark:text-white">{price}</span>
            </span>
            <button type="button" disabled={busy} onClick={() => setConfirmAccept(true)} className={cx(primaryButtonClass, 'px-3.5 py-1.5 text-xs disabled:opacity-60')}>
              <CheckCircle2 className="h-3.5 w-3.5" /> {iAmCustomer && !item ? 'Accept and give the job' : `Accept ${price}`}
            </button>
            <button type="button" disabled={busy} onClick={() => void act(() => chats.answerOffer(conversation.id, false))} className={cx(secondaryButtonClass, 'px-3.5 py-1.5 text-xs disabled:opacity-60')}>
              Decline
            </button>
          </div>
        ))}

      {myOffer && (
        <p className="text-xs text-ink-600 dark:text-ink-300">
          Your offer of <span className="font-bold text-ink-900 dark:text-white">{price}</span> is waiting for {otherName}&apos;s answer.
        </p>
      )}
      {!pending && <p className="text-xs text-ink-600 dark:text-ink-300">No price agreed yet. Make an offer below, or chat first.</p>}

      <form onSubmit={sendOffer} noValidate className="flex items-center gap-2">
        <div className="relative w-32">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-500 dark:text-ink-400">£</span>
          <input
            value={amountText}
            onChange={(event) => setAmountText(event.target.value)}
            inputMode="decimal"
            aria-label="Your price in pounds"
            placeholder={theirOffer || myOffer ? 'New price' : 'Price'}
            className={cx(inputClass, 'py-1.5 pl-7')}
          />
        </div>
        <button type="submit" disabled={busy || !amountText.trim()} className={cx(secondaryButtonClass, 'px-3.5 py-1.5 text-xs disabled:opacity-50')}>
          <HandCoins className="h-3.5 w-3.5" /> {theirOffer || myOffer ? 'Offer a different price' : 'Send offer'}
        </button>
      </form>
      {formError && <p className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>}
    </div>
  );
}

function Composer({ onSend }: { onSend: (body: string) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    if (await onSend(body)) setText('');
    setSending(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends; Shift+Enter starts a new line.
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      className="flex items-end gap-2 border-t border-ink-200 px-4 py-3 dark:border-ink-800"
    >
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        rows={Math.min(4, Math.max(1, text.split('\n').length))}
        maxLength={2000}
        aria-label="Write a message"
        placeholder="Write a message…"
        className={cx(inputClass, 'resize-none')}
      />
      <button type="submit" disabled={sending || !text.trim()} aria-label="Send message" className={cx(primaryButtonClass, 'h-10 w-10 shrink-0 disabled:opacity-50')}>
        {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
      </button>
    </form>
  );
}
