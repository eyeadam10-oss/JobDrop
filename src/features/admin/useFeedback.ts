import { useCallback, useEffect, useState } from 'react';
import { FEEDBACK_KINDS } from '@/features/feedback/feedbackOptions';
import { NOT_SET_UP_CODES, rowsOf } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { errorMessage } from '@/lib/utils';
import type { FeedbackKind, FeedbackStatus, SiteFeedback } from '@/types';

interface FeedbackRow {
  id: string;
  user_id: string | null;
  kind: string;
  message: string;
  page: string;
  status: FeedbackStatus;
  staff_note: string;
  created_at: string;
  updated_at: string;
}

const COLUMNS = 'id,user_id,kind,message,page,status,staff_note,created_at,updated_at';

const isKind = (kind: string): kind is FeedbackKind => FEEDBACK_KINDS.some((option) => option.id === kind);

const toFeedback = (row: FeedbackRow): SiteFeedback => ({
  id: row.id,
  userId: row.user_id,
  kind: isKind(row.kind) ? row.kind : 'other',
  message: row.message,
  page: row.page,
  status: row.status,
  staffNote: row.staff_note,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export interface FeedbackApi {
  feedback: SiteFeedback[];
  loaded: boolean;
  /** supabase/018_feedback.sql has not been run yet. */
  notSetUp: boolean;
  loadError: string;
  update: (id: string, status: FeedbackStatus, note: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

/** Feedback about the website, for Admin Control. Only the JobDrop team can read it. */
export function useFeedback(): FeedbackApi {
  const [feedback, setFeedback] = useState<SiteFeedback[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    const result = await supabase.from('site_feedback').select(COLUMNS).order('created_at', { ascending: false }).limit(500);
    if (result.error && NOT_SET_UP_CODES.has(result.error.code)) {
      setNotSetUp(true);
    } else {
      try {
        setFeedback(rowsOf<FeedbackRow>(result).map(toFeedback));
        setLoadError('');
      } catch (error) {
        setLoadError(errorMessage(error));
      }
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const update = async (id: string, status: FeedbackStatus, note: string) => {
    const { error } = await supabase.rpc('feedback_update', { p_feedback: id, p_status: status, p_note: note });
    if (error) throw new Error(error.message);
    setFeedback((current) => current.map((item) => (item.id === id ? { ...item, status, staffNote: note, updatedAt: new Date().toISOString() } : item)));
  };

  const remove = async (id: string) => {
    const result = await supabase.from('site_feedback').delete().eq('id', id).select('id');
    if (rowsOf<{ id: string }>(result).length === 0) throw new Error('That feedback could not be removed. Please reload the page and try again.');
    setFeedback((current) => current.filter((item) => item.id !== id));
  };

  return { feedback, loaded, notSetUp, loadError, update, remove };
}
