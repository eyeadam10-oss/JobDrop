import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NOT_SET_UP_CODES, toConversation, type ConversationRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { randomId } from '@/lib/utils';
import type { Conversation, Profile } from '@/types';

/** Fallback check for new chats, in case live updates (Supabase Realtime) are unavailable. */
const POLL_MS = 30_000;

/** True when the other person has written since you last opened the chat. */
export function isUnread(conversation: Conversation, userId: string): boolean {
  if (!conversation.lastSenderId || conversation.lastSenderId === userId) return false;
  const readAt = userId === conversation.customerId ? conversation.customerReadAt : conversation.workerReadAt;
  return !readAt || new Date(readAt).getTime() < new Date(conversation.lastMessageAt).getTime();
}

/** When the logged-in person last deleted this chat from their list, or null. */
export const clearedAt = (conversation: Conversation, userId: string) =>
  userId === conversation.customerId ? conversation.customerClearedAt : conversation.workerClearedAt;

/** Deleted from my list, and nothing new has been said since: hidden from my chats. */
export function isDeleted(conversation: Conversation, userId: string): boolean {
  const cleared = clearedAt(conversation, userId);
  return cleared !== null && new Date(cleared).getTime() >= new Date(conversation.lastMessageAt).getTime();
}

/** Calls a database function and throws its error message if it fails. */
async function callFunction<Result = unknown>(name: string, args: Record<string, unknown>): Promise<Result> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(error.message);
  return data as Result;
}

/**
 * The logged-in person's chats about quick jobs and Marketplace items, newest first, kept up to date live,
 * and every action that can be taken in them (see supabase/004_communication.sql).
 * Every action throws an Error with a readable message if it fails.
 */
export function useChats(profile: Profile | null) {
  const userId = profile?.id ?? null;
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** True until supabase/004_communication.sql has been run. */
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');
  /** Ignores answers that arrive after the person has logged out or switched account. */
  const activeUser = useRef(userId);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.from('conversations').select('*').order('last_message_at', { ascending: false });
    if (activeUser.current !== userId) return;
    if (error) {
      if (NOT_SET_UP_CODES.has(error.code)) setNotSetUp(true);
      else setLoadError(error.message);
    } else {
      setNotSetUp(false);
      setLoadError('');
      setConversations((data as ConversationRow[]).map(toConversation));
    }
    setLoaded(true);
  }, [userId]);

  useEffect(() => {
    activeUser.current = userId;
    setConversations([]);
    setLoaded(false);
    setNotSetUp(false);
    setLoadError('');
    if (!userId) return;

    void refresh();

    // Live updates: any change to one of my chats (the database only sends my own) reloads the list.
    let pending: number | undefined;
    const scheduleRefresh = () => {
      window.clearTimeout(pending);
      pending = window.setTimeout(() => void refresh(), 250);
    };
    // A unique name: React may set this up twice in a row while developing, and two
    // subscriptions must not share one channel.
    const channel = supabase
      .channel(`chats-${userId}-${randomId()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, scheduleRefresh)
      .subscribe();

    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, POLL_MS);
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearTimeout(pending);
      window.clearInterval(poll);
      window.removeEventListener('focus', onFocus);
      void supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  /** The chats in my list: all of them, minus the ones I deleted (they come back when someone writes again). */
  const shownConversations = useMemo(
    () => (userId ? conversations.filter((conversation) => !isDeleted(conversation, userId)) : []),
    [conversations, userId],
  );
  const unreadCount = useMemo(
    () => (userId ? shownConversations.filter((conversation) => isUnread(conversation, userId)).length : 0),
    [shownConversations, userId],
  );

  /** A Worker picks up a quick job, at the customer's price or with their own offer. Returns the new chat's id. */
  const pickUpJob = async (requestId: string, amount: number | null, note: string): Promise<string> => {
    const id = await callFunction<string>('pick_up_job', { p_request: requestId, p_amount: amount, p_note: note });
    await refresh();
    return id;
  };

  /** A buyer messages the seller of a Marketplace item. Returns the chat's id. */
  const contactSeller = async (listingId: string, note: string): Promise<string> => {
    const id = await callFunction<string>('contact_seller', { p_listing: listingId, p_note: note });
    await refresh();
    return id;
  };

  /** A worker's or business's profile → Message. Opens (or reuses) a direct chat; returns its id. */
  const contactMember = async (memberId: string, note: string): Promise<string> => {
    const id = await callFunction<string>('contact_member', { p_member: memberId, p_note: note });
    await refresh();
    return id;
  };

  const sendMessage = async (conversationId: string, body: string) => {
    await callFunction('send_message', { p_conversation: conversationId, p_body: body });
    void refresh();
  };

  const makeOffer = async (conversationId: string, amount: number) => {
    await callFunction('make_offer', { p_conversation: conversationId, p_amount: amount });
    void refresh();
  };

  /** Accepting gives the Worker the job; the other Workers' chats close. */
  const answerOffer = async (conversationId: string, accept: boolean) => {
    await callFunction('answer_offer', { p_conversation: conversationId, p_accept: accept });
    await refresh();
  };

  /** The Worker withdraws, or the customer decides not to go ahead with this Worker. */
  const leaveChat = async (conversationId: string) => {
    await callFunction('leave_job_chat', { p_conversation: conversationId });
    await refresh();
  };

  /** Removes a chat from my list only; the other person keeps their copy (supabase/015_delete_chats.sql). */
  const deleteChat = async (conversationId: string) => {
    await callFunction('delete_chat', { p_conversation: conversationId });
    await refresh();
  };

  const markRead = useCallback(
    async (conversationId: string) => {
      if (!userId) return;
      const now = new Date().toISOString();
      setConversations((previous) =>
        previous.map((conversation) =>
          conversation.id !== conversationId
            ? conversation
            : conversation.customerId === userId
              ? { ...conversation, customerReadAt: now }
              : { ...conversation, workerReadAt: now },
        ),
      );
      await supabase.rpc('mark_chat_read', { p_conversation: conversationId });
    },
    [userId],
  );

  return {
    conversations,
    shownConversations,
    loaded,
    notSetUp,
    loadError,
    unreadCount,
    refresh,
    pickUpJob,
    contactSeller,
    contactMember,
    sendMessage,
    makeOffer,
    answerOffer,
    leaveChat,
    deleteChat,
    markRead,
  };
}

export type ChatsApi = ReturnType<typeof useChats>;
