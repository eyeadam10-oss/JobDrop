// Marketplace photos: kept in the public "marketplace" storage bucket (see supabase/008_marketplace.sql),
// each member in a folder named after their account id.
import { prepareImage } from '@/features/community/images';
import { supabase } from '@/lib/supabase';
import { randomId } from '@/lib/utils';

export const MARKETPLACE_BUCKET = 'marketplace';

/** The kinds of picture the Sell form accepts. GIFs are not, as they are rarely real photos of an item. */
export const LISTING_PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp';

/** The address a listing photo can be shown from. Anyone can see photos of items for sale. */
export const listingPhotoUrl = (path: string) => supabase.storage.from(MARKETPLACE_BUCKET).getPublicUrl(path).data.publicUrl;

/** Shrinks a photo (which also strips hidden details such as where it was taken) and uploads it. Returns its path. */
export async function uploadListingPhoto(userId: string, file: File): Promise<string> {
  if (!LISTING_PHOTO_ACCEPT.split(',').includes(file.type)) throw new Error(`"${file.name}" isn't a JPG, PNG or WebP photo.`);
  const image = await prepareImage(file);
  const path = `${userId}/${randomId()}.${image.extension}`;
  const upload = await supabase.storage.from(MARKETPLACE_BUCKET).upload(path, image.blob, { contentType: image.contentType, upsert: false });
  if (upload.error) throw new Error(`A photo could not be uploaded: ${upload.error.message}`);
  return path;
}

/** Deletes photos that are no longer used. Best effort: a photo that can't be deleted is left behind. */
export async function removeListingPhotos(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  await supabase.storage.from(MARKETPLACE_BUCKET).remove(paths);
}
