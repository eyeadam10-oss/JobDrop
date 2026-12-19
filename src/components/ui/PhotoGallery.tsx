import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import { cx } from '@/lib/utils';
import { Photo } from './Photo';

interface Props {
  /** Photo addresses, cover photo first. */
  urls: string[];
  /** What the photos show, e.g. the item's title. */
  alt: string;
  fallbackIcon?: LucideIcon;
}

/** A large photo with arrows and thumbnails, for a window showing one item. The arrow keys move between photos too. */
export function PhotoGallery({ urls, alt, fallbackIcon }: Props) {
  const [index, setIndex] = useState(0);
  const count = urls.length;
  const show = (step: number) => setIndex((current) => (current + step + count) % count);

  useEffect(() => {
    if (count < 2) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setIndex((current) => (current + 1) % count);
      if (event.key === 'ArrowLeft') setIndex((current) => (current - 1 + count) % count);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count]);

  return (
    <div className="bg-ink-950">
      <div className="relative aspect-[4/3]">
        <Photo
          key={urls[index]}
          photo={{ src: urls[index] ?? '', alt: count > 1 ? `${alt}, photo ${index + 1} of ${count}` : alt }}
          fallbackIcon={fallbackIcon}
          eager
          className="h-full w-full !object-contain"
        />
        {count > 1 && (
          <>
            <button type="button" onClick={() => show(-1)} aria-label="Previous photo" className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-ink-950/60 p-2 text-white hover:bg-ink-950">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => show(1)} aria-label="Next photo" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-ink-950/60 p-2 text-white hover:bg-ink-950">
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-md bg-ink-950/70 px-2 py-0.5 text-xs font-semibold text-white">
              {index + 1} / {count}
            </span>
          </>
        )}
      </div>
      {count > 1 && (
        <ul className="flex gap-1.5 overflow-x-auto p-2" aria-label="All photos">
          {urls.map((url, position) => (
            <li key={url} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(position)}
                aria-label={`Show photo ${position + 1}`}
                aria-current={position === index ? 'true' : undefined}
                className={cx('block h-14 w-14 overflow-hidden rounded-lg ring-2 transition', position === index ? 'ring-accent-400' : 'ring-transparent opacity-70 hover:opacity-100')}
              >
                <img src={url} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
