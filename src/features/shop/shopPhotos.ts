// JobDrop Shop photos: kept in the public "shop" storage bucket, in a "products" folder
// that only staff can add to (see supabase/009_shop.sql).
import { prepareImage } from '@/features/community/images';
import { LISTING_PHOTO_ACCEPT } from '@/features/market/marketPhotos';
import { supabase } from '@/lib/supabase';
import { randomId } from '@/lib/utils';

export const SHOP_BUCKET = 'shop';

/** The address a product photo can be shown from. Anyone can see them. */
export const shopPhotoUrl = (path: string) => supabase.storage.from(SHOP_BUCKET).getPublicUrl(path).data.publicUrl;

/** Shrinks a photo (which also strips hidden details such as where it was taken) and uploads it. Returns its path. */
export async function uploadShopPhoto(file: File): Promise<string> {
  if (!LISTING_PHOTO_ACCEPT.split(',').includes(file.type)) throw new Error(`"${file.name}" isn't a JPG, PNG or WebP photo.`);
  const image = await prepareImage(file);
  const path = `products/${randomId()}.${image.extension}`;
  const upload = await supabase.storage.from(SHOP_BUCKET).upload(path, image.blob, { contentType: image.contentType, upsert: false });
  if (upload.error) throw new Error(`A photo could not be uploaded: ${upload.error.message}`);
  return path;
}

/** Deletes photos that are no longer used. Best effort: a photo that can't be deleted is left behind. */
export async function removeShopPhotos(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  await supabase.storage.from(SHOP_BUCKET).remove(paths);
}
