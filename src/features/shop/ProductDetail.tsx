import { useEffect, useState } from 'react';
import { CheckCircle2, PackageCheck, ShoppingBasket, Store, Truck, X } from 'lucide-react';
import { PhotoGallery } from '@/components/ui/PhotoGallery';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { Chip } from '@/features/market/ListingCard';
import { CATEGORY_LABELS, categoryIcon, CONDITION_LABELS } from '@/features/market/marketOptions';
import { cx, formatPrice } from '@/lib/utils';
import type { ShopProduct } from '@/types';
import { QuantityStepper } from './QuantityStepper';
import { deliveryText } from './shopOptions';
import { shopPhotoUrl } from './shopPhotos';

interface Props {
  product: ShopProduct;
  /** How many of it are already in the basket. */
  inBasket: number;
  onClose: () => void;
  onAdd: (productId: string, quantity: number) => void;
  onOpenBasket: () => void;
}

/** A product's photos and details, with "Add to basket". */
export default function ProductDetail({ product, inBasket, onClose, onAdd, onOpenBasket }: Props) {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const room = Math.max(0, product.available - inBasket);
  const soldOut = product.available === 0;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const add = () => {
    onAdd(product.id, Math.min(quantity, room));
    setAdded(true);
    setQuantity(1);
  };

  const details: [string, string][] = [
    ['Section', CATEGORY_LABELS[product.category]],
    ['Condition', CONDITION_LABELS[product.condition]],
    ['Delivery', product.deliveryPrice === null ? 'Not available' : product.deliveryPrice === 0 ? 'Free, UK only' : `${formatPrice(product.deliveryPrice)}, UK only`],
    ['Collection', product.collectionAvailable ? product.collectionNote || 'Free' : 'Not available'],
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink-950/60 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={product.title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default" />
      <div className="relative flex max-h-[95dvh] w-full max-w-4xl flex-col overflow-y-auto rounded-t-2xl bg-white shadow-2xl dark:bg-ink-900 sm:rounded-2xl">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 rounded-full bg-ink-950/60 p-2 text-white transition hover:bg-ink-950">
          <X className="h-4 w-4" />
        </button>

        <div className="grid md:grid-cols-[1.25fr_1fr]">
          <PhotoGallery urls={product.photos.map(shopPhotoUrl)} alt={product.title} fallbackIcon={categoryIcon(product)} />

          <div className="flex flex-col gap-4 p-5 sm:p-6">
            <div>
              <p className="eyebrow inline-flex items-center gap-1.5 text-accent-700 dark:text-accent-400">
                <Store className="h-3.5 w-3.5" aria-hidden /> Sold by JobDrop
              </p>
              <p className="mt-2 font-display text-3xl font-semibold text-ink-900 dark:text-white">{formatPrice(product.price)}</p>
              <h2 className="mt-1 text-lg font-bold leading-snug text-ink-900 dark:text-white">{product.title}</h2>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Chip>{CONDITION_LABELS[product.condition]}</Chip>
                <Chip>{deliveryText(product)}</Chip>
                {!product.published && <Chip>Hidden from the Shop</Chip>}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl bg-ink-50 p-3 text-sm dark:bg-ink-800/60">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-500 dark:text-ink-400">{label}</dt>
                  <dd className="font-semibold text-ink-900 dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>

            {soldOut ? (
              <p className="rounded-xl border border-ink-200 bg-ink-50 p-3 text-sm font-semibold text-ink-600 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-300">
                Sold out. Check back soon.
              </p>
            ) : room === 0 ? (
              <div className="space-y-2">
                <p className="text-sm text-ink-600 dark:text-ink-300">
                  All {product.available} we have {product.available === 1 ? 'is' : 'are'} in your basket.
                </p>
                <button type="button" onClick={onOpenBasket} className={cx(primaryButtonClass, 'w-full px-4 py-2.5 text-sm')}>
                  <ShoppingBasket className="h-4 w-4" /> View basket
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <QuantityStepper value={Math.min(quantity, room)} max={room} onChange={setQuantity} label={product.title} />
                  <span className="text-xs text-ink-500 dark:text-ink-400">{product.available <= 10 ? `${product.available} in stock` : 'In stock'}</span>
                </div>
                <button type="button" onClick={add} className={cx(primaryButtonClass, 'w-full px-4 py-2.5 text-sm')}>
                  <ShoppingBasket className="h-4 w-4" /> Add to basket
                </button>
                {added && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300" role="status">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" /> Added to your basket
                    </span>
                    <button type="button" onClick={onOpenBasket} className={cx(secondaryButtonClass, 'px-3 py-1 text-xs')}>
                      View basket
                    </button>
                  </div>
                )}
              </div>
            )}

            <ul className="space-y-1.5 border-t border-ink-100 pt-3 text-xs text-ink-500 dark:border-ink-800 dark:text-ink-400">
              <li className="flex items-start gap-2">
                <Truck className="mt-px h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden />
                One delivery charge per order: the highest delivery price in your basket.
              </li>
              <li className="flex items-start gap-2">
                <PackageCheck className="mt-px h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden />
                14 days to change your mind after it arrives. Faulty items are always refunded.
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-ink-100 p-5 dark:border-ink-800 sm:p-6">
          <h3 className="text-sm font-bold text-ink-900 dark:text-white">Description</h3>
          <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-ink-700 dark:text-ink-300">{product.description}</p>
        </div>
      </div>
    </div>
  );
}
