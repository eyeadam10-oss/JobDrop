import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ImagePlus, Loader2, MessagesSquare, Newspaper, Send, UsersRound, X } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormError } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import { IMAGE_ACCEPT } from './images';
import GroupChats from './groups/GroupChats';
import type { GroupChatsApi } from './groups/useGroupChats';
import PostCard from './PostCard';
import { useCommunity, type CommunityApi } from './useCommunity';

const MAX_POST_LENGTH = 1000;

type CommunityTab = 'posts' | 'groups';

interface Props {
  groups: GroupChatsApi;
  onReport: (targetName: string) => void;
}

/** Communication → Community: posts (photos, memes and talk) and group chats. */
export default function CommunityPage({ groups, onReport }: Props) {
  const { profile } = useAuth();
  const community = useCommunity(profile?.id ?? null);
  const [tab, setTab] = useState<CommunityTab>('posts');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communication"
        eyebrowIcon={<UsersRound />}
        title="Community"
        description="Share photos, memes, tips and news with other JobDrop members, or talk live in group chats. Everything appears straight away, so keep it friendly."
      />

      <div role="tablist" aria-label="Community" className="flex gap-1 rounded-xl bg-ink-100 p-1 dark:bg-ink-800 sm:inline-flex">
        <TabButton active={tab === 'posts'} onClick={() => setTab('posts')} icon={<Newspaper className="h-4 w-4" />} label="Posts" />
        <TabButton active={tab === 'groups'} onClick={() => setTab('groups')} icon={<MessagesSquare className="h-4 w-4" />} label="Group chats" count={groups.unreadTotal} />
      </div>

      {tab === 'groups' ? (
        <GroupChats api={groups} onReport={onReport} />
      ) : (
        <div className="mx-auto max-w-2xl space-y-5">
          {community.notSetUp ? (
            <EmptyState icon={UsersRound} title="Community is not switched on yet" text="An admin needs to run supabase/004_communication.sql in Supabase to turn on the Community." />
          ) : (
            <>
              {profile && <Composer name={profile.fullName} onPost={community.createPost} />}
              {community.loadError && <FormError message={community.loadError} />}
              <Feed community={community} onReport={onReport} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function TabButton({ active, onClick, icon, label, count = 0 }: { active: boolean; onClick: () => void; icon: ReactNode; label: string; count?: number }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cx(
        'inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition sm:flex-none',
        active ? 'bg-white text-ink-900 shadow-sm dark:bg-ink-900 dark:text-white' : 'text-ink-600 hover:text-ink-900 dark:text-ink-300 dark:hover:text-white',
      )}
    >
      {icon} {label}
      {count > 0 && (
        <span className="rounded-full bg-accent-600 px-1.5 py-px text-[10px] font-bold text-white dark:bg-accent-400 dark:text-ink-950">
          {count >= 99 ? '99+' : count}
          <span className="sr-only"> new messages</span>
        </span>
      )}
    </button>
  );
}

function Feed({ community, onReport }: { community: CommunityApi; onReport: (targetName: string) => void }) {
  if (community.loading) {
    return (
      <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500 dark:text-ink-400">
        <Loader2 className="h-5 w-5 animate-spin" /> Loading posts…
      </p>
    );
  }
  if (community.posts.length === 0) {
    return <EmptyState icon={UsersRound} title="No posts yet" text="Be the first to say hello, share a photo of your work or post a meme." />;
  }
  return (
    <>
      <ul className="space-y-5">
        {community.posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            imageUrl={post.imagePath ? community.imageLinks[post.imagePath] : undefined}
            community={community}
            onReport={() => onReport(`Community post by ${post.authorName}`)}
          />
        ))}
      </ul>
      {community.hasMore && (
        <div className="text-center">
          <button type="button" onClick={() => void community.loadMore()} disabled={community.loadingMore} className={cx(secondaryButtonClass, 'px-5 py-2.5 text-sm disabled:opacity-60')}>
            {community.loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Show older posts
          </button>
        </div>
      )}
    </>
  );
}

function Composer({ name, onPost }: { name: string; onPost: (body: string, file: File | null) => Promise<void> }) {
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [posting, setPosting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // A local preview of the chosen picture, released when it changes.
  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const clearFile = () => {
    setFile(null);
    if (fileInput.current) fileInput.current.value = '';
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!body.trim() && !file) return setError('Write something or add a picture.');
    setPosting(true);
    setError('');
    try {
      await onPost(body.trim(), file);
      setBody('');
      clearFile();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPosting(false);
    }
  };

  return (
    <form onSubmit={submit} className={cx(cardClass, 'p-4 sm:p-5')}>
      <div className="flex gap-3">
        <Avatar name={name} />
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={body ? 3 : 2}
          maxLength={MAX_POST_LENGTH}
          aria-label="Write a post"
          placeholder="Share a photo of your work, a tip, or something that made you laugh…"
          className="w-full resize-none border-0 bg-transparent p-1 text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none focus:ring-0 dark:text-ink-100 dark:placeholder:text-ink-500"
        />
      </div>

      {preview && (
        <div className="relative mt-3 inline-block">
          <img src={preview} alt="The picture you chose" className="max-h-64 rounded-xl object-contain ring-1 ring-ink-200 dark:ring-ink-700" />
          <button
            type="button"
            onClick={clearFile}
            aria-label="Remove the picture"
            className="absolute right-2 top-2 rounded-full bg-ink-950/70 p-1.5 text-white transition hover:bg-ink-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <FormError message={error} className="mt-3" />

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-ink-100 pt-3 dark:border-ink-800">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-ink-600 transition focus-within:ring-2 focus-within:ring-accent-500 hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800">
          <ImagePlus className="h-4 w-4 text-accent-700 dark:text-accent-400" /> {file ? 'Change picture' : 'Add a picture'}
          <input
            ref={fileInput}
            type="file"
            accept={IMAGE_ACCEPT}
            className="sr-only"
            onChange={(event) => {
              setError('');
              setFile(event.target.files?.[0] ?? null);
            }}
          />
        </label>
        <div className="flex items-center gap-3">
          {body.length > MAX_POST_LENGTH - 100 && (
            <span className="text-xs text-ink-400 dark:text-ink-500">
              {body.length}/{MAX_POST_LENGTH}
            </span>
          )}
          <button type="submit" disabled={posting} className={cx(primaryButtonClass, 'px-4 py-2 text-sm disabled:opacity-60')}>
            {posting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {posting ? 'Posting…' : 'Post'}
          </button>
        </div>
      </div>
    </form>
  );
}
