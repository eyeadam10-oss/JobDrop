import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock3, Send, Star, Trash2, X } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { dangerOutlineButtonClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import type { SiteReview } from '@/types';
import { Stars } from './homeUi';

const MIN_LENGTH = 10;
const MAX_LENGTH = 600;
const RATING_WORDS = ['', 'Poor', 'Not great', 'Okay', 'Good', 'Excellent'];

interface Props {
  myReview: SiteReview | null;
  onSubmit: (rating: number, comment: string) => Promise<void>;
  onRemove: () => Promise<void>;
  onClose: () => void;
}

/** Leave a review of JobDrop, or see the status of the one you left. */
export function ReviewModal({ myReview, onSubmit, onRemove, onClose }: Props) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/60 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Your review of JobDrop">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default" tabIndex={-1} />
      <div className="relative max-h-[92vh] w-full max-w-lg animate-fade-up overflow-y-auto rounded-t-3xl bg-white shadow-2xl dark:bg-ink-900 sm:rounded-3xl">
        <div className="flex items-start justify-between border-b border-ink-200 px-6 py-5 dark:border-ink-800">
          <div>
            <p className="eyebrow text-accent-700 dark:text-accent-400">Reviews</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-ink-900 dark:text-white">{myReview ? 'Your review' : 'How was JobDrop for you?'}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-6 py-6">{myReview ? <ReviewStatus review={myReview} onRemove={onRemove} onClose={onClose} /> : <ReviewForm onSubmit={onSubmit} onCancel={onClose} />}</div>
      </div>
    </div>
  );
}

function ReviewForm({ onSubmit, onCancel }: { onSubmit: (rating: number, comment: string) => Promise<void>; onCancel: () => void }) {
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const length = comment.trim().length;
  const shown = hovered || rating;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!rating) return setError('Choose a star rating.');
    if (length < MIN_LENGTH) return setError(`Write at least ${MIN_LENGTH} characters so others know what you thought.`);
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(rating, comment.trim());
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <fieldset>
        <legend className="text-sm font-semibold text-ink-700 dark:text-ink-200">Your rating</legend>
        <div className="mt-2 flex items-center gap-3">
          <div className="flex" onPointerLeave={() => setHovered(0)}>
            {[1, 2, 3, 4, 5].map((star) => (
              <label key={star} className="cursor-pointer p-0.5" onPointerEnter={() => setHovered(star)}>
                <input type="radio" name="rating" value={star} checked={rating === star} onChange={() => setRating(star)} className="peer sr-only" />
                <Star
                  aria-hidden="true"
                  className={cx(
                    'h-8 w-8 rounded transition peer-focus-visible:ring-2 peer-focus-visible:ring-accent-500',
                    star <= shown ? 'scale-110 fill-accent-500 text-accent-500 dark:fill-accent-400 dark:text-accent-400' : 'fill-transparent text-ink-300 dark:text-ink-600',
                  )}
                />
                <span className="sr-only">
                  {star} star{star === 1 ? '' : 's'}, {RATING_WORDS[star]}
                </span>
              </label>
            ))}
          </div>
          <span className="text-sm font-medium text-ink-500 dark:text-ink-400" aria-hidden="true">
            {RATING_WORDS[shown]}
          </span>
        </div>
      </fieldset>

      <label className="block">
        <span className="text-sm font-semibold text-ink-700 dark:text-ink-200">Your review</span>
        <textarea
          value={comment}
          onChange={(event) => setComment(event.target.value.slice(0, MAX_LENGTH))}
          rows={5}
          placeholder="What did you use JobDrop for, and how did it go?"
          className={cx(inputClass, 'mt-1.5 resize-none')}
        />
        <span className={cx('mt-1 block text-right text-xs', length > 0 && length < MIN_LENGTH ? 'text-amber-600 dark:text-amber-400' : 'text-ink-400 dark:text-ink-500')}>
          {comment.length} / {MAX_LENGTH}
        </span>
      </label>

      <p className="rounded-xl bg-ink-50 px-4 py-3 text-xs leading-relaxed text-ink-600 dark:bg-ink-800 dark:text-ink-300">
        Your first name and last initial are shown with your review. Our team checks every review before it appears on the front page.
      </p>

      <FormError message={error} />

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className={cx(secondaryButtonClass, 'px-5 py-2.5 text-sm')}>
          Cancel
        </button>
        <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm disabled:opacity-60')}>
          <Send className="h-4 w-4" /> {submitting ? 'Sending…' : 'Send review'}
        </button>
      </div>
    </form>
  );
}

function ReviewStatus({ review, onRemove, onClose }: { review: SiteReview; onRemove: () => Promise<void>; onClose: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    setError('');
    try {
      await onRemove();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  return (
    <div className="space-y-5">
      {review.approved ? (
        <p className="flex items-start gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> Thank you! Your review is live on the front page.
        </p>
      ) : (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <Clock3 className="mt-0.5 h-4 w-4 shrink-0" /> Thank you! Your review is waiting for our team to check it.
        </p>
      )}

      <div className="rounded-2xl border border-ink-200 p-5 dark:border-ink-700">
        <Stars rating={review.rating} />
        <p className="mt-3 font-display text-lg leading-relaxed text-ink-800 dark:text-ink-100">“{review.comment}”</p>
        <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">Shown as {review.authorName}</p>
      </div>

      <FormError message={error} />

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {confirming ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-red-700 dark:text-red-300">Remove your review?</span>
            <button type="button" onClick={remove} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700">
              Remove
            </button>
            <button type="button" onClick={() => setConfirming(false)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
              Keep it
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className={cx(dangerOutlineButtonClass, 'px-4 py-2.5 text-sm')}>
            <Trash2 className="h-4 w-4" /> Remove my review
          </button>
        )}
        <button type="button" onClick={onClose} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
          Done
        </button>
      </div>
    </div>
  );
}
