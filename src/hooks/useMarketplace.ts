import { useEffect, useState } from 'react';
import { removeListingPhotos, uploadListingPhoto } from '@/features/market/marketPhotos';
import { marketListingWrite, NOT_SET_UP_CODES, rowOf, rowsOf, toMarketListing, type MarketListingRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { ListingPhoto, MarketListing, NewMarketListing, Profile } from '@/types';

const TABLE = 'marketplace_listings';

/**
 * Marketplace items, and every change a seller (or an admin) can make to them.
 * What loads depends on who is logged in: everyone gets the items for sale; sellers also
 * get their own drafts, ended and sold items; admins get all (see supabase/008_marketplace.sql).
 * Every change throws an Error with a readable message if it fails.
 */
export function useMarketplace(profile: Profile | null, authReady: boolean) {
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** True until supabase/008_marketplace.sql has been run. */
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  const userId = profile?.id ?? null;
  const isAdmin = profile?.isAdmin ?? false;

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      const { data, error } = await supabase.from(TABLE).select('*').order('created_at', { ascending: false });
      if (cancelled) return;
      if (error) {
        if (NOT_SET_UP_CODES.has(error.code)) {
          setNotSetUp(true);
          setListings([]);
        } else {
          setLoadError(error.message);
        }
      } else {
        setNotSetUp(false);
        setLoadError('');
        setListings((data as MarketListingRow[]).map(toMarketListing));
      }
      setLoaded(true);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, userId, isAdmin, reloadCount]);

  /** Uploads the new photos, in order. Returns every path, and the ones just uploaded (to undo if saving fails). */
  const uploadPhotos = async (photos: ListingPhoto[]) => {
    if (!userId) throw new Error('Please log in first.');
    const uploaded: string[] = [];
    try {
      const paths: string[] = [];
      for (const photo of photos) {
        if (photo.kind === 'saved') {
          paths.push(photo.path);
        } else {
          const path = await uploadListingPhoto(userId, photo.file);
          uploaded.push(path);
          paths.push(path);
        }
      }
      return { paths, uploaded };
    } catch (error) {
      void removeListingPhotos(uploaded);
      throw error;
    }
  };

  /** Saves a new item as an unpaid draft; it goes on the Market once its fee is paid. */
  const addListing = async (input: NewMarketListing, photos: ListingPhoto[]): Promise<MarketListing> => {
    const { paths, uploaded } = await uploadPhotos(photos);
    const result = await supabase.from(TABLE).insert(marketListingWrite(input, paths)).select().single();
    if (result.error) void removeListingPhotos(uploaded);
    const listing = toMarketListing(rowOf<MarketListingRow>(result));
    setListings((previous) => [listing, ...previous]);
    return listing;
  };

  /** Changes what an item says and its photos (free, even while it is live). Only its seller can. */
  const updateListing = async (id: string, input: NewMarketListing, photos: ListingPhoto[]) => {
    const before = listings.find((listing) => listing.id === id);
    const { paths, uploaded } = await uploadPhotos(photos);
    let rows: MarketListingRow[];
    try {
      rows = rowsOf<MarketListingRow>(await supabase.from(TABLE).update(marketListingWrite(input, paths)).eq('id', id).select());
      if (rows.length === 0) throw new Error('Only the seller can change this item.');
    } catch (error) {
      void removeListingPhotos(uploaded);
      throw error;
    }
    const updated = toMarketListing(rows[0]);
    setListings((previous) => previous.map((listing) => (listing.id === id ? updated : listing)));
    if (before) void removeListingPhotos(before.photos.filter((path) => !paths.includes(path)));
  };

  /** My Listings → Publish or List again, for free while the listing fee is off: see publish_free_post() in supabase/024_posting_fees.sql. */
  const publishFree = async (id: string) => {
    const { error } = await supabase.rpc('publish_free_post', { p_kind: 'listing', p_post: id });
    if (error) throw new Error(error.message);
    const rows = rowsOf<MarketListingRow>(await supabase.from(TABLE).select('*').eq('id', id));
    if (rows.length > 0) {
      const updated = toMarketListing(rows[0]);
      setListings((previous) => previous.map((listing) => (listing.id === id ? updated : listing)));
    }
  };

  /** Sold items leave the Market, and buyers still discussing them are told. */
  const setSold = async (id: string, sold: boolean) => {
    const rows = rowsOf<MarketListingRow>(await supabase.from(TABLE).update({ status: sold ? 'sold' : 'available' }).eq('id', id).select());
    if (rows.length === 0) throw new Error('Only the seller can change this item.');
    const updated = toMarketListing(rows[0]);
    setListings((previous) => previous.map((listing) => (listing.id === id ? updated : listing)));
  };

  const removeListing = async (id: string) => {
    const deleted = rowsOf<{ id: string; photos: string[] | null }>(await supabase.from(TABLE).delete().eq('id', id).select('id, photos'));
    if (deleted.length === 0) throw new Error('Only the seller, or an admin, can remove this item.');
    setListings((previous) => previous.filter((listing) => listing.id !== id));
    void removeListingPhotos(deleted[0].photos ?? []);
  };

  /** The seller's phone number, if they chose to show it. Only for logged-in members. */
  const getPhone = async (id: string): Promise<string | null> => {
    const { data, error } = await supabase.rpc('listing_phone', { p_listing: id });
    if (error) throw new Error(error.message);
    return (data as string | null) ?? null;
  };

  return {
    listings,
    loaded,
    notSetUp,
    loadError,
    reload: () => setReloadCount((count) => count + 1),
    addListing,
    updateListing,
    publishFree,
    setSold,
    removeListing,
    getPhone,
  };
}

export type MarketplaceApi = ReturnType<typeof useMarketplace>;
