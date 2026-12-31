import { useMemo, useState } from 'react';
import { Loader2, Store } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { EmptyState, NoResults } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { RulesCard } from '@/components/ui/Rules';
import { compactSelectClass, inputClass } from '@/components/ui/styles';
import { cx, plural } from '@/lib/utils';
import type { MarketCategory, MarketListing, VehicleType } from '@/types';
import ListingCard from './ListingCard';
import ListingDetail from './ListingDetail';
import { BUY_RULES, BUY_RULES_TITLE, MARKET_CATEGORIES, MARKET_DESCRIPTION, VEHICLE_TYPES } from './marketOptions';
import { NoCommissionNote } from './NoCommissionNote';

type Sort = 'newest' | 'price-low' | 'price-high';

const SORTS: { value: Sort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-low', label: 'Price: low to high' },
  { value: 'price-high', label: 'Price: high to low' },
];

interface Props {
  /** Items for sale right now. */
  listings: MarketListing[];
  loaded: boolean;
  notSetUp: boolean;
  loadError: string;
  /** Missing while Chat is hidden from everyone (Admin Control → Site sections). */
  onContact?: (listingId: string, note: string) => Promise<void>;
  getPhone: (listingId: string) => Promise<string | null>;
  onRemove: (listingId: string) => Promise<void>;
  onReport: (targetName: string) => void;
  onManage: () => void;
  /** The item open on its own (its address is /market/<id>), or null. */
  openId: string | null;
  onOpen: (id: string | null) => void;
  /** Search words from the front page's search box. */
  initialSearch?: string;
}

/** Marketplace → Market: every item for sale, with sections, search and sorting. */
export default function MarketPage({ listings, loaded, notSetUp, loadError, onContact, getPhone, onRemove, onReport, onManage, openId, onOpen, initialSearch = '' }: Props) {
  const { signedIn } = useAuth();
  const [category, setCategory] = useState<MarketCategory | 'all'>('all');
  const [vehicleType, setVehicleType] = useState<VehicleType | 'all'>('all');
  const [search, setSearch] = useState(initialSearch);
  const [sort, setSort] = useState<Sort>('newest');
  const open = listings.find((listing) => listing.id === openId) ?? null;
  /** Opened from a link to an item that has since been sold or taken down. */
  const missing = openId !== null && loaded && open === null;

  const countIn = (value: MarketCategory) => listings.filter((listing) => listing.category === value).length;

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = listings.filter(
      (listing) =>
        (category === 'all' || listing.category === category) &&
        (category !== 'vehicles' || vehicleType === 'all' || listing.vehicleType === vehicleType) &&
        (!query || [listing.title, listing.description, listing.location].some((text) => text.toLowerCase().includes(query))),
    );
    return matches.sort((a, b) =>
      sort === 'price-low' ? a.price - b.price : sort === 'price-high' ? b.price - a.price : (b.paidAt ?? b.createdAt).localeCompare(a.paidAt ?? a.createdAt),
    );
  }, [listings, category, vehicleType, search, sort]);

  const chooseCategory = (next: MarketCategory | 'all') => {
    setCategory(next);
    setVehicleType('all');
  };

  const header = (
    <>
      <PageHeader eyebrow="Marketplace" eyebrowIcon={<Store />} title="Market" description={MARKET_DESCRIPTION} />
      <NoCommissionNote />
      {missing && (
        <div role="status" className="flex items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          <span>That item has been sold or is no longer on the Market. Have a look at what else is for sale below.</span>
          <button type="button" onClick={() => onOpen(null)} className="shrink-0 font-semibold underline underline-offset-2">
            OK
          </button>
        </div>
      )}
    </>
  );

  if (notSetUp) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState icon={Store} title="The Marketplace is not switched on yet" text="An admin needs to run supabase/008_marketplace.sql in Supabase to turn on the Marketplace." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      <RulesCard title={BUY_RULES_TITLE} subtitle="Read these before you buy" rules={BUY_RULES} />

      {!loaded ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading the Market…
        </p>
      ) : (
        <section className="space-y-4">
          {loadError && <p className="text-sm font-medium text-red-600 dark:text-red-400">{loadError}</p>}

          <div className="flex flex-wrap gap-2" role="group" aria-label="Sections">
            <Pill size="sm" active={category === 'all'} onClick={() => chooseCategory('all')}>
              All items <span className="opacity-70">{listings.length}</span>
            </Pill>
            {MARKET_CATEGORIES.map((option) => (
              <Pill key={option.value} size="sm" active={category === option.value} onClick={() => chooseCategory(option.value)}>
                <option.icon className="h-3.5 w-3.5" /> {option.label} <span className="opacity-70">{countIn(option.value)}</span>
              </Pill>
            ))}
          </div>

          {category === 'vehicles' && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Type of vehicle">
              <Pill size="sm" tone="accent" active={vehicleType === 'all'} onClick={() => setVehicleType('all')}>
                All vehicles
              </Pill>
              {VEHICLE_TYPES.map((type) => (
                <Pill key={type.value} size="sm" tone="accent" active={vehicleType === type.value} onClick={() => setVehicleType(type.value)}>
                  {type.label}
                </Pill>
              ))}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-500 dark:text-ink-400">{plural(shown.length, 'item')} for sale</p>
            <div className="flex gap-2">
              <input
                type="search"
                aria-label="Search the Market"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search items or places…"
                className={cx(inputClass, 'sm:w-64')}
              />
              <select value={sort} onChange={(event) => setSort(event.target.value as Sort)} aria-label="Sort items" className={compactSelectClass}>
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {shown.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((listing) => (
                <ListingCard key={listing.id} listing={listing} onOpen={() => onOpen(listing.id)} />
              ))}
            </ul>
          ) : listings.length > 0 ? (
            <NoResults>No items match that search or section yet.</NoResults>
          ) : (
            <EmptyState
              icon={Store}
              title="Nothing for sale yet"
              text={
                signedIn
                  ? 'Be the first. Use Sell an item in the Marketplace menu to list your work vehicle, tools, workwear or equipment.'
                  : 'Work vehicles, tools, workwear and equipment from local people will appear here. Check back soon.'
              }
            />
          )}
        </section>
      )}

      {open && (
        <ListingDetail
          key={open.id}
          listing={open}
          onClose={() => onOpen(null)}
          onContact={onContact}
          getPhone={getPhone}
          onRemove={async (id) => {
            await onRemove(id);
            onOpen(null);
          }}
          onReport={onReport}
          onManage={onManage}
        />
      )}
    </div>
  );
}
