/** The storage bucket for Community pictures (see supabase/004_communication.sql). */
export const COMMUNITY_BUCKET = 'community';

/** Same limit as the bucket's. */
const MAX_BYTES = 5 * 1024 * 1024;
/** Longest side after resizing; plenty for a feed, and keeps uploads small. */
const MAX_SIDE = 1600;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

export const IMAGE_ACCEPT = ALLOWED_TYPES.join(',');

export interface PreparedImage {
  blob: Blob;
  contentType: string;
  extension: string;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Gets a picture ready to upload. Photos are resized and re-saved, which also removes
 * hidden details such as where a phone photo was taken. GIFs are kept as they are,
 * so animated memes still move.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!ALLOWED_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG, GIF or WebP picture.');

  if (file.type === 'image/gif') {
    if (file.size > MAX_BYTES) throw new Error('GIFs can be up to 5 MB.');
    return { blob: file, contentType: 'image/gif', extension: 'gif' };
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('This picture could not be opened. Try another one.');
  }

  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const webp = await canvasToBlob(canvas, 'image/webp', 0.85);
  const prepared =
    webp && webp.type === 'image/webp'
      ? { blob: webp, contentType: 'image/webp', extension: 'webp' }
      : { blob: await canvasToBlob(canvas, 'image/jpeg', 0.85), contentType: 'image/jpeg', extension: 'jpg' };

  if (!prepared.blob) throw new Error('This picture could not be prepared. Try another one.');
  if (prepared.blob.size > MAX_BYTES) throw new Error('This picture is too large. Try a smaller one.');
  return prepared as PreparedImage;
}
