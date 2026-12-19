import { useCallback, useEffect, useMemo, useState } from 'react';
import { removeProfilePhotos, uploadProfilePhoto } from '@/features/profiles/profilePhotos';
import { NOT_SET_UP_CODES, toMemberProfile, type MemberProfileRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { ListingPhoto, MemberProfile, Profile, ProfileInput } from '@/types';

/** Enough for every profile while JobDrop is small; pages filter them in the browser. */
const LOAD_LIMIT = 1000;

/** True for workers and businesses: the profiles that can be shown to everyone and messaged. */
export const isOpenForWork = (profile: MemberProfile) => profile.role === 'worker' || (profile.role === 'customer' && profile.isBusiness);

/** True when a worker appears on Find a worker: shown to everyone, with a trade and an area, and not hidden by the JobDrop team. */
export const isListedWorker = (profile: MemberProfile) =>
  profile.role === 'worker' && profile.visible && !profile.hiddenByAdmin && profile.trades.length > 0 && profile.area !== '';

/**
 * Every profile the visitor can see: logged-in members see everyone's (the JobDrop team, hidden ones
 * too); visitors see only workers and businesses who show theirs to everyone (supabase/013_member_profiles.sql).
 * Every change throws an Error with a readable message if it fails.
 */
export function useMemberProfiles(profile: Profile | null, authReady: boolean) {
  const [profiles, setProfiles] = useState<MemberProfile[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** True until supabase/013_member_profiles.sql has been run. */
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
        supabase.from('member_profiles').select('*').order('updated_at', { ascending: false }).limit(LOAD_LIMIT),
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
        setProfiles((rows.data as MemberProfileRow[]).map((row) => toMemberProfile(row, jobs.get(row.user_id) ?? 0)));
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

  /** The profile behind a name, if the visitor can see it. */
  const profileOf = useCallback((id: string | null | undefined): MemberProfile | null => (id ? (byId.get(id) ?? null) : null), [byId]);

  /** Uploads the new photos, in order. Returns every path; adds the ones just uploaded to `uploaded` (to undo if saving fails). */
  const uploadPhotos = async (photos: ListingPhoto[], uploaded: string[]) => {
    if (!userId) throw new Error('Please log in first.');
    const paths: string[] = [];
    for (const photo of photos) {
      if (photo.kind === 'saved') {
        paths.push(photo.path);
      } else {
        const path = await uploadProfilePhoto(userId, photo.file);
        uploaded.push(path);
        paths.push(path);
      }
    }
    return paths;
  };

  /** My profile → Save. Uploads new photos, saves, then deletes the photos no longer used. */
  const saveMyProfile = async (input: ProfileInput, photo: ListingPhoto | null, photos: ListingPhoto[]) => {
    const uploaded: string[] = [];
    try {
      const [photoPath = null] = await uploadPhotos(photo ? [photo] : [], uploaded);
      const photoPaths = await uploadPhotos(photos, uploaded);
      const { error } = await supabase.rpc('save_my_profile', {
        p_headline: input.headline,
        p_about: input.about,
        p_trades: input.trades,
        p_area: input.area,
        p_travel_miles: input.travelMiles,
        p_days: input.days,
        p_photo_path: photoPath,
        p_work_photos: photoPaths,
        p_visible: input.visible,
        p_is_business: input.isBusiness,
        p_business_name: input.businessName,
      });
      if (error) throw new Error(error.message);

      const before = myProfile ? [...(myProfile.photoPath ? [myProfile.photoPath] : []), ...myProfile.workPhotos] : [];
      const now = new Set([...(photoPath ? [photoPath] : []), ...photoPaths]);
      void removeProfilePhotos(before.filter((path) => !now.has(path)));
      reload();
    } catch (error) {
      void removeProfilePhotos(uploaded);
      throw error;
    }
  };

  /** JobDrop team: hide a profile from everyone but its owner, or show it again. */
  const setHidden = async (memberId: string, hidden: boolean) => {
    const { error } = await supabase.rpc('set_member_profile_hidden', { p_user: memberId, p_hidden: hidden });
    if (error) throw new Error(error.message);
    reload();
  };

  return { profiles, loaded, notSetUp, loadError, reload, myProfile, profileOf, saveMyProfile, setHidden };
}

export type MemberProfilesApi = ReturnType<typeof useMemberProfiles>;
