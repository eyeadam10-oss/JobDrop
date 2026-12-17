import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEYS } from '@/constants';
import { rowOf, rowsOf, toSiteReview, toSiteStats, type SiteReviewRow, type SiteStatsRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { SiteReview, SiteStats } from '@/types';

const REFRESH_MS = 60_000;
const SHOWN_REVIEWS = 12;

// Supabase error codes meaning supabase/002_front_page.sql has not been run yet.
const NOT_SET_UP = new Set(['PGRST202', 'PGRST205', '42P01', '42883']);

/** Counts this visit once per browser session. Nothing personal is stored: only a total per day. */
export function recordVisitOnce(): void {
  try {
    if (window.sessionStorage.getItem(STORAGE_KEYS.visitRecorded)) return;
    window.sessionStorage.setItem(STORAGE_KEYS.visitRecorded, '1');
  } catch {
    return; // No session storage: skip rather than count the same person on every page load.
  }
  // The request only runs once it is awaited or .then()'d. Failures are ignored: a missed visit is harmless.
  supabase.rpc('record_visit').then(
    () => undefined,
    () => undefined,
  );
}

/**
 * Front-page content: public totals (refreshed every minute while the page is visible),
 * approved reviews, and the logged-in member's own review.
 * If the front-page database setup is missing, everything stays empty and the page shows its invitations instead.
 */
export function useSiteContent(userId: string | null) {
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [reviews, setReviews] = useState<SiteReview[]>([]);
  const [myReview, setMyReview] = useState<SiteReview | null>(null);
  const [loaded, setLoaded] = useState(false);

  const loadStats = useCallback(async () => {
    const { data, error } = await supabase.rpc('public_stats');
    if (error || !data) return;
    setStats(toSiteStats(data as SiteStatsRow));
  }, []);

  const loadReviews = useCallback(async () => {
    const result = await supabase.from('site_reviews').select('*').eq('approved', true).order('created_at', { ascending: false }).limit(SHOWN_REVIEWS);
    if (result.error) return;
    setReviews(rowsOf<SiteReviewRow>(result).map(toSiteReview));
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadStats(), loadReviews()]).finally(() => {
      if (!cancelled) setLoaded(true);
    });

    const refresh = () => {
      if (document.visibilityState === 'visible') void loadStats();
    };
    const timer = window.setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [loadStats, loadReviews]);

  useEffect(() => {
    if (!userId) {
      setMyReview(null);
      return;
    }
    let cancelled = false;
    supabase
      .from('site_reviews')
      .select('*')
      .eq('author_id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!cancelled && !error) setMyReview(data ? toSiteReview(data as SiteReviewRow) : null);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const submitReview = async (rating: number, comment: string) => {
    const result = await supabase.from('site_reviews').insert({ rating, comment }).select().single();
    if (result.error) {
      if (result.error.code === '23505') throw new Error('You have already left a review. Thank you!');
      if (NOT_SET_UP.has(result.error.code)) throw new Error('Reviews are not switched on yet. Please try again later.');
    }
    setMyReview(toSiteReview(rowOf<SiteReviewRow>(result)));
  };

  const removeMyReview = async () => {
    if (!myReview) return;
    const deleted = rowsOf<{ id: string }>(await supabase.from('site_reviews').delete().eq('id', myReview.id).select('id'));
    if (deleted.length === 0) throw new Error('Your review could not be removed. Please try again.');
    setMyReview(null);
    setReviews((current) => current.filter((review) => review.id !== myReview.id));
    void loadStats();
  };

  return { stats, reviews, myReview, loaded, submitReview, removeMyReview };
}
