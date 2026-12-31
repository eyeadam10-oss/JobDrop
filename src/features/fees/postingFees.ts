// Whether posting a Job Advert or a Marketplace item costs money right now (the switches in
// supabase/024_posting_fees.sql), what it costs, any sale, the bundles on offer, and the bundle posts the
// logged-in member has left (supabase/025_posting_prices_and_bundles.sql). The team changes all of it in
// Admin Control → Payments → Posting fees. JobDrop's server and database read the same switches and prices
// when someone posts or pays, so what the site shows here is only for showing.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { NOT_SET_UP_CODES } from '@/lib/db';
import { supabase } from '@/lib/supabase';

/** The posts that cost something. Quick Jobs are free. */
export type PaidKind = 'advert' | 'listing';
export const PAID_KINDS: PaidKind[] = ['advert', 'listing'];

/** e.g. "10 Marketplace items", "1 Job Advert". */
export function postsText(kind: PaidKind, count: number): string {
  const [one, many] = kind === 'advert' ? ['Job Advert', 'Job Adverts'] : ['Marketplace item', 'Marketplace items'];
  return `${count} ${count === 1 ? one : many}`;
}

/** 50 → "50p", 100 → "£1", 250 → "£2.50". */
export function formatPence(pence: number): string {
  if (pence < 100) return `${pence}p`;
  return pence % 100 === 0 ? `£${(pence / 100).toLocaleString('en-GB')}` : `£${(pence / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** A sale's last day, e.g. "31 January" (with the year if it isn't this year). */
export function saleEndText(iso: string): string {
  const date = new Date(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
}

/** One switch in posting_fees: whether this kind of post costs money right now. */
export interface FeeSwitch {
  charged: boolean;
  updatedAt: string | null;
}

/** One row of posting_prices. */
export interface FeeSetting {
  pricePence: number;
  /** Null: no sale. */
  salePence: number | null;
  /** Null: the sale (if any) lasts until the team stops it. */
  saleEndsAt: string | null;
  updatedAt: string | null;
}

/** What a kind of post costs right now. */
export interface Fee {
  /** The team has switched this fee off: posting is free (price "Free", pence 0, no sale, no bundles). */
  free: boolean;
  pence: number;
  /** The normal price, shown crossed out during a sale. */
  regularPence: number;
  onSale: boolean;
  /** When the sale ends; null if there is no sale or it has no end date. */
  saleEndsAt: string | null;
  /** e.g. "£1" or "50p"; "Free" while the fee is switched off. */
  price: string;
  /** The normal price when the fee is charged, e.g. "£1". */
  regularPrice: string;
}

export interface Bundle {
  id: string;
  kind: PaidKind;
  posts: number;
  pricePence: number;
  /** False: hidden from members (only the team sees it). */
  active: boolean;
}

/** What a bundle saves against buying its posts one by one at the normal price, in whole %; 0 if nothing. */
export function bundleSaving(bundle: Pick<Bundle, 'posts' | 'pricePence'>, regularPence: number): number {
  const full = bundle.posts * regularPence;
  return full > bundle.pricePence ? Math.floor(((full - bundle.pricePence) / full) * 100) : 0;
}

/** "sale price until 31 January", or "sale price" when the sale has no end date. */
export const saleText = (fee: Fee) => `sale price${fee.saleEndsAt ? ` until ${saleEndText(fee.saleEndsAt)}` : ''}`;

/** "You have 3 Marketplace items left in your bundle." (or none left). */
export const bundleLeftText = (kind: PaidKind, left: number) =>
  left > 0 ? `You have ${postsText(kind, left)} left in your bundle.` : `That was the last ${kind === 'advert' ? 'Job Advert' : 'Marketplace item'} in your bundle.`;

/** A bundle's price per post, e.g. "50p each". */
export const perPostText = (bundle: Pick<Bundle, 'posts' | 'pricePence'>) => `${formatPence(Math.round(bundle.pricePence / bundle.posts))} each`;

/** Today's prices, used until the real ones are read (or if supabase/025_posting_prices_and_bundles.sql hasn't been run). */
const STANDARD: Record<PaidKind, FeeSetting> = {
  advert: { pricePence: 500, salePence: null, saleEndsAt: null, updatedAt: null },
  listing: { pricePence: 100, salePence: null, saleEndsAt: null, updatedAt: null },
};

/** Before the switches are read, and for a kind without one: charged, as the database says for a missing switch. */
const CHARGED: Record<PaidKind, FeeSwitch> = { advert: { charged: true, updatedAt: null }, listing: { charged: true, updatedAt: null } };

/** What a post costs with this setting while its fee is charged, or Free while the fee is switched off. */
export function feeFrom(setting: FeeSetting, charged = true, now = Date.now()): Fee {
  if (!charged) {
    return { free: true, pence: 0, regularPence: setting.pricePence, onSale: false, saleEndsAt: null, price: "Free", regularPrice: formatPence(setting.pricePence) };
  }
  const onSale = setting.salePence !== null && (setting.saleEndsAt === null || new Date(setting.saleEndsAt).getTime() > now);
  const pence = onSale && setting.salePence !== null ? setting.salePence : setting.pricePence;
  return {
    free: false,
    pence,
    regularPence: setting.pricePence,
    onSale,
    saleEndsAt: onSale ? setting.saleEndsAt : null,
    price: formatPence(pence),
    regularPrice: formatPence(setting.pricePence),
  };
}

export interface BundleSave {
  /** Null: a new bundle. */
  id: string | null;
  kind: PaidKind;
  posts: number;
  pricePence: number;
  active: boolean;
}

export interface PostingFeesApi {
  /** What a kind of post costs right now: Free while its fee is switched off, the sale price during a sale. */
  fee: (kind: PaidKind) => Fee;
  /** Whether each fee is switched on (charged) or off (free). */
  switches: Record<PaidKind, FeeSwitch>;
  /** The prices and sales set for when a fee is charged. */
  settings: Record<PaidKind, FeeSetting>;
  /** The bundles this visitor can see: those on offer, and for the team the hidden ones too. */
  bundles: Bundle[];
  /** The logged-in member's bundle posts left, per kind; 0 when logged out. */
  credits: Record<PaidKind, number>;
  /** False until the prices have been read once (a saved copy is used meanwhile). */
  loaded: boolean;
  /** supabase/025_posting_prices_and_bundles.sql has not been run yet: the standard prices apply and there are no bundles. */
  notSetUp: boolean;
  /** supabase/024_posting_fees.sql has not been run yet: both fees are charged and can't be switched off. */
  switchesNotSetUp: boolean;
  reload: () => Promise<void>;
  /** Publishes one of the member's own drafts with a bundle post. Resolves to how many they have left; throws a message to show. */
  publishWithBundle: (kind: PaidKind, postId: string) => Promise<number>;
  /** Team only. Each throws a message to show if it fails. */
  setCharged: (kind: PaidKind, charged: boolean) => Promise<void>;
  savePrice: (kind: PaidKind, pricePence: number, salePence: number | null, saleEndsAt: string | null) => Promise<void>;
  saveBundle: (bundle: BundleSave) => Promise<void>;
  removeBundle: (id: string) => Promise<void>;
}

/** The saved copy. The switches alone were saved under OLD_CACHE_KEY before the prices could be changed. */
const CACHE_KEY = 'jobdrop.posting-fees-2';
const OLD_CACHE_KEY = 'jobdrop.posting-fees';
const NO_CREDITS: Record<PaidKind, number> = { advert: 0, listing: 0 };

interface Cached {
  /** Charged or not, per kind. */
  charged: Record<PaidKind, boolean>;
  settings: Record<PaidKind, FeeSetting>;
  bundles: Bundle[];
}

const switchesFrom = (charged: Partial<Record<PaidKind, unknown>>): Record<PaidKind, FeeSwitch> => ({
  advert: { charged: charged.advert !== false, updatedAt: null },
  listing: { charged: charged.listing !== false, updatedAt: null },
});

function readCache(): { switches: Record<PaidKind, FeeSwitch>; settings: Record<PaidKind, FeeSetting> | null; bundles: Bundle[] } | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? 'null') as Cached | null;
    if (saved && typeof saved === 'object' && saved.charged && saved.settings?.advert && saved.settings?.listing && Array.isArray(saved.bundles)) {
      // Hidden bundles never come from a saved copy: they are for the team only.
      return { switches: switchesFrom(saved.charged), settings: saved.settings, bundles: saved.bundles.filter((bundle) => bundle.active) };
    }
    const old = JSON.parse(window.localStorage.getItem(OLD_CACHE_KEY) ?? 'null') as Partial<Record<PaidKind, boolean>> | null;
    return old && typeof old === 'object' ? { switches: switchesFrom(old), settings: null, bundles: [] } : null;
  } catch {
    return null;
  }
}

function writeCache(cached: Cached): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ ...cached, bundles: cached.bundles.filter((bundle) => bundle.active) }));
    window.localStorage.removeItem(OLD_CACHE_KEY);
  } catch {
    // No storage: the prices are simply read again next time.
  }
}

interface SwitchRow {
  kind: string;
  charged: boolean;
  updated_at: string;
}

interface PriceRow {
  kind: string;
  price_pence: number;
  sale_pence: number | null;
  sale_ends_at: string | null;
  updated_at: string;
}

interface BundleRow {
  id: string;
  kind: string;
  posts: number;
  price_pence: number;
  active: boolean;
}

const isPaidKind = (value: string): value is PaidKind => value === 'advert' || value === 'listing';

const messageFor = (error: { code?: string; message: string }, file = '025_posting_prices_and_bundles.sql') =>
  NOT_SET_UP_CODES.has(error.code ?? '') ? `Posting fees are not set up yet: run supabase/${file} in Supabase first.` : error.message;

/** Reads the switches, prices and bundles when the site opens, and the member's bundle posts whenever who is logged in changes. */
export function usePostingFeesData(userId: string | null): PostingFeesApi {
  const [cached] = useState(readCache);
  const [switches, setSwitches] = useState<Record<PaidKind, FeeSwitch>>(cached?.switches ?? CHARGED);
  const [settings, setSettings] = useState<Record<PaidKind, FeeSetting>>(cached?.settings ?? STANDARD);
  const [bundles, setBundles] = useState<Bundle[]>(cached?.bundles ?? []);
  const [credits, setCredits] = useState<Record<PaidKind, number>>(NO_CREDITS);
  const [loaded, setLoaded] = useState(false);
  const [notSetUp, setNotSetUp] = useState(false);
  const [switchesNotSetUp, setSwitchesNotSetUp] = useState(false);
  /** The switches last known, for the saved copy when they can't be read this time. */
  const switchesRef = useRef(switches);

  const loadPrices = useCallback(async () => {
    const [fees, prices, offers] = await Promise.all([
      supabase.from('posting_fees').select('kind, charged, updated_at'),
      supabase.from('posting_prices').select('kind, price_pence, sale_pence, sale_ends_at, updated_at'),
      supabase.from('posting_bundles').select('id, kind, posts, price_pence, active').order('posts'),
    ]);
    // The switches: a missing table (024 not run) means both fees are charged; any other failure keeps the saved copy.
    let nextSwitches = switchesRef.current;
    if (fees.error) {
      if (NOT_SET_UP_CODES.has(fees.error.code)) {
        setSwitchesNotSetUp(true);
        nextSwitches = CHARGED;
        setSwitches(CHARGED);
      }
    } else {
      nextSwitches = { ...CHARGED };
      for (const row of (fees.data ?? []) as SwitchRow[]) if (isPaidKind(row.kind)) nextSwitches[row.kind] = { charged: row.charged, updatedAt: row.updated_at };
      setSwitchesNotSetUp(false);
      setSwitches(nextSwitches);
    }
    switchesRef.current = nextSwitches;
    if (prices.error || offers.error) {
      const error = prices.error ?? offers.error;
      if (error && NOT_SET_UP_CODES.has(error.code)) {
        setNotSetUp(true);
        setSettings(STANDARD);
        setBundles([]);
      }
      // Any other failure keeps the saved copy until the next visit.
      setLoaded(true);
      return;
    }
    const nextSettings = { ...STANDARD };
    for (const row of (prices.data ?? []) as PriceRow[]) {
      if (isPaidKind(row.kind)) {
        nextSettings[row.kind] = { pricePence: row.price_pence, salePence: row.sale_pence, saleEndsAt: row.sale_ends_at, updatedAt: row.updated_at };
      }
    }
    const nextBundles = ((offers.data ?? []) as BundleRow[])
      .filter((row) => isPaidKind(row.kind))
      .map((row) => ({ id: row.id, kind: row.kind as PaidKind, posts: row.posts, pricePence: row.price_pence, active: row.active }));
    setNotSetUp(false);
    setSettings(nextSettings);
    setBundles(nextBundles);
    writeCache({ charged: { advert: nextSwitches.advert.charged, listing: nextSwitches.listing.charged }, settings: nextSettings, bundles: nextBundles });
    setLoaded(true);
  }, []);

  const loadCredits = useCallback(async () => {
    if (!userId) {
      setCredits(NO_CREDITS);
      return;
    }
    const { data, error } = await supabase.from('posting_credits').select('kind, credits').eq('user_id', userId);
    if (error) return; // Not set up yet, or offline: no bundle posts are shown.
    const next = { ...NO_CREDITS };
    for (const row of (data ?? []) as { kind: string; credits: number }[]) if (isPaidKind(row.kind)) next[row.kind] = row.credits;
    setCredits(next);
  }, [userId]);

  useEffect(() => {
    void loadPrices();
  }, [loadPrices]);

  useEffect(() => {
    void loadCredits();
  }, [loadCredits]);

  const reload = useCallback(async () => {
    await Promise.all([loadPrices(), loadCredits()]);
  }, [loadPrices, loadCredits]);

  const fee = useCallback((kind: PaidKind) => feeFrom(settings[kind], switches[kind].charged), [settings, switches]);

  const publishWithBundle = useCallback(async (kind: PaidKind, postId: string) => {
    const { data, error } = await supabase.rpc('publish_with_bundle', { p_kind: kind, p_post: postId });
    if (error) throw new Error(messageFor(error));
    const left = typeof data === 'number' ? data : 0;
    setCredits((current) => ({ ...current, [kind]: left }));
    return left;
  }, []);

  const setCharged = useCallback(
    async (kind: PaidKind, charged: boolean) => {
      const { error } = await supabase.rpc('set_posting_fee', { p_kind: kind, p_charged: charged });
      if (error) throw new Error(messageFor(error, '024_posting_fees.sql'));
      await loadPrices();
    },
    [loadPrices],
  );

  const savePrice = useCallback(
    async (kind: PaidKind, pricePence: number, salePence: number | null, saleEndsAt: string | null) => {
      const { error } = await supabase.rpc('set_posting_price', {
        p_kind: kind,
        p_price_pence: pricePence,
        p_sale_pence: salePence,
        p_sale_ends_at: salePence === null ? null : saleEndsAt,
      });
      if (error) throw new Error(messageFor(error));
      await loadPrices();
    },
    [loadPrices],
  );

  const saveBundle = useCallback(
    async (bundle: BundleSave) => {
      const { error } = await supabase.rpc('save_posting_bundle', {
        p_id: bundle.id,
        p_kind: bundle.kind,
        p_posts: bundle.posts,
        p_price_pence: bundle.pricePence,
        p_active: bundle.active,
      });
      if (error) throw new Error(messageFor(error));
      await loadPrices();
    },
    [loadPrices],
  );

  const removeBundle = useCallback(
    async (id: string) => {
      const { error } = await supabase.rpc('remove_posting_bundle', { p_id: id });
      if (error) throw new Error(messageFor(error));
      await loadPrices();
    },
    [loadPrices],
  );

  return { fee, switches, settings, bundles, credits, loaded, notSetUp, switchesNotSetUp, reload, publishWithBundle, setCharged, savePrice, saveBundle, removeBundle };
}

const notReady = async () => {
  throw new Error('Posting fees are still loading. Please try again in a moment.');
};

/**
 * Whether a post may have been paid for, so removing it should say fees aren't refunded automatically:
 * always while its fee is charged; while it is free, only if it was published before the fee was switched off.
 */
export function mayHavePaid(api: PostingFeesApi, kind: PaidKind, paidAt: string | null): boolean {
  if (paidAt === null) return false;
  const fee = api.switches[kind];
  if (fee.charged || fee.updatedAt === null) return true;
  return new Date(paidAt).getTime() < new Date(fee.updatedAt).getTime();
}

export const PostingFeesContext = createContext<PostingFeesApi>({
  fee: (kind) => feeFrom(STANDARD[kind]),
  switches: CHARGED,
  settings: STANDARD,
  bundles: [],
  credits: NO_CREDITS,
  loaded: false,
  notSetUp: false,
  switchesNotSetUp: false,
  reload: async () => undefined,
  publishWithBundle: notReady,
  setCharged: notReady,
  savePrice: notReady,
  saveBundle: notReady,
  removeBundle: notReady,
});

/** Whether posting costs money, the prices, sales, bundles and the member's bundle posts, from App.tsx. */
export const usePostingFees = () => useContext(PostingFeesContext);
