import { useCallback, useEffect, useMemo, useState } from 'react';
import { removeWorkerPhotos, uploadWorkerPhoto } from '@/features/workers/workerPhotos';
import { NOT_SET_UP_CODES, toWorkerProfile, type WorkerProfileRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { ListingPhoto, Profile, WorkerProfile, WorkerProfileInput } from '@/types';

/** Enough for every profile while JobDrop is small; the page filters them in the browser. */
const LOAD_LIMIT = 500;

/** True when anyone can see this profile: the Worker shows it and the JobDrop team hasn't hidden it. */
export const isShown = (profile: WorkerProfile) => profile.visible && !profile.hiddenByAdmin;

/**
 * Worker profiles. Everyone gets the shown ones (visitors too); a Worker also gets their own,
 * and the JobDrop team gets every profile, hidden ones included (supabase/012_worker_profiles.sql).
 * Every change throws an Error with a readable message if it fails.
 */
export function useWorkerProfiles(profile: Profile | null, authReady: boolean) {
  const [profiles, setProfiles] = useState<WorkerProfile[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** True until supabase/012_worker_profiles.sql has been run. */
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  const userId = profile?.id ?? null;
  const isAdmin = profile?.isAdmin ?? false;

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      const [rows, counts] = await Promise.all([
        supabase.from('worker_profiles').select('*').order('updated_at', { ascending: false }).limit(LOAD_LIMIT),
        supabase.rpc('worker_jobs_agreed'),
      ]);
      if (cancelled) return;
      if (rows.error) {
        if (NOT_SET_UP_CODES.has(rows.error.code)) {
          setNotSetUp(true);
          setProfiles([]);
        } else {
          setLoadError(rows.error.message);
        }
      } else {
        const jobs = new Map(((counts.data ?? []) as { user_id: string; jobs: number }[]).map((row) => [row.user_id, row.jobs]));
        setNotSetUp(false);
        setLoadError('');
        setProfiles((rows.data as WorkerProfileRow[]).map((row) => toWorkerProfile(row, jobs.get(row.user_id) ?? 0)));
      }
      setLoaded(true);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, userId, isAdmin, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  const byId = useMemo(() => new Map(profiles.map((item) => [item.userId, item])), [profiles]);
  const myProfile = userId ? (byId.get(userId) ?? null) : null;

  /** The profile to open from a name in a chat: only shown profiles (and, for the JobDrop team, any). */
  const profileToOpen = useCallback(
    (id: string): WorkerProfile | null => {
      const found = byId.get(id);
      return found && (isShown(found) || isAdmin) ? found : null;
    },
    [byId, isAdmin],
  );

  /** Uploads the new photos, in order. Returns every path, and the ones just uploaded (to undo if saving fails). */
  const uploadPhotos = async (photos: ListingPhoto[], uploaded: string[]) => {
    if (!userId) throw new Error('Please log in first.');
    const paths: string[] = [];
    for (const photo of photos) {
      if (photo.kind === 'saved') {
        paths.push(photo.path);
      } else {
        const path = await uploadWorkerPhoto(userId, photo.file);
        uploaded.push(path);
        paths.push(path);
      }
    }
    return paths;
  };

  /** My worker profile → Save. Uploads new photos, saves, then deletes the photos no longer used. */
  const saveMyProfile = async (input: WorkerProfileInput, photo: ListingPhoto | null, workPhotos: ListingPhoto[]) => {
    const uploaded: string[] = [];
    try {
      const [photoPath = null] = await uploadPhotos(photo ? [photo] : [], uploaded);
      const workPaths = await uploadPhotos(workPhotos, uploaded);
      const { error } = await supabase.rpc('save_worker_profile', {
        p_headline: input.headline,
        p_about: input.about,
        p_trades: input.trades,
        p_area: input.area,
        p_travel_miles: input.travelMiles,
        p_days: input.days,
        p_photo_path: photoPath,
        p_work_photos: workPaths,
        p_visible: input.visible,
      });
      if (error) throw new Error(error.message);

      const before = myProfile ? [...(myProfile.photoPath ? [myProfile.photoPath] : []), ...myProfile.workPhotos] : [];
      const now = new Set([...(photoPath ? [photoPath] : []), ...workPaths]);
      void removeWorkerPhotos(before.filter((path) => !now.has(path)));
      reload();
    } catch (error) {
      void removeWorkerPhotos(uploaded);
      throw error;
    }
  };

  /** JobDrop team: hide a profile, or show it again. */
  const setHidden = async (workerId: string, hidden: boolean) => {
    const { error } = await supabase.rpc('set_worker_profile_hidden', { p_user: workerId, p_hidden: hidden });
    if (error) throw new Error(error.message);
    reload();
  };

  return { profiles, loaded, notSetUp, loadError, reload, myProfile, profileToOpen, saveMyProfile, setHidden };
}

export type WorkerProfilesApi = ReturnType<typeof useWorkerProfiles>;
