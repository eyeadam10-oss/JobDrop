import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft, BadgeCheck, Flag, ImagePlus, Loader2, LogIn, LogOut, Pencil, Send, Trash2, UserX, X } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { ROLE_LABELS } from '@/constants';
import { cx, errorMessage, formatDay, plural } from '@/lib/utils';
import type { ChatGroup, ChatGroupMessage } from '@/types';
import { IMAGE_ACCEPT } from '../images';
import { GROUP_MESSAGE_MAX } from './groupRules';
import type { GroupChatsApi } from './useGroupChats';
import { useGroupMessages } from './useGroupMessages';
import { ProfileName } from '@/features/profiles/ProfileName';

interface Props {
  group: ChatGroup;
  api: GroupChatsApi;
  userId: string;
  onBack: () => void;
  onEdit: () => void;
  onDeleted: () => void;
  onReport: (targetName: string) => void;
}

/** Something that needs a second click: leaving, deleting the group, removing a message or a person. */
type Confirm = { kind: 'leave' } | { kind: 'delete' } | { kind: 'message'; message: ChatGroupMessage } | { kind: 'person'; message: ChatGroupMessage };

const timeOfDay = (isoTime: string) => new Date(isoTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** One group chat: its messages and, for members, the message box. */
export default function GroupRoom({ group, api, userId, onBack, onEdit, onDeleted, onReport }: Props) {
  const { messages, imageLinks, loading, error: loadError, refresh, forget } = useGroupMessages(group.id);
  const [actionError, setActionError] = useState('');
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const joined = api.joinedIds.has(group.id);
  const manager = api.canManage(group);
  const { markRead } = api;

  // Everything on screen has been read.
  useEffect(() => {
    if (joined) void markRead(group.id);
  }, [joined, group.id, messages.length, markRead]);

  // Keep the newest message in view.
  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages.length]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setActionError('');
    try {
      await action();
      setConfirm(null);
      return true;
    } catch (caught) {
      setActionError(errorMessage(caught));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const confirmAction = async () => {
    if (!confirm) return;
    if (confirm.kind === 'leave') await run(() => api.leave(group.id));
    else if (confirm.kind === 'delete') {
      if (await run(() => api.deleteGroup(group.id))) onDeleted();
    } else if (confirm.kind === 'message') {
      const { message } = confirm;
      await run(async () => {
        await api.removeMessage(message);
        forget(message.id);
      });
    } else {
      const { message } = confirm;
      await run(() => api.removePerson(group.id, message.senderId));
    }
  };

  const confirmText: Record<Confirm['kind'], { question: string; button: string }> = {
    leave: { question: `Leave “${group.name}”? You can join again later.`, button: 'Yes, leave' },
    delete: { question: `Delete “${group.name}” and all its messages for everyone? This can't be undone.`, button: 'Yes, delete the group' },
    message: { question: 'Remove this message for everyone?', button: 'Yes, remove it' },
    person: {
      question: confirm?.kind === 'person' ? `Remove ${confirm.message.senderName} from this group? They won't be able to join it again.` : '',
      button: 'Yes, remove them',
    },
  };

  return (
    <section className="flex min-h-0 flex-col" aria-label={`Group chat: ${group.name}`}>
      <header className="flex items-center gap-3 border-b border-ink-200 px-4 py-3 dark:border-ink-800">
        <button type="button" onClick={onBack} aria-label="Back to groups" className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800 lg:hidden">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-sm font-bold text-ink-900 dark:text-white">
            <span className="truncate">{group.name}</span>
            {group.kind === 'official' && <BadgeCheck className="h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" aria-label="JobDrop room" />}
          </p>
          <p className="truncate text-xs text-ink-500 dark:text-ink-400">
            {plural(group.memberCount, 'member')} · {group.kind === 'official' ? 'JobDrop room' : `Started by ${group.createdByName || 'a former member'}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {manager && (
            <>
              <IconButton title="Change name or description" onClick={onEdit}>
                <Pencil className="h-4 w-4" />
              </IconButton>
              <IconButton title="Delete this group" danger onClick={() => setConfirm({ kind: 'delete' })}>
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </>
          )}
          {joined && (
            <IconButton title="Leave this group" onClick={() => setConfirm({ kind: 'leave' })}>
              <LogOut className="h-4 w-4" />
            </IconButton>
          )}
        </div>
      </header>

      {group.description && (
        <p className="line-clamp-2 border-b border-ink-100 bg-ink-50 px-4 py-2 text-xs text-ink-600 dark:border-ink-800 dark:bg-ink-800/50 dark:text-ink-300">{group.description}</p>
      )}

      {confirm && (
        <div className="flex flex-wrap items-center gap-2 border-b border-red-200 bg-red-50 px-4 py-2.5 text-sm dark:border-red-500/30 dark:bg-red-500/10">
          <span className="flex-1 font-semibold text-red-700 dark:text-red-300">{confirmText[confirm.kind].question}</span>
          <button
            type="button"
            onClick={() => void confirmAction()}
            disabled={busy}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {confirmText[confirm.kind].button}
          </button>
          <button type="button" onClick={() => setConfirm(null)} disabled={busy} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
            Cancel
          </button>
        </div>
      )}

      <div ref={scroller} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {loading && messages.length === 0 ? (
          <p className="flex items-center justify-center gap-2 py-10 text-sm text-ink-500 dark:text-ink-400">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading messages…
          </p>
        ) : messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-500 dark:text-ink-400">No messages yet. {joined ? 'Say hello!' : 'Join the group to start the conversation.'}</p>
        ) : (
          messages.map((message, index) => {
            const previous = messages[index - 1];
            const newDay = !previous || previous.createdAt.slice(0, 10) !== message.createdAt.slice(0, 10);
            // Several messages in a row from the same person show their name once.
            const sameSender = !newDay && previous?.senderId === message.senderId;
            const mine = message.senderId === userId;
            return (
              <div key={message.id}>
                {newDay && (
                  <p className="my-2 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-400 dark:text-ink-500">
                    {formatDay(message.createdAt, { weekday: 'short', day: 'numeric', month: 'short' })}
                  </p>
                )}
                <GroupMessage
                  message={message}
                  mine={mine}
                  showSender={!sameSender}
                  imageUrl={message.imagePath ? imageLinks[message.imagePath] : undefined}
                  onRemove={mine || manager ? () => setConfirm({ kind: 'message', message }) : undefined}
                  onRemovePerson={manager && !mine ? () => setConfirm({ kind: 'person', message }) : undefined}
                  onReport={mine ? undefined : () => onReport(`Group chat message by ${message.senderName} in “${group.name}”`)}
                />
              </div>
            );
          })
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

      {joined ? (
        <GroupComposer
          onSend={async (body, file) => {
            setActionError('');
            try {
              await api.sendMessage(group.id, body, file);
              await refresh();
              return true;
            } catch (caught) {
              setActionError(errorMessage(caught));
              return false;
            }
          }}
        />
      ) : (
        <div className="flex flex-col items-center gap-2 border-t border-ink-200 bg-ink-50 px-4 py-3 text-center dark:border-ink-800 dark:bg-ink-800/50 sm:flex-row sm:justify-between sm:text-left">
          <p className="text-xs text-ink-600 dark:text-ink-300">Join this group to send messages and see when there are new ones.</p>
          <button type="button" onClick={() => void run(() => api.join(group.id))} disabled={busy} className={cx(primaryButtonClass, 'shrink-0 px-4 py-2 text-sm disabled:opacity-60')}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />} Join group
          </button>
        </div>
      )}
    </section>
  );
}

function IconButton({ title, danger, onClick, children }: { title: string; danger?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={cx(
        'rounded-lg p-2 transition',
        danger
          ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10'
          : 'text-ink-500 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-white',
      )}
    >
      {children}
      <span className="sr-only">{title}</span>
    </button>
  );
}

interface MessageProps {
  message: ChatGroupMessage;
  mine: boolean;
  showSender: boolean;
  imageUrl?: string;
  onRemove?: () => void;
  onRemovePerson?: () => void;
  onReport?: () => void;
}

function GroupMessage({ message, mine, showSender, imageUrl, onRemove, onRemovePerson, onReport }: MessageProps) {
  const team = message.senderRole === 'staff';
  return (
    <div className={cx('flex gap-2.5', mine ? 'justify-end' : 'justify-start')}>
      {!mine && (showSender ? <Avatar name={message.senderName} size="sm" /> : <span className="w-8 shrink-0" aria-hidden />)}
      <div className={cx('flex max-w-[80%] flex-col', mine ? 'items-end' : 'items-start')}>
        {showSender && !mine && (
          <p className="mb-0.5 flex items-center gap-1.5 text-xs">
            <ProfileName userId={message.senderId} className="font-bold text-ink-900 dark:text-white">
              {message.senderName}
            </ProfileName>
            {team ? (
              <span className="rounded-full bg-accent-100 px-1.5 py-px text-[10px] font-semibold text-accent-800 dark:bg-accent-500/15 dark:text-accent-300">JobDrop team</span>
            ) : (
              message.senderRole && <span className="text-ink-400 dark:text-ink-500">{ROLE_LABELS[message.senderRole]}</span>
            )}
          </p>
        )}
        <div
          className={cx(
            'rounded-2xl px-3.5 py-2 text-sm',
            mine ? 'rounded-br-md bg-accent-700 text-white dark:bg-accent-500 dark:text-ink-950' : 'rounded-bl-md bg-ink-100 text-ink-900 dark:bg-ink-800 dark:text-ink-100',
          )}
        >
          {message.imagePath &&
            (imageUrl ? (
              <a href={imageUrl} target="_blank" rel="noreferrer" aria-label={`Open the photo sent by ${message.senderName}`} className="mb-1.5 block">
                <img src={imageUrl} alt={`Sent by ${message.senderName}`} loading="lazy" className="max-h-64 w-auto rounded-xl object-contain" />
              </a>
            ) : (
              <p className="mb-1.5 flex h-24 w-40 items-center justify-center rounded-xl bg-black/5 text-xs dark:bg-white/5">
                <Loader2 className="h-4 w-4 animate-spin" />
              </p>
            ))}
          {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
          <p className={cx('mt-0.5 text-right text-[10px]', mine ? 'text-white/70 dark:text-ink-950/60' : 'text-ink-400 dark:text-ink-500')}>{timeOfDay(message.createdAt)}</p>
        </div>
        {(onRemove || onRemovePerson || onReport) && (
          <div className="mt-0.5 flex gap-0.5">
            {onReport && <MessageAction label="Report" icon={<Flag className="h-3 w-3" />} onClick={onReport} />}
            {onRemovePerson && <MessageAction label="Remove person" icon={<UserX className="h-3 w-3" />} onClick={onRemovePerson} />}
            {onRemove && <MessageAction label="Remove" icon={<Trash2 className="h-3 w-3" />} onClick={onRemove} />}
          </div>
        )}
      </div>
    </div>
  );
}

function MessageAction({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-ink-400 transition hover:bg-ink-100 hover:text-ink-700 dark:text-ink-500 dark:hover:bg-ink-800 dark:hover:text-ink-200"
    >
      {icon} {label}
    </button>
  );
}

function GroupComposer({ onSend }: { onSend: (body: string, file: File | null) => Promise<boolean> }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [sending, setSending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // A local preview of the chosen photo, released when it changes.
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

  const send = async () => {
    const body = text.trim();
    if ((!body && !file) || sending) return;
    setSending(true);
    if (await onSend(body, file)) {
      setText('');
      clearFile();
    }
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
      className="border-t border-ink-200 px-4 py-3 dark:border-ink-800"
    >
      {preview && (
        <div className="relative mb-2 inline-block">
          <img src={preview} alt="The photo you are about to send" className="max-h-28 rounded-xl" />
          <button
            type="button"
            onClick={clearFile}
            aria-label="Remove the photo"
            className="absolute -right-2 -top-2 rounded-full bg-ink-900 p-1 text-white shadow ring-2 ring-white dark:bg-white dark:text-ink-900 dark:ring-ink-900"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <input ref={fileInput} type="file" accept={IMAGE_ACCEPT} className="hidden" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          aria-label="Add a photo"
          title="Add a photo"
          className={cx(secondaryButtonClass, 'h-10 w-10 shrink-0 p-0')}
        >
          <ImagePlus className="h-4 w-4" />
        </button>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          rows={Math.min(4, Math.max(1, text.split('\n').length))}
          maxLength={GROUP_MESSAGE_MAX}
          aria-label="Write a message to the group"
          placeholder="Write a message…"
          className={cx(inputClass, 'resize-none')}
        />
        <button
          type="submit"
          disabled={sending || (!text.trim() && !file)}
          aria-label="Send message"
          className={cx(primaryButtonClass, 'h-10 w-10 shrink-0 disabled:opacity-50')}
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
    </form>
  );
}
