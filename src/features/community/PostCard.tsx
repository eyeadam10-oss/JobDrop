import { useEffect, useState, type FormEvent } from 'react';
import { Heart, Loader2, MessageCircle, Send, Trash2 } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canManage, canReport } from '@/auth/permissions';
import { Avatar } from '@/components/ui/Avatar';
import { FormError } from '@/components/ui/Field';
import { ReportButton } from '@/components/ui/Moderation';
import { cardClass, inputClass, primaryButtonClass } from '@/components/ui/styles';
import { ROLE_LABELS } from '@/constants';
import { cx, errorMessage, timeAgo } from '@/lib/utils';
import type { CommunityComment, CommunityPost, Role } from '@/types';
import type { CommunityApi } from './useCommunity';
import { ProfileName } from '@/features/profiles/ProfileName';

const MAX_COMMENT_LENGTH = 500;

interface Props {
  post: CommunityPost;
  imageUrl?: string;
  community: CommunityApi;
  onReport: () => void;
}

/** One Community post with its picture, likes and comments. */
export default function PostCard({ post, imageUrl, community, onReport }: Props) {
  const { profile } = useAuth();
  const [showComments, setShowComments] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState('');

  const run = async (action: () => Promise<void>) => {
    setError('');
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <li className={cx(cardClass, 'p-4 sm:p-5')}>
      <div className="flex items-start gap-3">
        <Avatar name={post.authorName} />
        <div className="min-w-0 flex-1">
          <AuthorLine userId={post.authorId} name={post.authorName} role={post.authorRole} time={post.createdAt} />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {canReport(profile, post.authorId) && <ReportButton onClick={onReport} />}
          {canManage(profile, post.authorId) && (
            <button
              type="button"
              onClick={() => setConfirmRemove(!confirmRemove)}
              aria-expanded={confirmRemove}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-500 transition hover:bg-red-50 hover:text-red-600 dark:text-ink-400 dark:hover:bg-red-500/10 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          )}
        </div>
      </div>

      {confirmRemove && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm dark:border-red-500/30 dark:bg-red-500/10">
          <span className="flex-1 font-semibold text-red-700 dark:text-red-300">Remove this post and its comments? This cannot be undone.</span>
          <button type="button" onClick={() => void run(() => community.removePost(post))} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700">
            Remove
          </button>
          <button
            type="button"
            onClick={() => setConfirmRemove(false)}
            className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-ink-700 ring-1 ring-ink-300 hover:bg-ink-50 dark:bg-ink-900 dark:text-ink-300 dark:ring-ink-600"
          >
            Cancel
          </button>
        </div>
      )}

      {post.body && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-800 dark:text-ink-100">{post.body}</p>}

      {post.imagePath && (
        <div className="mt-3 overflow-hidden rounded-xl bg-ink-100 dark:bg-ink-800">
          {imageUrl ? (
            <a href={imageUrl} target="_blank" rel="noreferrer" aria-label={`Open the picture shared by ${post.authorName}`}>
              <img src={imageUrl} alt={`Shared by ${post.authorName}`} loading="lazy" className="mx-auto max-h-[32rem] w-auto object-contain" />
            </a>
          ) : (
            <p className="px-4 py-10 text-center text-xs text-ink-500 dark:text-ink-400">The picture could not be loaded. Refresh the page to try again.</p>
          )}
        </div>
      )}

      <div className="mt-3 flex items-center gap-1 border-t border-ink-100 pt-2 dark:border-ink-800">
        <button
          type="button"
          onClick={() => void run(() => community.toggleLike(post))}
          aria-pressed={post.likedByMe}
          className={cx(
            'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition',
            post.likedByMe ? 'text-red-600 dark:text-red-400' : 'text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800',
          )}
        >
          <Heart className={cx('h-4 w-4', post.likedByMe && 'fill-current')} />
          {post.likeCount > 0 ? (
            <>
              {post.likeCount}
              <span className="sr-only">{post.likeCount === 1 ? ' like' : ' likes'}</span>
            </>
          ) : (
            'Like'
          )}
        </button>
        <button
          type="button"
          onClick={() => setShowComments(!showComments)}
          aria-expanded={showComments}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-ink-500 transition hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800"
        >
          <MessageCircle className="h-4 w-4" />
          {post.commentCount > 0 ? `${post.commentCount} comment${post.commentCount === 1 ? '' : 's'}` : 'Comment'}
        </button>
      </div>

      <FormError message={error} className="mt-2" />
      {showComments && <Comments post={post} community={community} />}
    </li>
  );
}

function AuthorLine({ userId, name, role, time, small = false }: { userId: string; name: string; role: Role | ''; time: string; small?: boolean }) {
  return (
    <p className={cx('flex flex-wrap items-center gap-x-2 gap-y-0.5', small ? 'text-xs' : 'text-sm')}>
      <ProfileName userId={userId} className="font-bold text-ink-900 dark:text-white">
        {name}
      </ProfileName>
      {role === 'staff' ? (
        <span className="rounded-full bg-accent-100 px-2 py-0.5 text-[10px] font-semibold text-accent-800 ring-1 ring-accent-200 dark:bg-accent-500/15 dark:text-accent-300 dark:ring-accent-500/30">
          {ROLE_LABELS.staff}
        </span>
      ) : (
        role && <span className="text-xs text-ink-500 dark:text-ink-400">{ROLE_LABELS[role]}</span>
      )}
      <span className="text-xs text-ink-400 dark:text-ink-500">· {timeAgo(time)}</span>
    </p>
  );
}

function Comments({ post, community }: { post: CommunityPost; community: CommunityApi }) {
  const { profile } = useAuth();
  const [comments, setComments] = useState<CommunityComment[] | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const { loadComments } = community;

  useEffect(() => {
    let cancelled = false;
    loadComments(post.id)
      .then((loaded) => {
        if (!cancelled) setComments(loaded);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setComments([]);
        setError(errorMessage(caught));
      });
    return () => {
      cancelled = true;
    };
  }, [loadComments, post.id]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = text.trim();
    if (!body) return;
    setSending(true);
    setError('');
    try {
      const comment = await community.addComment(post.id, body);
      setComments((previous) => [...(previous ?? []), comment]);
      setText('');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSending(false);
    }
  };

  const remove = async (comment: CommunityComment) => {
    setError('');
    try {
      await community.removeComment(comment);
      setComments((previous) => (previous ?? []).filter((existing) => existing.id !== comment.id));
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <div className="mt-3 space-y-3 rounded-xl bg-ink-50 p-3 dark:bg-ink-800/50">
      {comments === null ? (
        <p className="flex items-center gap-2 text-xs text-ink-500 dark:text-ink-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading comments…
        </p>
      ) : (
        comments.length > 0 && (
          <ul className="space-y-3">
            {comments.map((comment) => (
              <li key={comment.id} className="flex items-start gap-2.5">
                <Avatar name={comment.authorName} size="sm" />
                <div className="min-w-0 flex-1">
                  <AuthorLine userId={comment.authorId} name={comment.authorName} role={comment.authorRole} time={comment.createdAt} small />
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-ink-800 dark:text-ink-100">{comment.body}</p>
                </div>
                {canManage(profile, comment.authorId) && (
                  <button
                    type="button"
                    onClick={() => void remove(comment)}
                    aria-label="Remove this comment"
                    className="rounded-lg p-1.5 text-ink-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )
      )}

      <form onSubmit={submit} className="flex items-center gap-2">
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_COMMENT_LENGTH}
          aria-label="Write a comment"
          placeholder="Write a comment…"
          className={cx(inputClass, 'py-2')}
        />
        <button type="submit" disabled={sending || !text.trim()} aria-label="Post comment" className={cx(primaryButtonClass, 'h-9 w-9 shrink-0 disabled:opacity-50')}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
      <FormError message={error} />
    </div>
  );
}
