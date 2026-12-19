import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { ChevronLeft, ImagePlus, X } from 'lucide-react';
import { cx } from '@/lib/utils';
import type { ListingPhoto } from '@/types';
import { MAX_PHOTOS } from './marketOptions';
import { LISTING_PHOTO_ACCEPT, listingPhotoUrl } from './marketPhotos';

interface Props {
  photos: ListingPhoto[];
  onChange: (photos: ListingPhoto[]) => void;
  error?: string;
  /** Where saved photos are shown from: the Marketplace's photos unless given (the Shop has its own). */
  photoUrl?: (path: string) => string;
  /** The most photos allowed (Marketplace: 6). */
  max?: number;
  /** The note under the photos. */
  hint?: string;
  /** Label the first photo as the cover photo. */
  showCover?: boolean;
}

/** Up to six photos (or `max`): add, remove, and move one forward. The first is the cover photo shown on the Market. */
export default function ListingPhotosField({
  photos,
  onChange,
  error,
  photoUrl = listingPhotoUrl,
  max = MAX_PHOTOS,
  hint = 'Use clear photos of the actual item. The first one is the cover; use the arrow to move a photo forward.',
  showCover = true,
}: Props) {
  const photoSrc = (photo: ListingPhoto) => (photo.kind === 'saved' ? photoUrl(photo.path) : photo.previewUrl);
  const [pickError, setPickError] = useState('');
  const room = max - photos.length;

  // Free the previews of photos chosen on this device when the form closes.
  const current = useRef(photos);
  useEffect(() => {
    current.current = photos;
  });
  useEffect(
    () => () => {
      for (const photo of current.current) if (photo.kind === 'new') URL.revokeObjectURL(photo.previewUrl);
    },
    [],
  );

  const add = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])];
    event.target.value = '';
    const usable = files.filter((file) => LISTING_PHOTO_ACCEPT.split(',').includes(file.type));
    const added = usable.slice(0, room).map((file): ListingPhoto => ({ kind: 'new', file, previewUrl: URL.createObjectURL(file) }));
    setPickError(
      usable.length < files.length
        ? 'Only JPG, PNG or WebP photos can be added.'
        : usable.length > room
          ? `You can add up to ${max} photos.`
          : '',
    );
    if (added.length > 0) onChange([...photos, ...added]);
  };

  const remove = (index: number) => {
    const photo = photos[index];
    if (photo.kind === 'new') URL.revokeObjectURL(photo.previewUrl);
    onChange(photos.filter((_, position) => position !== index));
    setPickError('');
  };

  const moveForward = (index: number) => {
    const next = [...photos];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    onChange(next);
  };

  return (
    <div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {photos.map((photo, index) => (
          <li key={photo.kind === 'saved' ? photo.path : photo.previewUrl} className="relative aspect-square overflow-hidden rounded-xl bg-ink-100 ring-1 ring-ink-200 dark:bg-ink-800 dark:ring-ink-700">
            <img src={photoSrc(photo)} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
            {showCover && index === 0 && (
              <span className="absolute bottom-1 left-1 rounded-md bg-ink-950/75 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Cover</span>
            )}
            <div className="absolute right-1 top-1 flex gap-1">
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => moveForward(index)}
                  aria-label={`Move photo ${index + 1} forward`}
                  title={index === 1 ? 'Make this the cover photo' : 'Move forward'}
                  className="rounded-full bg-ink-950/70 p-1 text-white transition hover:bg-ink-950"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => remove(index)}
                aria-label={`Remove photo ${index + 1}`}
                className="rounded-full bg-ink-950/70 p-1 text-white transition hover:bg-red-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </li>
        ))}

        {room > 0 && (
          <li>
            <label
              className={cx(
                'flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-center text-xs font-semibold transition focus-within:ring-2 focus-within:ring-accent-500',
                error && photos.length === 0
                  ? 'border-red-400 bg-red-50 text-red-700 dark:border-red-500/60 dark:bg-red-500/10 dark:text-red-300'
                  : 'border-ink-300 bg-ink-50 text-ink-600 hover:border-accent-500 hover:text-accent-700 dark:border-ink-600 dark:bg-ink-800 dark:text-ink-300 dark:hover:border-accent-400 dark:hover:text-accent-300',
              )}
            >
              <ImagePlus className="h-5 w-5" />
              {photos.length === 0 ? 'Add photos' : 'Add more'}
              <span className="font-normal text-ink-400 dark:text-ink-500">
                {photos.length} of {max}
              </span>
              <input type="file" accept={LISTING_PHOTO_ACCEPT} multiple onChange={add} className="sr-only" />
            </label>
          </li>
        )}
      </ul>
      <p className="mt-2 text-xs text-ink-500 dark:text-ink-400">{hint}</p>
      {(pickError || error) && <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">{pickError || error}</p>}
    </div>
  );
}
