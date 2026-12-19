import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NOT_SET_UP_CODES, rowsOf, toChatGroup, type ChatGroupRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { randomId } from '@/lib/utils';
import type { ChatGroup, ChatGroupMessage, Profile } from '@/types';
import { COMMUNITY_BUCKET, prepareImage } from '../images';

/** Fallback refresh of the group list and unread counts, in case live updates are unavailable. */
const POLL_MS = 60_000;
/** Several messages arriving together cause one refresh. */
const REFRESH_DELAY_MS = 1_500;

/** Throws the database's message if a call failed. */
function check(result: { error: { message: string } | null }) {
  if (result.error) throw new Error(result.error.message);
}

/** JobDrop rooms first, then the groups with the most recent messages. */
function byRoomThenActivity(a: ChatGroup, b: ChatGroup): number {
  if (a.kind !== b.kind) return a.kind === 'official' ? -1 : 1;
  return (b.lastMessageAt ?? b.createdAt).localeCompare(a.lastMessageAt ?? a.createdAt);
}

/**
 * Community group chats: every group, the ones the logged-in member has joined,
 * their unread counts (kept up to date live) and everything members can do.
 * Every action throws an Error with a readable message if it fails.
 */
export function useGroupChats(profile: Profile | null) {
  const userId = profile?.id ?? null;
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [joinedIds, setJoinedIds] = useState<Set<string>>(() => new Set());
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [loaded, setLoaded] = useState(false);
  /** True until supabase/011_group_chats.sql has been run. */
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');
  /** The group open on screen: its new messages are read straight away, so they never count as unread. */
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const refreshTimer = useRef<number | undefined>(undefined);

  const refresh = useCallback(async () => {
    if (!userId) return;
    const [groupResult, memberResult, unreadResult] = await Promise.all([
      supabase.from('chat_groups').select('*').limit(300),
      supabase.from('chat_group_members').select('group_id').eq('user_id', userId),
      supabase.rpc('my_chat_group_unread'),
    ]);
    if (groupResult.error) {
      if (NOT_SET_UP_CODES.has(groupResult.error.code)) setNotSetUp(true);
      else setLoadError(groupResult.error.message);
      setLoaded(true);
      return;
    }
    setNotSetUp(false);
    setGroups(((groupResult.data ?? []) as ChatGroupRow[]).map(toChatGroup).sort(byRoomThenActivity));
    setJoinedIds(new Set(((memberResult.data ?? []) as { group_id: string }[]).map((row) => row.group_id)));
    const counts: Record<string, number> = {};
    for (const row of (unreadResult.data ?? []) as { group_id: string; unread: number }[]) counts[row.group_id] = row.unread;
    setUnread(counts);
    setLoadError('');
    setLoaded(true);
  }, [userId]);

  /** Refresh soon, once, however many messages arrive meanwhile. */
  const refreshSoon = useCallback(() => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(() => void refresh(), REFRESH_DELAY_MS);
  }, [refresh]);

  useEffect(() => {
    setGroups([]);
    setJoinedIds(new Set());
    setUnread({});
    setLoaded(false);
    setLoadError('');
    if (!userId) return;

    void refresh();
    // Any new message from someone else may change the unread counts and the group list.
    const channel = supabase
      .channel(`group-chats-${randomId()}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_group_messages' }, (payload) => {
        if ((payload.new as { sender_id?: string }).sender_id !== userId) refreshSoon();
      })
      .subscribe();
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, POLL_MS);

    return () => {
      window.clearInterval(poll);
      window.clearTimeout(refreshTimer.current);
      void supabase.removeChannel(channel);
    };
  }, [userId, refresh, refreshSoon]);

  const unreadTotal = useMemo(
    () => Object.entries(unread).reduce((total, [groupId, count]) => (groupId === openGroupId || !joinedIds.has(groupId) ? total : total + count), 0),
    [unread, openGroupId, joinedIds],
  );

  const markRead = useCallback(
    async (groupId: string) => {
      setUnread((previous) => (previous[groupId] ? { ...previous, [groupId]: 0 } : previous));
      if (userId) await supabase.rpc('mark_chat_group_read', { p_group: groupId });
    },
    [userId],
  );

  const createGroup = async (name: string, description: string, official: boolean): Promise<string> => {
    const result = await supabase.rpc('create_chat_group', { p_name: name, p_description: description, p_official: official });
    check(result);
    await refresh();
    return result.data as string;
  };

  const updateGroup = async (groupId: string, name: string, description: string) => {
    check(await supabase.rpc('update_chat_group', { p_group: groupId, p_name: name, p_description: description }));
    await refresh();
  };

  const deleteGroup = async (groupId: string) => {
    const result = await supabase.rpc('delete_chat_group', { p_group: groupId });
    check(result);
    // Remove the photos this account is allowed to remove (the JobDrop team: all of them).
    const photos = (result.data ?? []) as string[];
    if (photos.length > 0) await supabase.storage.from(COMMUNITY_BUCKET).remove(photos);
    await refresh();
  };

  const join = async (groupId: string) => {
    check(await supabase.rpc('join_chat_group', { p_group: groupId }));
    await refresh();
  };

  const leave = async (groupId: string) => {
    check(await supabase.rpc('leave_chat_group', { p_group: groupId }));
    await refresh();
  };

  const removePerson = async (groupId: string, personId: string) => {
    check(await supabase.rpc('ban_from_chat_group', { p_group: groupId, p_user: personId }));
    await refresh();
  };

  const sendMessage = async (groupId: string, body: string, file: File | null) => {
    if (!userId) throw new Error('Log in to chat in groups.');
    let imagePath: string | null = null;
    if (file) {
      const image = await prepareImage(file);
      imagePath = `${userId}/group-${randomId()}.${image.extension}`;
      const upload = await supabase.storage.from(COMMUNITY_BUCKET).upload(imagePath, image.blob, { contentType: image.contentType, upsert: false });
      if (upload.error) throw new Error(`The photo could not be uploaded: ${upload.error.message}`);
    }
    const result = await supabase.from('chat_group_messages').insert({ group_id: groupId, body, image_path: imagePath });
    if (result.error) {
      if (imagePath) await supabase.storage.from(COMMUNITY_BUCKET).remove([imagePath]);
      throw new Error(result.error.message);
    }
  };

  const removeMessage = async (message: ChatGroupMessage) => {
    const deleted = rowsOf<{ id: string }>(await supabase.from('chat_group_messages').delete().eq('id', message.id).select('id'));
    if (deleted.length === 0) throw new Error('Only the sender, the person who started this group, or the JobDrop team can remove this message.');
    // Allowed for the sender's own photos and for the JobDrop team.
    if (message.imagePath) await supabase.storage.from(COMMUNITY_BUCKET).remove([message.imagePath]);
  };

  /** True for the JobDrop team, and for the person who started a member group. */
  const canManage = useCallback(
    (group: ChatGroup) => Boolean(profile && (profile.isAdmin || (group.kind === 'member' && group.createdBy === profile.id))),
    [profile],
  );

  return {
    groups,
    joinedIds,
    unread,
    unreadTotal,
    loaded,
    notSetUp,
    loadError,
    refresh,
    setOpenGroupId,
    markRead,
    canManage,
    createGroup,
    updateGroup,
    deleteGroup,
    join,
    leave,
    removePerson,
    sendMessage,
    removeMessage,
  };
}

export type GroupChatsApi = ReturnType<typeof useGroupChats>;
