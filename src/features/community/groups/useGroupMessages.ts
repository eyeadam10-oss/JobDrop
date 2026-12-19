import { useCallback, useEffect, useRef, useState } from 'react';
import { rowsOf, toChatGroupMessage, type ChatGroupMessageRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { randomId } from '@/lib/utils';
import type { ChatGroupMessage } from '@/types';
import { COMMUNITY_BUCKET } from '../images';

/** The most recent messages shown in a group. */
const MESSAGE_LIMIT = 200;
/** Fallback check for new (and removed) messages, in case live updates are unavailable. */
const POLL_MS = 15_000;
/** How long a photo link works; new links are made whenever new photos appear. */
const IMAGE_LINK_SECONDS = 60 * 60;

/** The messages of one group, oldest first, kept up to date live, with links to their photos. */
export function useGroupMessages(groupId: string | null) {
  const [messages, setMessages] = useState<ChatGroupMessage[]>([]);
  const [imageLinks, setImageLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  /** Ignores answers for a group that is no longer open. */
  const activeId = useRef(groupId);
  const signed = useRef(new Set<string>());

  const refresh = useCallback(async () => {
    if (!groupId) return;
    const result = await supabase
      .from('chat_group_messages')
      .select('*')
      .eq('group_id', groupId)
      .order('created_at', { ascending: false })
      .limit(MESSAGE_LIMIT);
    if (activeId.current !== groupId) return;
    let loaded: ChatGroupMessage[];
    try {
      loaded = rowsOf<ChatGroupMessageRow>(result).map(toChatGroupMessage).reverse();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The messages could not be loaded.');
      return;
    }
    setMessages(loaded);
    setError('');

    const newPhotos = loaded.flatMap((message) => (message.imagePath && !signed.current.has(message.imagePath) ? [message.imagePath] : []));
    if (newPhotos.length > 0) {
      newPhotos.forEach((path) => signed.current.add(path));
      const { data } = await supabase.storage.from(COMMUNITY_BUCKET).createSignedUrls(newPhotos, IMAGE_LINK_SECONDS);
      const links: Record<string, string> = {};
      for (const item of data ?? []) if (item.path && item.signedUrl) links[item.path] = item.signedUrl;
      setImageLinks((previous) => ({ ...previous, ...links }));
    }
  }, [groupId]);

  useEffect(() => {
    activeId.current = groupId;
    setMessages([]);
    setError('');
    if (!groupId) return;

    setLoading(true);
    void refresh().finally(() => {
      if (activeId.current === groupId) setLoading(false);
    });

    const channel = supabase
      .channel(`group-messages-${groupId}-${randomId()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_group_messages', filter: `group_id=eq.${groupId}` }, () => void refresh())
      .subscribe();
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, POLL_MS);

    return () => {
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [groupId, refresh]);

  /** Takes a removed message off the screen straight away. */
  const forget = useCallback((messageId: string) => setMessages((previous) => previous.filter((message) => message.id !== messageId)), []);

  return { messages, imageLinks, loading, error, refresh, forget };
}
