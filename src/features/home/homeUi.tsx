import type { ReactNode } from 'react';
import { Star } from 'lucide-react';
import { cx } from '@/lib/utils';
import type { Trade } from '@/types';

/** What the front page's buttons do. HomePage decides, based on who is logged in. */
export interface HomeActions {
  /** Open the Job Adverts board. */
  findWork: () => void;
  /** Open the Quick Jobs board. */
  openBoard: () => void;
  /** Post a quick job, or sign up as a customer first. */
  getHelp: () => void;
  /** Advertise a job, or sign up as an employer first. */
  hire: () => void;
  /** Sign up as a worker, or open the boards if already logged in. */
  joinAsWorker: () => void;
  /** Open the Marketplace (Market). */
  openMarket: () => void;
  /** List an item on the Marketplace, or sign up first. */
  sell: () => void;
  /** Open the JobDrop Shop. */
  openShop: () => void;
  /** Open the first main page this visitor may open (Job Adverts, unless the team has hidden it). */
  openDashboard: () => void;
  /** Open the full guide page (/guide). */
  openGuide: () => void;
  /** Open JobDrop Build (websites and tools for businesses). */
  openBuild: () => void;
  /** Open Chat, or log in first. */
  openChat: () => void;
  /** Open the Community, or sign up first. */
  openCommunity: () => void;
  openTrade: (trade: Trade) => void;
  /** Open Find a worker. */
  findWorker: () => void;
  searchJobs: (query: string) => void;
  /** Open the Market with these search words. */
  searchMarket: (query: string) => void;
  leaveReview: () => void;
}

/** A pulsing dot with a label, e.g. "LIVE". */
export function LivePill({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-2 rounded-full border border-accent-500/30 bg-accent-500/10 px-3 py-1 text-accent-800 dark:text-accent-300',
        className,
      )}
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-500 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-500" />
      </span>
      <span className="eyebrow">{children}</span>
    </span>
  );
}

export function SectionHeading({ eyebrow, title, text, center = false }: { eyebrow: string; title: ReactNode; text?: string; center?: boolean }) {
  return (
    <div className={cx('max-w-2xl', center && 'mx-auto text-center')}>
      <p className="eyebrow text-accent-700 dark:text-accent-400">{eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-ink-900 dark:text-white sm:text-4xl lg:text-5xl">{title}</h2>
      {text && <p className="mt-4 text-base leading-relaxed text-ink-600 dark:text-ink-300 sm:text-lg">{text}</p>}
    </div>
  );
}

/** Five stars, filled up to `rating`. */
export function Stars({ rating, size = 'sm' }: { rating: number; size?: 'sm' | 'lg' }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          aria-hidden="true"
          className={cx(
            size === 'lg' ? 'h-5 w-5' : 'h-4 w-4',
            star <= Math.round(rating) ? 'fill-accent-500 text-accent-500 dark:fill-accent-400 dark:text-accent-400' : 'fill-transparent text-ink-300 dark:text-ink-600',
          )}
        />
      ))}
    </span>
  );
}

export const sectionClass = 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8';
