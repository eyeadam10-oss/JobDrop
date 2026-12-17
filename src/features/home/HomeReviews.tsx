import { useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, MessageSquareQuote, PenLine } from 'lucide-react';
import { BarList } from '@/components/charts/BarList';
import { Reveal } from '@/components/ui/Reveal';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { ROLE_LABELS, SHOW_STATS_FROM } from '@/constants';
import { useInView } from '@/hooks/useInView';
import { cx, formatDay, plural, prefersReducedMotion } from '@/lib/utils';
import type { SiteReview, SiteStats } from '@/types';
import { SectionHeading, sectionClass, Stars } from './homeUi';

interface Props {
  stats: SiteStats | null;
  reviews: SiteReview[];
  myReview: SiteReview | null;
  onLeaveReview: () => void;
}

export function HomeReviews({ stats, reviews, myReview, onLeaveReview }: Props) {
  const [summaryRef, summaryInView] = useInView<HTMLDivElement>();
  const trackRef = useRef<HTMLUListElement>(null);
  const showSummary = stats !== null && stats.averageRating !== null && stats.reviews >= SHOW_STATS_FROM.reviews;

  const scrollBy = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector('li');
    const step = card ? card.getBoundingClientRect().width + 16 : track.clientWidth * 0.8;
    track.scrollBy({ left: direction * step, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  const buttonLabel = myReview ? (myReview.approved ? 'See your review' : 'Your review is waiting') : 'Leave a review';

  return (
    <section id="reviews" className={cx(sectionClass, 'scroll-mt-20 py-20 sm:py-24')}>
      <div className="grid gap-10 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-14">
        <Reveal>
          <div ref={summaryRef}>
            <SectionHeading eyebrow="Reviews" title="What members say." />
            {showSummary && stats?.averageRating != null ? (
              <div className="mt-8">
                <div className="flex items-end gap-3">
                  <p className="text-6xl font-semibold tracking-tight text-ink-900 dark:text-white">{stats.averageRating.toFixed(1)}</p>
                  <div className="pb-2">
                    <Stars rating={stats.averageRating} size="lg" />
                    <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">from {plural(stats.reviews, 'review')}</p>
                  </div>
                </div>
                <div className="mt-6">
                  <BarList
                    title="Number of reviews for each star rating"
                    play={summaryInView}
                    items={[5, 4, 3, 2, 1].map((star) => ({ key: String(star), label: `${star} star${star === 1 ? '' : 's'}`, value: stats.ratingCounts[String(star)] ?? 0 }))}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-6 leading-relaxed text-ink-600 dark:text-ink-300">
                Our first reviews are coming in. Every review is checked by our team before it appears here, and the average rating shows once there are{' '}
                {SHOW_STATS_FROM.reviews} or more.
              </p>
            )}
            <button type="button" onClick={onLeaveReview} className={cx(myReview ? secondaryButtonClass : primaryButtonClass, 'mt-8 rounded-xl px-5 py-3 text-sm')}>
              <PenLine className="h-4 w-4" /> {buttonLabel}
            </button>
          </div>
        </Reveal>

        <Reveal delay={120} className="min-w-0">
          {reviews.length === 0 ? (
            <div className="flex h-full min-h-[16rem] flex-col items-center justify-center rounded-3xl border border-dashed border-ink-300 p-8 text-center dark:border-ink-700">
              <MessageSquareQuote className="h-10 w-10 text-accent-600 dark:text-accent-400" strokeWidth={1.5} />
              <p className="mt-4 font-display text-2xl font-semibold text-ink-900 dark:text-white">No reviews yet</p>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-500 dark:text-ink-400">Used JobDrop? Be the first to tell others how it went.</p>
            </div>
          ) : (
            <div>
              <ul ref={trackRef} aria-label="Member reviews" className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2">
                {reviews.map((review) => (
                  <li key={review.id} className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-0.5rem)]">
                    <ReviewCard review={review} />
                  </li>
                ))}
              </ul>
              {reviews.length > 1 && (
                <div className="mt-4 flex justify-end gap-2">
                  <CarouselButton label="Previous reviews" onClick={() => scrollBy(-1)}>
                    <ChevronLeft className="h-5 w-5" />
                  </CarouselButton>
                  <CarouselButton label="Next reviews" onClick={() => scrollBy(1)}>
                    <ChevronRight className="h-5 w-5" />
                  </CarouselButton>
                </div>
              )}
            </div>
          )}
        </Reveal>
      </div>
    </section>
  );
}

function ReviewCard({ review }: { review: SiteReview }) {
  return (
    <figure className="flex h-full flex-col rounded-3xl border border-ink-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-accent-400/70 hover:shadow-lg dark:border-ink-800 dark:bg-ink-900 dark:hover:border-accent-500/50">
      <Stars rating={review.rating} />
      <blockquote className="mt-4 flex-1 font-display text-lg leading-relaxed text-ink-800 dark:text-ink-100">“{review.comment}”</blockquote>
      <figcaption className="mt-6 flex items-center gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-500/15 font-bold text-accent-700 dark:text-accent-400">
          {review.authorName.charAt(0).toUpperCase()}
        </span>
        <span>
          <span className="block text-sm font-bold text-ink-900 dark:text-white">{review.authorName}</span>
          <span className="block text-xs text-ink-500 dark:text-ink-400">
            {ROLE_LABELS[review.authorRole]} · {formatDay(review.createdAt, { month: 'long', year: 'numeric' })}
          </span>
        </span>
      </figcaption>
    </figure>
  );
}

function CarouselButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="flex h-10 w-10 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-700 transition hover:border-accent-400 hover:text-accent-700 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-200 dark:hover:border-accent-500 dark:hover:text-accent-400"
    >
      {children}
    </button>
  );
}
