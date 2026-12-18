import { useCallback, useEffect, useState } from 'react';
import {
  NOT_SET_UP_CODES,
  rowOf,
  rowsOf,
  toCommunityComment,
  toCommunityPost,
  type CommunityCommentRow,
  type CommunityPostRow,
} from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { randomId } from '@/lib/utils';
import type { CommunityComment, CommunityPost } from '@/types';
import { COMMUNITY_BUCKET, prepareImage } from './images';

const PAGE_SIZE = 20;
/** How long a picture link works; the page asks for new links whenever it loads posts. */
const IMAGE_LINK_SECONDS = 60 * 60;
const POST_COLUMNS = '*, community_likes(count), community_comments(count)';

/** Private picture links for the given storage paths, keyed by path. */
async function signImages(paths: string[]): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const { data } = await supabase.storage.from(COMMUNITY_BUCKET).createSignedUrls(paths, IMAGE_LINK_SECONDS);
  const links: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) links[item.path] = item.signedUrl;
  }
  return links;
}

/** Deletes rows and checks something was deleted (row level security silently skips rows you may not delete). */
async function deleteChecked(table: string, id: string, refusedMessage: string) {
  const deleted = rowsOf<{ id: string }>(await supabase.from(table).delete().eq('id', id).select('id'));
  if (deleted.length === 0) throw new Error(refusedMessage);
}

/**
 * The Community feed (newest first, a page at a time) and everything members can do in it.
 * Every action throws an Error with a readable message if it fails.
 */
export function useCommunity(userId: string | null) {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [imageLinks, setImageLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  /** True until supabase/004_communication.sql has been run. */
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');

  /** Loads one page of posts, older than `before` when given. */
  const fetchPage = useCallback(
    async (before?: string): Promise<CommunityPost[] | null> => {
      let query = supabase.from('community_posts').select(POST_COLUMNS).order('created_at', { ascending: false }).limit(PAGE_SIZE);
      if (before) query = query.lt('created_at', before);
      const result = await query;
      if (result.error) {
        if (NOT_SET_UP_CODES.has(result.error.code)) setNotSetUp(true);
        else setLoadError(result.error.message);
        return null;
      }
      const rows = (result.data ?? []) as CommunityPostRow[];
      const ids = rows.map((row) => row.id);

      const [likeResult, links] = await Promise.all([
        userId && ids.length > 0 ? supabase.from('community_likes').select('post_id').eq('user_id', userId).in('post_id', ids) : Promise.resolve({ data: [] }),
        signImages(rows.flatMap((row) => (row.image_path ? [row.image_path] : []))),
      ]);
      const liked = new Set(((likeResult.data ?? []) as { post_id: string }[]).map((like) => like.post_id));

      setImageLinks((previous) => ({ ...previous, ...links }));
      setHasMore(rows.length === PAGE_SIZE);
      setLoadError('');
      return rows.map((row) => toCommunityPost(row, liked.has(row.id)));
    },
    [userId],
  );

  const reload = useCallback(async () => {
    setLoading(true);
    const page = await fetchPage();
    if (page) setPosts(page);
    setLoading(false);
  }, [fetchPage]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const loadMore = async () => {
    const oldest = posts[posts.length - 1];
    if (!oldest) return;
    setLoadingMore(true);
    const page = await fetchPage(oldest.createdAt);
    if (page) setPosts((previous) => [...previous, ...page.filter((post) => !previous.some((existing) => existing.id === post.id))]);
    setLoadingMore(false);
  };

  const createPost = async (body: string, file: File | null) => {
    if (!userId) throw new Error('Log in to post in the Community.');
    let imagePath: string | null = null;
    if (file) {
      const image = await prepareImage(file);
      imagePath = `${userId}/${randomId()}.${image.extension}`;
      const upload = await supabase.storage.from(COMMUNITY_BUCKET).upload(imagePath, image.blob, { contentType: image.contentType, upsert: false });
      if (upload.error) throw new Error(`The picture could not be uploaded: ${upload.error.message}`);
    }

    const result = await supabase.from('community_posts').insert({ body, image_path: imagePath }).select(POST_COLUMNS).single();
    if (result.error && imagePath) await supabase.storage.from(COMMUNITY_BUCKET).remove([imagePath]);
    const post = toCommunityPost(rowOf<CommunityPostRow>(result), false);

    if (imagePath) {
      const links = await signImages([imagePath]);
      setImageLinks((previous) => ({ ...previous, ...links }));
    }
    setPosts((previous) => [post, ...previous]);
  };

  const removePost = async (post: CommunityPost) => {
    await deleteChecked('community_posts', post.id, 'Only the person who posted this, or an admin, can remove it.');
    if (post.imagePath) await supabase.storage.from(COMMUNITY_BUCKET).remove([post.imagePath]);
    setPosts((previous) => previous.filter((existing) => existing.id !== post.id));
  };

  const setPost = useCallback(
    (id: string, change: (post: CommunityPost) => CommunityPost) => setPosts((previous) => previous.map((post) => (post.id === id ? change(post) : post))),
    [],
  );

  const toggleLike = async (post: CommunityPost) => {
    if (!userId) return;
    const like = !post.likedByMe;
    setPost(post.id, (current) => ({ ...current, likedByMe: like, likeCount: Math.max(0, current.likeCount + (like ? 1 : -1)) }));
    const { error } = like
      ? await supabase.from('community_likes').insert({ post_id: post.id })
      : await supabase.from('community_likes').delete().eq('post_id', post.id).eq('user_id', userId);
    if (error) {
      setPost(post.id, (current) => ({ ...current, likedByMe: !like, likeCount: Math.max(0, current.likeCount + (like ? -1 : 1)) }));
      throw new Error(error.message);
    }
  };

  const loadComments = useCallback(
    async (postId: string): Promise<CommunityComment[]> => {
      const result = await supabase.from('community_comments').select('*').eq('post_id', postId).order('created_at', { ascending: true });
      const comments = rowsOf<CommunityCommentRow>(result).map(toCommunityComment);
      setPost(postId, (post) => ({ ...post, commentCount: comments.length }));
      return comments;
    },
    [setPost],
  );

  const addComment = async (postId: string, body: string): Promise<CommunityComment> => {
    const row = rowOf<CommunityCommentRow>(await supabase.from('community_comments').insert({ post_id: postId, body }).select().single());
    setPost(postId, (post) => ({ ...post, commentCount: post.commentCount + 1 }));
    return toCommunityComment(row);
  };

  const removeComment = async (comment: CommunityComment) => {
    await deleteChecked('community_comments', comment.id, 'Only the person who wrote this comment, or an admin, can remove it.');
    setPost(comment.postId, (post) => ({ ...post, commentCount: Math.max(0, post.commentCount - 1) }));
  };

  return {
    posts,
    imageLinks,
    loading,
    loadingMore,
    hasMore,
    notSetUp,
    loadError,
    reload,
    loadMore,
    createPost,
    removePost,
    toggleLike,
    loadComments,
    addComment,
    removeComment,
  };
}

export type CommunityApi = ReturnType<typeof useCommunity>;
