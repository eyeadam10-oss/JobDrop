import { Images } from 'lucide-react';
import { Photo } from '@/components/ui/Photo';
import { Chip } from '@/features/market/ListingCard';
import { categoryIcon, CONDITION_LABELS } from '@/features/market/marketOptions';
import { cx, formatPrice } from '@/lib/utils';
import type { ShopProduct } from '@/types';
import { deliveryText } from './shopOptions';
import { shopPhotoUrl } from './shopPhotos';

/** One product in the Shop. Opens the product's details. */
export default function ProductCard({ product, onOpen }: { product: ShopProduct; onOpen: () => void }) {
  const soldOut = product.available === 0;

  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-accent-400 hover:shadow-md dark:border-ink-800 dark:bg-ink-900 dark:hover:border-accent-500/60"
      >
        <span className="relative block aspect-[4/3] overflow-hidden bg-ink-100 dark:bg-ink-800">
          <Photo
            photo={{ src: shopPhotoUrl(product.photos[0] ?? ''), alt: product.title }}
            fallbackIcon={categoryIcon(product)}
            className={cx('h-full w-full transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none', soldOut && 'opacity-50 grayscale')}
          />
          {soldOut && (
            <span className="absolute left-2 top-2 rounded-md bg-ink-950/80 px-2 py-1 text-xs font-bold uppercase tracking-wide text-white">Sold out</span>
          )}
          {!soldOut && product.available <= 3 && (
            <span className="absolute left-2 top-2 rounded-md bg-amber-500 px-2 py-1 text-xs font-bold text-ink-950">Only {product.available} left</span>
          )}
          {product.photos.length > 1 && (
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-ink-950/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">
              <Images className="h-3 w-3" aria-hidden /> {product.photos.length}
              <span className="sr-only">photos</span>
            </span>
          )}
        </span>
        <span className="flex flex-1 flex-col p-4">
          <span className="font-display text-xl font-semibold text-ink-900 dark:text-white">{formatPrice(product.price)}</span>
          <span className="mt-0.5 line-clamp-2 text-sm font-bold text-ink-900 dark:text-white">{product.title}</span>
          <span className="mt-auto flex flex-wrap gap-1.5 pt-3">
            <Chip>{CONDITION_LABELS[product.condition]}</Chip>
            <Chip>{deliveryText(product)}</Chip>
            {product.collectionAvailable && product.deliveryPrice !== null && <Chip>Collection available</Chip>}
          </span>
        </span>
      </button>
    </li>
  );
}
