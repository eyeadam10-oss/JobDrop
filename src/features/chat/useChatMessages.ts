import { useCallback, useEffect, useRef, useState } from 'react';
import { rowsOf, toChatMessage, type ChatMessageRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { randomId } from '@/lib/utils';
import type { ChatMessage } from '@/types';

/** The most recent messages shown in one chat. */
const MESSAGE_LIMIT = 500;
/** Fallback check for new messages, in case live updates (Supabase Realtime) are unavailable. */
const POLL_MS = 15_000;

/** The messages of one chat, oldest first, kept up to date live; only those after `after` (when I deleted the chat), if given. */
export function useChatMessages(conversationId: string | null, after: string | null = null) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  /** Ignores answers for a chat that is no longer open. */
  const activeId = useRef(conversationId);

  const refresh = useCallback(async () => {
    if (!conversationId) return;
    let query = supabase.from('messages').select('*').eq('conversation_id', conversationId);
    if (after) query = query.gt('created_at', after);
    const result = await query.order('created_at', { ascending: false }).limit(MESSAGE_LIMIT);
    if (activeId.current !== conversationId) return;
    try {
      setMessages(rowsOf<ChatMessageRow>(result).map(toChatMessage).reverse());
      setError('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The messages could not be loaded.');
    }
  }, [conversationId, after]);

  useEffect(() => {
    activeId.current = conversationId;
    setMessages([]);
    setError('');
    if (!conversationId) return;

    setLoading(true);
    void refresh().finally(() => {
      if (activeId.current === conversationId) setLoading(false);
    });

    const channel = supabase
      .channel(`messages-${conversationId}-${randomId()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, () => void refresh())
      .subscribe();
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, POLL_MS);

    return () => {
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [conversationId, refresh]);

  return { messages, loading, error, refresh };
}
