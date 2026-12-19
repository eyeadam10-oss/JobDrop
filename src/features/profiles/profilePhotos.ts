// Profile photos: kept in the public "worker-photos" storage bucket (see supabase/012_worker_profiles.sql;
// it holds every member's profile photos, not just workers'), each member in a folder named after their
// account id. Public, so visitors can see the profiles that are shown to everyone.
import { prepareImage } from '@/features/community/images';
import { LISTING_PHOTO_ACCEPT } from '@/features/market/marketPhotos';
import { supabase } from '@/lib/supabase';
import { randomId } from '@/lib/utils';

export const PROFILE_PHOTOS_BUCKET = 'worker-photos';

/** Photos a member can show on their profile, besides their profile photo (the database checks the same). */
export const MAX_PROFILE_PHOTOS = 8;

/** The kinds of picture accepted: JPG, PNG or WebP. */
export const PROFILE_PHOTO_ACCEPT = LISTING_PHOTO_ACCEPT;

/** The address a profile photo can be shown from. */
export const profilePhotoUrl = (path: string) => supabase.storage.from(PROFILE_PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl;

/** Shrinks a photo (which also strips hidden details such as where it was taken) and uploads it. Returns its path. */
export async function uploadProfilePhoto(userId: string, file: File): Promise<string> {
  if (!PROFILE_PHOTO_ACCEPT.split(',').includes(file.type)) throw new Error(`"${file.name}" isn't a JPG, PNG or WebP photo.`);
  const image = await prepareImage(file);
  const path = `${userId}/${randomId()}.${image.extension}`;
  const upload = await supabase.storage.from(PROFILE_PHOTOS_BUCKET).upload(path, image.blob, { contentType: image.contentType, upsert: false });
  if (upload.error) throw new Error(`A photo could not be uploaded: ${upload.error.message}`);
  return path;
}

/** Deletes photos that are no longer used. Best effort: a photo that can't be deleted is left behind. */
export async function removeProfilePhotos(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  await supabase.storage.from(PROFILE_PHOTOS_BUCKET).remove(paths);
}
