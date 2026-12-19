import type { ReactNode } from 'react';
import { Images, MapPin } from 'lucide-react';
import { Photo } from '@/components/ui/Photo';
import { formatPrice, timeAgo } from '@/lib/utils';
import type { MarketListing } from '@/types';
import { categoryIcon, CONDITION_LABELS, kindLabel } from './marketOptions';
import { listingPhotoUrl } from './marketPhotos';

/** One item on the Market. Opens the item's details. */
export default function ListingCard({ listing, onOpen }: { listing: MarketListing; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-accent-400 hover:shadow-md dark:border-ink-800 dark:bg-ink-900 dark:hover:border-accent-500/60"
      >
        <span className="relative block aspect-[4/3] overflow-hidden bg-ink-100 dark:bg-ink-800">
          <Photo
            photo={{ src: listingPhotoUrl(listing.photos[0] ?? ''), alt: listing.title }}
            fallbackIcon={categoryIcon(listing)}
            className="h-full w-full transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
          {listing.photos.length > 1 && (
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-ink-950/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">
              <Images className="h-3 w-3" aria-hidden /> {listing.photos.length}
              <span className="sr-only">photos</span>
            </span>
          )}
        </span>
        <span className="flex flex-1 flex-col p-4">
          <span className="font-display text-xl font-semibold text-ink-900 dark:text-white">{formatPrice(listing.price)}</span>
          <span className="mt-0.5 line-clamp-2 text-sm font-bold text-ink-900 dark:text-white">{listing.title}</span>
          <span className="mt-1.5 flex items-center gap-1 text-xs text-ink-500 dark:text-ink-400">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden />
            <span className="truncate">{listing.location}</span>
            <span aria-hidden>·</span>
            <span className="shrink-0">{timeAgo(listing.paidAt ?? listing.createdAt)}</span>
          </span>
          <span className="mt-3 flex flex-wrap gap-1.5">
            <Chip>{kindLabel(listing)}</Chip>
            <Chip>{CONDITION_LABELS[listing.condition]}</Chip>
            {listing.vehicleYear && <Chip>{listing.vehicleYear}</Chip>}
          </span>
        </span>
      </button>
    </li>
  );
}

export function Chip({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-ink-100 px-2.5 py-0.5 text-[11px] font-semibold text-ink-700 dark:bg-ink-800 dark:text-ink-300">{children}</span>;
}
