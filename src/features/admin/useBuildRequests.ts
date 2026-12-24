import { useCallback, useEffect, useState } from 'react';
import { BUILD_NEED_LABELS } from '@/features/build/buildOptions';
import { NOT_SET_UP_CODES, rowsOf } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { errorMessage } from '@/lib/utils';
import type { BuildNeed, BuildRequest, BuildStatus } from '@/types';

interface BuildRequestRow {
  id: string;
  user_id: string | null;
  name: string;
  business: string;
  email: string;
  phone: string;
  website: string;
  needs: string[] | null;
  message: string;
  product_id: string | null;
  status: BuildStatus;
  staff_note: string;
  created_at: string;
  updated_at: string;
}

const COLUMNS = 'id,user_id,name,business,email,phone,website,needs,message,product_id,status,staff_note,created_at,updated_at';

const toBuildRequest = (row: BuildRequestRow): BuildRequest => ({
  id: row.id,
  userId: row.user_id,
  name: row.name,
  business: row.business,
  email: row.email,
  phone: row.phone,
  website: row.website,
  needs: (row.needs ?? []).filter((need): need is BuildNeed => Object.prototype.hasOwnProperty.call(BUILD_NEED_LABELS, need)),
  message: row.message,
  productId: row.product_id,
  status: row.status,
  staffNote: row.staff_note,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export interface BuildRequestsApi {
  requests: BuildRequest[];
  loaded: boolean;
  /** supabase/016_jobdrop_build.sql has not been run yet. */
  notSetUp: boolean;
  loadError: string;
  update: (id: string, status: BuildStatus, note: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

/** The JobDrop Build requests, for Admin Control. Only the JobDrop team can read them. */
export function useBuildRequests(): BuildRequestsApi {
  const [requests, setRequests] = useState<BuildRequest[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    const result = await supabase.from('build_requests').select(COLUMNS).order('created_at', { ascending: false }).limit(500);
    if (result.error && NOT_SET_UP_CODES.has(result.error.code)) {
      setNotSetUp(true);
    } else {
      try {
        setRequests(rowsOf<BuildRequestRow>(result).map(toBuildRequest));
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

  const update = async (id: string, status: BuildStatus, note: string) => {
    const { error } = await supabase.rpc('build_request_update', { p_request: id, p_status: status, p_note: note });
    if (error) throw new Error(error.message);
    setRequests((current) =>
      current.map((request) => (request.id === id ? { ...request, status, staffNote: note, updatedAt: new Date().toISOString() } : request)),
    );
  };

  const remove = async (id: string) => {
    const result = await supabase.from('build_requests').delete().eq('id', id).select('id');
    if (rowsOf<{ id: string }>(result).length === 0) throw new Error('That request could not be removed. Please reload the page and try again.');
    setRequests((current) => current.filter((request) => request.id !== id));
  };

  return { requests, loaded, notSetUp, loadError, update, remove };
}
