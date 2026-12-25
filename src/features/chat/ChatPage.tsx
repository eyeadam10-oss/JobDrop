import { useState } from 'react';
import { Loader2, MessageCircle, MessagesSquare } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canTakeWork } from '@/auth/permissions';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, primaryButtonClass } from '@/components/ui/styles';
import { HideFeedbackButton } from '@/features/feedback/feedbackContext';
import { isUnread, type ChatsApi } from '@/hooks/useChats';
import { cx, timeAgo } from '@/lib/utils';
import type { Conversation, MarketListing, ServiceRequest } from '@/types';
import ChatThread from './ChatThread';
import { CHAT_STATUS_META, otherPerson } from './chatText';

interface Props {
  chats: ChatsApi;
  requests: ServiceRequest[];
  /** Marketplace items the logged-in person can see, for item chats. */
  listings: MarketListing[];
  /** Chat to open straight away, e.g. after picking up a job. */
  initialConversationId: string | null;
  /** Missing while Quick Jobs is hidden from everyone (Admin Control → Site sections). */
  onOpenBoard?: () => void;
  onOpenMarket: () => void;
  onReport: (targetName: string) => void;
  /** A quick job's status may have changed (offer accepted, Worker withdrew…). */
  onJobChanged: (requestId: string) => void;
}

/** Communication → Chat: every conversation about quick jobs and Marketplace items (with offers), and messages sent from profiles. */
export default function ChatPage({ chats, requests, listings, initialConversationId, onOpenBoard, onOpenMarket, onReport, onJobChanged }: Props) {
  const { profile } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(initialConversationId);
  const userId = profile?.id ?? '';
  // A chat I deleted can still be opened, e.g. from a quick job I picked up; it then shows only newer messages.
  const selected = chats.conversations.find((conversation) => conversation.id === selectedId) ?? null;
  const listed = selected && !chats.shownConversations.includes(selected) ? [selected, ...chats.shownConversations] : chats.shownConversations;

  const header = (
    <PageHeader
      eyebrow="Communication"
      eyebrowIcon={<MessagesSquare />}
      title="Chat"
      description={
        onOpenBoard
          ? 'Messages and offers about quick jobs and Marketplace items. Phone numbers are never shared here.'
          : 'Messages and offers about Marketplace items, and messages sent from profiles. Phone numbers are never shared here.'
      }
    />
  );

  if (chats.notSetUp) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState icon={MessageCircle} title="Chat is not switched on yet" text="An admin needs to run supabase/004_communication.sql in Supabase to turn on Chat." />
      </div>
    );
  }

  if (!chats.loaded) {
    return (
      <div className="space-y-6">
        {header}
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading your chats…
        </p>
      </div>
    );
  }

  if (listed.length === 0) {
    return (
      <div className="space-y-6">
        {header}
        {chats.loadError && <p className="text-sm font-medium text-red-600 dark:text-red-400">{chats.loadError}</p>}
        <EmptyState
          icon={MessageCircle}
          title="No chats yet"
          text={
            !onOpenBoard
              ? 'Message a seller on the Marketplace, or a member from their profile, and your chat starts here. When someone messages you, it appears here too.'
              : canTakeWork(profile)
                ? 'Pick up a quick job on the Quick Jobs dashboard, or message a seller on the Marketplace, and your chat starts here.'
                : 'When a Worker picks up one of your quick jobs, or a buyer messages you about an item, their message appears here.'
          }
          action={
            <button type="button" onClick={onOpenBoard ?? onOpenMarket} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
              {onOpenBoard ? 'Open Quick Jobs' : 'Open the Market'}
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      {/* The message box sits at the bottom right, where the Feedback button would cover Send. */}
      <HideFeedbackButton />
      <div className={cx(cardClass, 'grid h-[calc(100dvh-15rem)] min-h-[30rem] overflow-hidden lg:grid-cols-[19rem_1fr]')}>
        <ul
          aria-label="Your chats"
          className={cx('min-h-0 overflow-y-auto border-ink-200 dark:border-ink-800 lg:block lg:border-r', selected ? 'hidden' : 'block')}
        >
          {listed.map((conversation) => (
            <ChatListItem
              key={conversation.id}
              conversation={conversation}
              userId={userId}
              active={conversation.id === selectedId}
              onSelect={() => setSelectedId(conversation.id)}
            />
          ))}
        </ul>

        {selected ? (
          <ChatThread
            key={selected.id}
            conversation={selected}
            userId={userId}
            request={requests.find((request) => request.id === selected.requestId)}
            listing={listings.find((listing) => listing.id === selected.listingId)}
            chats={chats}
            onBack={() => setSelectedId(null)}
            onReport={onReport}
            onJobChanged={onJobChanged}
          />
        ) : (
          <div className="hidden flex-col items-center justify-center gap-2 p-8 text-center lg:flex">
            <MessageCircle className="h-10 w-10 text-ink-300 dark:text-ink-600" />
            <p className="text-sm font-semibold text-ink-700 dark:text-ink-200">Choose a chat</p>
            <p className="max-w-xs text-xs text-ink-500 dark:text-ink-400">Pick a conversation on the left to read it, reply or make an offer.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function ChatListItem({ conversation, userId, active, onSelect }: { conversation: Conversation; userId: string; active: boolean; onSelect: () => void }) {
  const other = otherPerson(conversation, userId);
  const unread = isUnread(conversation, userId);
  const status = CHAT_STATUS_META[conversation.status];

  return (
    <li className="border-b border-ink-100 dark:border-ink-800">
      <button
        type="button"
        onClick={onSelect}
        aria-current={active ? 'true' : undefined}
        className={cx(
          'flex w-full gap-3 px-4 py-3.5 text-left transition',
          active ? 'bg-accent-50 dark:bg-accent-500/10' : 'hover:bg-ink-50 dark:hover:bg-ink-800/60',
        )}
      >
        <Avatar name={other.name} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-bold text-ink-900 dark:text-white">{other.name}</span>
            <span className="shrink-0 text-[11px] text-ink-400 dark:text-ink-500">{timeAgo(conversation.lastMessageAt)}</span>
          </span>
          <span className="block truncate text-xs text-ink-500 dark:text-ink-400">{conversation.jobTitle}</span>
          <span className="mt-1 flex items-center gap-2">
            <span className={cx('min-w-0 flex-1 truncate text-xs', unread ? 'font-semibold text-ink-900 dark:text-white' : 'text-ink-500 dark:text-ink-400')}>
              {conversation.lastSenderId === userId && 'You: '}
              {conversation.lastPreview}
            </span>
            {conversation.status !== 'open' && (
              <span className={cx('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1', status.classes)}>{status.label}</span>
            )}
            {unread && (
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-accent-600 dark:bg-accent-400">
                <span className="sr-only">Unread</span>
              </span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}
