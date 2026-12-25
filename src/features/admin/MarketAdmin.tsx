import { useState } from 'react';
import { ExternalLink, Store } from 'lucide-react';
import { RemoveConfirmPanel, RemoveToggleButton } from '@/components/ui/Moderation';
import { Pill } from '@/components/ui/Pill';
import { secondaryButtonClass } from '@/components/ui/styles';
import { MARKET_PATH } from '@/constants';
import { categoryIcon, kindLabel } from '@/features/market/marketOptions';
import { listingPhotoUrl } from '@/features/market/marketPhotos';
import { ProfileName } from '@/features/profiles/ProfileName';
import { formatLongDate, listingState } from '@/lib/listing';
import { cx, formatPrice } from '@/lib/utils';
import type { MarketListing } from '@/types';
import { EmptyHub, SearchBox, StateBadge } from './AdminHubs';

type ItemState = 'live' | 'sold' | 'ended' | 'draft';
type Filter = ItemState | 'all';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'live', label: 'On the Market' },
  { id: 'sold', label: 'Sold' },
  { id: 'ended', label: 'Ended' },
  { id: 'draft', label: 'Not paid yet' },
  { id: 'all', label: 'All items' },
];

/** Where an item is: for sale now, sold, ended (only items listed with an end date, before supabase/019_market_until_sold.sql) or never paid for. */
function itemState(listing: MarketListing): ItemState {
  const state = listingState(listing);
  if (state === 'draft') return 'draft';
  if (listing.status === 'sold') return 'sold';
  return state === 'live' ? 'live' : 'ended';
}

/** Admin Control → Marketplace → Items: every item ever listed, to check and remove. */
export function MarketHub({
  listings,
  loaded,
  notSetUp,
  onRemove,
}: {
  listings: MarketListing[];
  loaded: boolean;
  notSetUp: boolean;
  onRemove: (id: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>('live');
  const [search, setSearch] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  if (notSetUp) return <EmptyHub icon={Store} text="The Marketplace isn't set up in the database yet." />;
  if (!loaded) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading the Marketplace…</p>;
  if (listings.length === 0) return <EmptyHub icon={Store} text="Nobody has listed an item yet." />;

  const query = search.trim().toLowerCase();
  const matches = (listing: MarketListing) =>
    !query || [listing.title, listing.sellerName, listing.location].some((text) => text.toLowerCase().includes(query));
  const countOf = (id: Filter) => listings.filter((listing) => id === 'all' || itemState(listing) === id).length;
  const shown = listings.filter((listing) => (filter === 'all' || itemState(listing) === filter) && matches(listing));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Which items">
        {FILTERS.map((option) => (
          <Pill key={option.id} size="sm" tone="accent" active={filter === option.id} onClick={() => setFilter(option.id)}>
            {option.label} <span className="opacity-70">{countOf(option.id)}</span>
          </Pill>
        ))}
      </div>
      <SearchBox value={search} onChange={setSearch} placeholder="Search by item, seller or place" />

      {shown.length === 0 ? (
        <EmptyHub icon={Store} text={query ? 'No items match that search.' : 'No items in this view.'} />
      ) : (
        <ul className="space-y-3">
          {shown.map((listing) => {
            const state = itemState(listing);
            const Icon = categoryIcon(listing);
            const confirming = confirmId === listing.id;
            return (
              <li key={listing.id} className="rounded-xl border border-ink-200 p-3 dark:border-ink-700 sm:p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 flex-1 gap-3">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-ink-100 text-ink-400 dark:bg-ink-800 dark:text-ink-500">
                      {listing.photos[0] ? (
                        <img src={listingPhotoUrl(listing.photos[0])} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <Icon className="h-6 w-6" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <ItemBadge state={state} />
                        <span className="text-xs text-ink-500 dark:text-ink-400">{kindLabel(listing)}</span>
                      </div>
                      <p className="mt-1 font-bold text-ink-900 dark:text-white">{listing.title}</p>
                      <p className="mt-0.5 text-xs text-ink-600 dark:text-ink-300">
                        {formatPrice(listing.price)} · {listing.location} · sold by <ProfileName userId={listing.sellerId}>{listing.sellerName}</ProfileName>
                      </p>
                      <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                        Listed {formatLongDate(listing.createdAt)}
                        {state === 'live' && listing.expiresAt ? ` · ends ${formatLongDate(listing.expiresAt)}` : ''}
                        {state === 'ended' && listing.expiresAt ? ` · ended ${formatLongDate(listing.expiresAt)}` : ''}
                        {state === 'sold' && listing.soldAt ? ` · sold ${formatLongDate(listing.soldAt)}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                    {state === 'live' && (
                      <a href={`${MARKET_PATH}/${listing.id}`} target="_blank" rel="noopener" className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
                        View <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    )}
                    <RemoveToggleButton confirming={confirming} onClick={() => setConfirmId(confirming ? null : listing.id)} label={`Remove ${listing.title}`} />
                  </div>
                </div>
                {confirming && (
                  <RemoveConfirmPanel
                    question={`Remove "${listing.title}" from JobDrop? Its photos are deleted too, and the seller isn't refunded.`}
                    onConfirm={() => {
                      setConfirmId(null);
                      onRemove(listing.id);
                    }}
                    onCancel={() => setConfirmId(null)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ItemBadge({ state }: { state: ItemState }) {
  if (state === 'live') return <StateBadge state="live" label="On the Market" />;
  if (state === 'sold') return <span className="rounded-full bg-accent-100 px-2 py-0.5 text-[11px] font-semibold text-accent-800 dark:bg-accent-500/15 dark:text-accent-300">Sold</span>;
  return <StateBadge state={state === 'ended' ? 'expired' : 'draft'} />;
}
