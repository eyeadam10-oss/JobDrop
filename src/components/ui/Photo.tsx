import { useState, type CSSProperties } from 'react';
import { ImageIcon, type LucideIcon } from 'lucide-react';
import { cx } from '@/lib/utils';

/** Dotted texture over a gradient in the current theme's accent colour. */
const FALLBACK_STYLE: CSSProperties = {
  backgroundImage:
    'radial-gradient(rgb(255 255 255 / 0.16) 1px, transparent 1px), linear-gradient(135deg, rgb(var(--accent-500)), rgb(var(--accent-800)) 60%, rgb(var(--accent-950)))',
  backgroundSize: '14px 14px, 100% 100%',
};

export interface PhotoInfo {
  src: string;
  alt: string;
  /** Which part stays in view when the frame crops the photo (CSS object-position), e.g. 'center 30%'. */
  position?: string;
}

interface Props {
  photo: PhotoInfo;
  className?: string;
  /** Shown on the coloured panel used when the photo file is missing. */
  fallbackIcon?: LucideIcon;
  /** Load straight away (for photos at the top of the page). */
  eager?: boolean;
}

/** A photo that fills its box. If the file can't load, a themed panel with an icon takes its place. */
export function Photo({ photo, className, fallbackIcon: Icon = ImageIcon, eager = false }: Props) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div role="img" aria-label={photo.alt} className={cx('flex items-start justify-end', className)} style={FALLBACK_STYLE}>
        {/* Top-right, clear of any caption laid over the bottom of the photo. */}
        <Icon className="m-[8%] h-1/5 max-h-14 w-1/5 max-w-14 text-white/70" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <img
      src={photo.src}
      alt={photo.alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      style={photo.position ? { objectPosition: photo.position } : undefined}
      className={cx('object-cover', className)}
    />
  );
}
