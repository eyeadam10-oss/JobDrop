import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, MessageSquarePlus, Send, X } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { FormError } from '@/components/ui/Field';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import type { FeedbackKind } from '@/types';
import { FEEDBACK_KIND_ICONS } from './feedbackIcons';
import { FEEDBACK_EMAIL, FEEDBACK_KINDS, FEEDBACK_LIMITS, submitFeedback } from './feedbackOptions';

/** The small button in the bottom corner of every page. */
export function FeedbackFloatingButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Send feedback about the website"
      className={cx(
        'fixed bottom-4 right-4 z-20 inline-flex h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold shadow-lg transition sm:bottom-6 sm:right-6 sm:px-4 print:hidden',
        'bg-ink-900 text-white shadow-ink-900/20 ring-1 ring-white/10 hover:bg-ink-800 active:scale-[0.97]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-50',
        'dark:bg-ink-100 dark:text-ink-900 dark:ring-ink-900/10 dark:hover:bg-white dark:focus-visible:ring-offset-ink-950',
      )}
    >
      <MessageSquarePlus className="h-5 w-5 text-accent-400 dark:text-accent-700" aria-hidden="true" />
      <span className="hidden sm:inline">Feedback</span>
    </button>
  );
}

interface DialogProps {
  /** The page they were on, e.g. "Quick Jobs". Sent with the feedback. */
  page: string;
  onClose: () => void;
  onOpenPrivacy: () => void;
}

/** The feedback form, in a window over the page. */
export function FeedbackDialog({ page, onClose, onOpenPrivacy }: DialogProps) {
  const { signedIn } = useAuth();
  const [kind, setKind] = useState<FeedbackKind | null>(null);
  const [message, setMessage] = useState('');
  const [trap, setTrap] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const messageBox = useRef<HTMLTextAreaElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  const chosen = FEEDBACK_KINDS.find((option) => option.id === kind) ?? null;
  const length = message.trim().length;

  useEffect(() => {
    close.current = onClose;
  });

  // Esc closes it; focus starts on the first choice and goes back to the button that opened it.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.querySelector<HTMLElement>('input[type="radio"]')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      opener?.focus();
    };
  }, []);

  // Once it is sent the form goes away, so move focus to the thank-you message's Close button.
  useEffect(() => {
    if (sent) closeButton.current?.focus();
  }, [sent]);

  const choose = (option: FeedbackKind) => {
    setKind(option);
    setError('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!kind) return setError('Choose what kind of feedback it is.');
    if (length < FEEDBACK_LIMITS.messageMin) {
      messageBox.current?.focus();
      return setError(`Please write at least ${FEEDBACK_LIMITS.messageMin} characters.`);
    }
    setSending(true);
    setError('');
    try {
      await submitFeedback(kind, message.trim(), page, trap);
      setSent(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/60 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default" tabIndex={-1} />
      <div ref={panel} className="relative max-h-[92vh] w-full max-w-lg animate-fade-up overflow-y-auto rounded-t-3xl bg-white shadow-2xl dark:bg-ink-900 sm:rounded-3xl">
        <div className="flex items-start justify-between border-b border-ink-200 px-6 py-5 dark:border-ink-800">
          <div>
            <p className="eyebrow text-accent-700 dark:text-accent-400">Feedback</p>
            <h2 id="feedback-title" className="mt-1 font-display text-2xl font-semibold text-ink-900 dark:text-white">
              {sent ? 'Thank you!' : 'Tell us what you think'}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        {sent ? (
          <div className="space-y-5 px-6 py-6">
            <p className="flex items-start gap-3 text-sm leading-relaxed text-ink-700 dark:text-ink-200" role="status">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              Your feedback has gone to the JobDrop team. We read everything people send, and it helps us make JobDrop better.
            </p>
            {kind === 'problem' && (
              <p className="rounded-xl bg-ink-50 px-4 py-3 text-xs leading-relaxed text-ink-600 dark:bg-ink-800 dark:text-ink-300">
                If you need an answer about it, email{' '}
                <a href={`mailto:${FEEDBACK_EMAIL}`} className="font-semibold text-accent-700 underline underline-offset-2 dark:text-accent-400">
                  {FEEDBACK_EMAIL}
                </a>
                .
              </p>
            )}
            <div className="flex justify-end">
              <button ref={closeButton} type="button" onClick={onClose} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-5 px-6 py-6">
            <fieldset>
              <legend className="text-sm font-semibold text-ink-800 dark:text-ink-200">What kind of feedback is it?</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {FEEDBACK_KINDS.map((option) => {
                  const Icon = FEEDBACK_KIND_ICONS[option.id];
                  const active = kind === option.id;
                  return (
                    <label
                      key={option.id}
                      className={cx(
                        'flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold ring-1 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent-500',
                        active
                          ? 'bg-accent-50 text-accent-900 ring-accent-600 dark:bg-accent-500/15 dark:text-accent-200 dark:ring-accent-400'
                          : 'bg-white text-ink-700 ring-ink-300 hover:bg-ink-50 dark:bg-ink-800 dark:text-ink-200 dark:ring-ink-600 dark:hover:bg-ink-700',
                      )}
                    >
                      <input type="radio" name="feedback-kind" value={option.id} checked={active} onChange={() => choose(option.id)} className="sr-only" />
                      <Icon className={cx('h-4 w-4 shrink-0', active ? 'text-accent-700 dark:text-accent-300' : 'text-ink-400')} aria-hidden="true" />
                      {option.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <label className="block">
              <span className="text-sm font-semibold text-ink-800 dark:text-ink-200">{chosen?.question ?? 'Your feedback'}</span>
              <textarea
                ref={messageBox}
                value={message}
                onChange={(event) => setMessage(event.target.value.slice(0, FEEDBACK_LIMITS.message))}
                rows={5}
                placeholder={chosen?.placeholder ?? 'Choose a kind of feedback above, then write it here.'}
                className={cx(inputClass, 'mt-1.5 resize-none')}
              />
              <span className="mt-1 block text-right text-xs text-ink-400 dark:text-ink-500">
                {message.length} / {FEEDBACK_LIMITS.message}
              </span>
            </label>

            {/* Hidden from people (and from screen readers); only robots fill it in. */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
              <label>
                Fax number
                <input tabIndex={-1} autoComplete="off" value={trap} onChange={(event) => setTrap(event.target.value)} name="company_fax" />
              </label>
            </div>

            <div className="space-y-1.5 rounded-xl bg-ink-50 px-4 py-3 text-xs leading-relaxed text-ink-600 dark:bg-ink-800 dark:text-ink-300">
              <p>
                Only the JobDrop team sees your feedback. It is sent with the page you are on ({page})
                {signedIn ? ' and your JobDrop account, so we know who it came from' : ''}. Please don't include passwords or card details.
              </p>
              <p>
                Need an answer? Email{' '}
                <a href={`mailto:${FEEDBACK_EMAIL}`} className="font-semibold text-accent-700 underline underline-offset-2 dark:text-accent-400">
                  {FEEDBACK_EMAIL}
                </a>
                . How we use it:{' '}
                <button type="button" onClick={onOpenPrivacy} className="font-semibold text-accent-700 underline underline-offset-2 dark:text-accent-400">
                  Privacy Policy
                </button>
                .
              </p>
            </div>

            <FormError message={error} />

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} className={cx(secondaryButtonClass, 'px-5 py-2.5 text-sm')}>
                Cancel
              </button>
              <button type="submit" disabled={sending} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm disabled:opacity-60')}>
                <Send className="h-4 w-4" aria-hidden="true" /> {sending ? 'Sending…' : 'Send feedback'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
