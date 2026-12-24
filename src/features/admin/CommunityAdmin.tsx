import { useEffect, useState } from 'react';
import { Heart, Loader2, MessageCircle, MessagesSquare } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { Avatar } from '@/components/ui/Avatar';
import { FormError } from '@/components/ui/Field';
import { RemoveConfirmPanel, RemoveToggleButton } from '@/components/ui/Moderation';
import { Pill } from '@/components/ui/Pill';
import { secondaryButtonClass } from '@/components/ui/styles';
import { ROLE_LABELS } from '@/constants';
import { useCommunity, type CommunityApi } from '@/features/community/useCommunity';
import { ProfileName } from '@/features/profiles/ProfileName';
import { cx, errorMessage, plural } from '@/lib/utils';
import type { CommunityComment, CommunityPost, Role } from '@/types';
import { EmptyHub, SearchBox } from './AdminHubs';

type Filter = 'all' | 'pictures' | 'comments';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All posts' },
  { id: 'pictures', label: 'With a picture' },
  { id: 'comments', label: 'With comments' },
];

const matchesFilter = (post: CommunityPost, filter: Filter) =>
  filter === 'all' || (filter === 'pictures' ? post.imagePath !== null : post.commentCount > 0);

/** "24 December 2026, 14:05". */
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Admin Control → Community → Posts: the Community feed, to check and remove posts and comments. */
export function CommunityHub() {
  const { profile } = useAuth();
  const community = useCommunity(profile?.id ?? null);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [commentsId, setCommentsId] = useState<string | null>(null);
  const [error, setError] = useState('');

  if (community.notSetUp) return <EmptyHub icon={MessagesSquare} text="The Community isn't set up in the database yet." />;
  if (community.loading) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading Community posts…</p>;
  if (community.loadError) return <FormError message={community.loadError} />;
  if (community.posts.length === 0) return <EmptyHub icon={MessagesSquare} text="Nobody has posted in the Community yet." />;

  const query = search.trim().toLowerCase();
  const shown = community.posts.filter(
    (post) => matchesFilter(post, filter) && (!query || post.body.toLowerCase().includes(query) || post.authorName.toLowerCase().includes(query)),
  );

  const remove = async (post: CommunityPost) => {
    setConfirmId(null);
    setError('');
    try {
      await community.removePost(post);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Which posts">
        {FILTERS.map((option) => (
          <Pill key={option.id} size="sm" tone="accent" active={filter === option.id} onClick={() => setFilter(option.id)}>
            {option.label}
          </Pill>
        ))}
      </div>
      <SearchBox value={search} onChange={setSearch} placeholder="Search posts or names" />
      {community.hasMore && (
        <p className="text-xs text-ink-500 dark:text-ink-400">Newest posts first. Filters and search look through the posts loaded so far: load older ones at the bottom.</p>
      )}
      <FormError message={error} />

      {shown.length === 0 ? (
        <EmptyHub icon={MessagesSquare} text={query ? 'No posts match that search.' : 'No posts in this view.'} />
      ) : (
        <ul className="space-y-3">
          {shown.map((post) => {
            const imageUrl = post.imagePath ? community.imageLinks[post.imagePath] : undefined;
            const confirming = confirmId === post.id;
            const showComments = commentsId === post.id;
            return (
              <li key={post.id} className="rounded-xl border border-ink-200 p-3 dark:border-ink-700 sm:p-4">
                <div className="flex items-start gap-3">
                  <Avatar name={post.authorName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Author userId={post.authorId} name={post.authorName} role={post.authorRole} time={post.createdAt} />
                    {post.body && <p className="mt-1.5 line-clamp-6 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-800 dark:text-ink-100">{post.body}</p>}
                    {post.imagePath && (
                      <div className="mt-2">
                        {imageUrl ? (
                          <a href={imageUrl} target="_blank" rel="noreferrer" className="inline-block overflow-hidden rounded-lg ring-1 ring-ink-200 dark:ring-ink-700">
                            <img src={imageUrl} alt={`Picture shared by ${post.authorName}`} loading="lazy" className="h-28 w-auto max-w-full object-cover" />
                          </a>
                        ) : (
                          <p className="text-xs text-ink-500 dark:text-ink-400">The picture could not be loaded.</p>
                        )}
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs text-ink-500 dark:text-ink-400">
                        <Heart className="h-3.5 w-3.5" aria-hidden="true" /> {plural(post.likeCount, 'like')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setCommentsId(showComments ? null : post.id)}
                        aria-expanded={showComments}
                        className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}
                      >
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        {showComments ? 'Hide comments' : plural(post.commentCount, 'comment')}
                      </button>
                      <RemoveToggleButton confirming={confirming} onClick={() => setConfirmId(confirming ? null : post.id)} label={`Remove the post by ${post.authorName}`} />
                    </div>
                  </div>
                </div>
                {confirming && (
                  <RemoveConfirmPanel question={`Remove this post by ${post.authorName}, with its picture and comments?`} onConfirm={() => void remove(post)} onCancel={() => setConfirmId(null)} />
                )}
                {showComments && <Comments post={post} community={community} />}
              </li>
            );
          })}
        </ul>
      )}

      {community.hasMore && (
        <div className="text-center">
          <button type="button" onClick={() => void community.loadMore()} disabled={community.loadingMore} className={cx(secondaryButtonClass, 'px-4 py-2 text-sm disabled:opacity-60')}>
            {community.loadingMore && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Load older posts
          </button>
        </div>
      )}
    </div>
  );
}

function Author({ userId, name, role, time }: { userId: string; name: string; role: Role | ''; time: string }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
      <ProfileName userId={userId} className="font-bold text-ink-900 dark:text-white">
        {name}
      </ProfileName>
      {role && <span className="text-xs text-ink-500 dark:text-ink-400">{ROLE_LABELS[role]}</span>}
      <span className="text-xs text-ink-400 dark:text-ink-500">· {dateTime(time)}</span>
    </p>
  );
}

/** A post's comments, oldest first, each with a Remove button. */
function Comments({ post, community }: { post: CommunityPost; community: CommunityApi }) {
  const [comments, setComments] = useState<CommunityComment[] | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState('');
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

  const remove = async (comment: CommunityComment) => {
    setConfirmId(null);
    setError('');
    try {
      await community.removeComment(comment);
      setComments((previous) => (previous ?? []).filter((existing) => existing.id !== comment.id));
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <div className="mt-3 space-y-2 rounded-xl bg-ink-50 p-3 dark:bg-ink-800/50">
      <FormError message={error} />
      {comments === null ? (
        <p className="text-xs text-ink-500 dark:text-ink-400">Loading comments…</p>
      ) : comments.length === 0 ? (
        <p className="text-xs text-ink-500 dark:text-ink-400">No comments on this post.</p>
      ) : (
        <ul className="space-y-2">
          {comments.map((comment) => {
            const confirming = confirmId === comment.id;
            return (
              <li key={comment.id} className="rounded-lg bg-white p-3 dark:bg-ink-900">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Author userId={comment.authorId} name={comment.authorName} role={comment.authorRole} time={comment.createdAt} />
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-700 dark:text-ink-200">{comment.body}</p>
                  </div>
                  <div className="shrink-0">
                    <RemoveToggleButton confirming={confirming} onClick={() => setConfirmId(confirming ? null : comment.id)} label={`Remove the comment by ${comment.authorName}`} />
                  </div>
                </div>
                {confirming && (
                  <RemoveConfirmPanel question={`Remove this comment by ${comment.authorName}?`} onConfirm={() => void remove(comment)} onCancel={() => setConfirmId(null)} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
