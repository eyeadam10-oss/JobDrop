import { useState } from 'react';
import { Eye, Loader2, PackageCheck, Pencil, Store, Undo2 } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormError } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { Photo } from '@/components/ui/Photo';
import { secondaryButtonClass } from '@/components/ui/styles';
import { BundleOffers, SaleTag } from '@/features/fees/FeeParts';
import { mayHavePaid, usePostingFees } from '@/features/fees/postingFees';
import ListingForm from '@/features/market/ListingForm';
import { categoryIcon, CONDITION_LABELS, kindLabel } from '@/features/market/marketOptions';
import { listingPhotoUrl } from '@/features/market/marketPhotos';
import { formatLongDate, listingState, POSTING_FEES } from '@/lib/listing';
import { cx, errorMessage, formatPrice, timeAgo } from '@/lib/utils';
import type { ListingPhoto, MarketListing, NewMarketListing } from '@/types';
import { ListingBadge, MyPostCard, PostPayButton, RemovePostButton } from './MyPostParts';

interface Props {
  /** The logged-in member's own items: drafts, live, ended and sold. */
  listings: MarketListing[];
  /** Their phone number, for the "Show my phone number" option. */
  phone: string;
  highlightId: string | null;
  notSetUp: boolean;
  /** Pays the listing fee, or publishes for free while it is switched off. */
  onPay: (id: string) => Promise<void>;
  /** Publishes a draft (or an item whose time is up) with one of the member's bundle posts. */
  onUseBundle?: (id: string) => Promise<void>;
  onUpdate: (id: string, input: NewMarketListing, photos: ListingPhoto[]) => Promise<void>;
  onSetSold: (id: string, sold: boolean) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  onViewMarket: () => void;
}

export default function MyListings({ listings, phone, highlightId, notSetUp, onPay, onUseBundle, onUpdate, onSetSold, onRemove, onViewMarket }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const fees = usePostingFees();
  const now = fees.fee('listing');
  const fee = { ...POSTING_FEES.listing, free: now.free, price: now.price };
  /** Bundle posts left. Not used while listing is free. */
  const bundleLeft = fee.free ? 0 : fees.credits.listing;
  const sorted = [...listings].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Marketplace"
        eyebrowIcon={<Store />}
        title="My Listings"
        description={
          fee.free
            ? `Everything you're selling. Listing is free right now, and an item stays on the Market ${fee.duration}. Editing is free, and JobDrop takes no commission when it sells.`
            : `Everything you're selling. A draft goes on the Market once its ${fee.price} fee is paid and stays there ${fee.duration}. Editing is free, and JobDrop takes no commission when it sells.`
        }
      />
      <SaleTag kind="listing" />
      {!notSetUp && <BundleOffers kind="listing" back="my-listings" />}

      {notSetUp ? (
        <EmptyState icon={Store} title="The Marketplace is not switched on yet" text="An admin needs to run supabase/008_marketplace.sql in Supabase to turn on the Marketplace." />
      ) : sorted.length === 0 ? (
        <EmptyState icon={Store} title="You haven't listed anything yet" text="Use Sell an item in the Marketplace menu to sell your work vehicle, tools, workwear or equipment." />
      ) : (
        <ul className="space-y-4">
          {sorted.map((listing) => {
            const state = listingState(listing);
            const sold = listing.status === 'sold';
            const editing = editingId === listing.id;
            return (
              <MyPostCard key={listing.id} highlighted={listing.id === highlightId}>
                <div className="flex gap-4">
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-ink-100 dark:bg-ink-800 sm:h-24 sm:w-32">
                    <Photo photo={{ src: listingPhotoUrl(listing.photos[0] ?? ''), alt: '' }} fallbackIcon={categoryIcon(listing)} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {sold ? <SoldBadge soldAt={listing.soldAt} /> : <ListingBadge state={state} expiresAt={listing.expiresAt} untilSold />}
                      <span className="rounded-full bg-ink-100 px-2.5 py-1 text-xs font-semibold text-ink-700 dark:bg-ink-800 dark:text-ink-300">{kindLabel(listing)}</span>
                    </div>
                    <h2 className="mt-2 truncate text-base font-bold text-ink-900 dark:text-white">{listing.title}</h2>
                    <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                      <span className="font-bold text-ink-900 dark:text-white">{formatPrice(listing.price)}</span> · {CONDITION_LABELS[listing.condition]} · {listing.location} ·
                      Created {timeAgo(listing.createdAt)}
                    </p>
                  </div>
                </div>

                {editing ? (
                  <div className="mt-4 border-t border-ink-200 pt-4 dark:border-ink-800">
                    <ListingForm
                      initial={listing}
                      phone={phone}
                      onSubmit={async (input, photos) => {
                        await onUpdate(listing.id, input, photos);
                        setEditingId(null);
                      }}
                      onCancel={() => setEditingId(null)}
                    />
                  </div>
                ) : (
                  <>
                    {state === 'draft' && (
                      <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">
                        {fee.free
                          ? 'Nobody else can see this item until you publish it. Publishing is free right now.'
                          : `Nobody else can see this item until it's paid for${bundleLeft > 0 ? ' (or published with your bundle)' : ''}.`}
                      </p>
                    )}
                    {state === 'expired' && !sold && (
                      <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">
                        This item is no longer on the Market.{' '}
                        {fee.free ? 'List it again for free' : bundleLeft > 0 ? 'Use a post from your bundle' : `Pay ${fee.price}`} to put it back up {fee.duration}.
                      </p>
                    )}
                    {sold && (
                      <p className="mt-3 text-xs text-ink-500 dark:text-ink-400">
                        Sold items are no longer shown on the Market. Buyers you agreed a price with can still message you.
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap items-start gap-2">
                      {state === 'draft' && (
                        <PostPayButton
                          free={fee.free}
                          freeLabel="Publish for free"
                          payLabel={`Pay ${fee.price} to publish`}
                          bundleLabel="Publish with your bundle"
                          bundleLeft={bundleLeft}
                          onPay={() => onPay(listing.id)}
                          onUseBundle={onUseBundle && (() => onUseBundle(listing.id))}
                        />
                      )}
                      {state === 'expired' && !sold && (
                        <PostPayButton
                          free={fee.free}
                          freeLabel="List again for free"
                          payLabel={`Pay ${fee.price} to list again`}
                          bundleLabel="List again with your bundle"
                          bundleLeft={bundleLeft}
                          onPay={() => onPay(listing.id)}
                          onUseBundle={onUseBundle && (() => onUseBundle(listing.id))}
                        />
                      )}
                      {state === 'live' && !sold && (
                        <button type="button" onClick={onViewMarket} className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}>
                          <Eye className="h-3.5 w-3.5" /> View on Market
                        </button>
                      )}
                      {state !== 'draft' && <SoldToggle sold={sold} onToggle={() => onSetSold(listing.id, !sold)} />}
                      <button type="button" onClick={() => setEditingId(listing.id)} className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                      <RemovePostButton
                        what="item"
                        note={
                          state === 'live' && !sold
                            ? `Buyers chatting with you about it will be told it was removed.${
                                mayHavePaid(fees, 'listing', listing.paidAt) ? ' Paid fees are not refunded automatically (see section 9.4 of the Terms).' : ''
                              }`
                            : undefined
                        }
                        onRemove={() => onRemove(listing.id)}
                      />
                    </div>
                  </>
                )}
              </MyPostCard>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function SoldBadge({ soldAt }: { soldAt: string | null }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-2.5 py-1 text-xs font-semibold text-sky-800 ring-1 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30">
      <PackageCheck className="h-3.5 w-3.5" aria-hidden /> Sold{soldAt ? ` ${formatLongDate(soldAt)}` : ''}
    </span>
  );
}

/** Mark as sold (closes chats still being discussed), or back to available. */
function SoldToggle({ sold, onToggle }: { sold: boolean; onToggle: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      await onToggle();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const Icon = busy ? Loader2 : sold ? Undo2 : PackageCheck;
  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" onClick={() => void toggle()} disabled={busy} className={cx(secondaryButtonClass, 'px-3 py-2 text-xs disabled:opacity-60')}>
        <Icon className={cx('h-3.5 w-3.5', busy && 'animate-spin')} /> {sold ? 'Not sold after all' : 'Mark as sold'}
      </button>
      <FormError message={error} className="text-xs" />
    </span>
  );
}
