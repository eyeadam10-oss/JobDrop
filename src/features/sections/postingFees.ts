// Whether posting a Job Advert or a Marketplace item costs money right now (supabase/024_posting_fees.sql).
// The team switches each fee on or off in Admin Control → Staff → Posting fees. While a fee is off,
// a new post goes live straight away and drafts can be published for free.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { NOT_SET_UP_CODES } from '@/lib/db';
import { POSTING_FEES, type PostingFee } from '@/lib/listing';
import { supabase } from '@/lib/supabase';
import type { PostKind } from '@/types';

/** The kinds of post whose fee can be switched off. Quick jobs are always free. */
export type ChargeableKind = Exclude<PostKind, 'quick'>;

/** The switches in Admin Control → Staff → Posting fees. */
export const CHARGEABLE_POSTS: { kind: ChargeableKind; name: string; includes: string }[] = [
  { kind: 'advert', name: 'Job Adverts', includes: `${POSTING_FEES.advert.price} per advert, live ${POSTING_FEES.advert.duration}.` },
  { kind: 'listing', name: 'Marketplace items', includes: `${POSTING_FEES.listing.price} per item, listed ${POSTING_FEES.listing.duration}.` },
];

export interface FeeSwitch {
  charged: boolean;
  updatedAt: string | null;
}

export interface PostingFeesApi {
  /** What posting each kind costs right now: POSTING_FEES, with a switched-off fee shown as Free. */
  fees: Record<PostKind, PostingFee>;
  switches: Record<ChargeableKind, FeeSwitch>;
  /** False until the switches have been read once (a saved copy is used meanwhile). */
  loaded: boolean;
  /** supabase/024_posting_fees.sql has not been run yet: both fees are charged, as before. */
  notSetUp: boolean;
  /** Admin only: turns a fee on or off. Throws a message to show if it fails. */
  setCharged: (kind: ChargeableKind, charged: boolean) => Promise<void>;
}

const CACHE_KEY = 'jobdrop.posting-fees';
const KINDS: ChargeableKind[] = ['advert', 'listing'];
const isChargeable = (kind: string): kind is ChargeableKind => (KINDS as string[]).includes(kind);

const allCharged = (charged: boolean | ((kind: ChargeableKind) => boolean)): Record<ChargeableKind, FeeSwitch> =>
  Object.fromEntries(KINDS.map((kind) => [kind, { charged: typeof charged === 'function' ? charged(kind) : charged, updatedAt: null }])) as Record<
    ChargeableKind,
    FeeSwitch
  >;

/** Before the database setup, and for a kind without a row: charged, as the table's default says. */
const CHARGED = allCharged(true);

/** The fee for each kind, given the switches. */
export function feesFor(switches: Record<ChargeableKind, FeeSwitch>): Record<PostKind, PostingFee> {
  const free = (fee: PostingFee): PostingFee => ({ ...fee, price: 'Free', free: true });
  return {
    quick: POSTING_FEES.quick,
    advert: switches.advert.charged ? POSTING_FEES.advert : free(POSTING_FEES.advert),
    listing: switches.listing.charged ? POSTING_FEES.listing : free(POSTING_FEES.listing),
  };
}

function readCache(): Record<ChargeableKind, FeeSwitch> | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? 'null') as Partial<Record<ChargeableKind, boolean>> | null;
    if (!saved || typeof saved !== 'object') return null;
    return allCharged((kind) => saved[kind] !== false);
  } catch {
    return null;
  }
}

function writeCache(switches: Record<ChargeableKind, FeeSwitch>): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(KINDS.map((kind) => [kind, switches[kind].charged]))));
  } catch {
    // No storage: the switches are simply read again next time.
  }
}

interface PostingFeeRow {
  kind: string;
  charged: boolean;
  updated_at: string;
}

/** Reads the switches once when the site opens. App.tsx shares the result through PostingFeesContext. */
export function usePostingFeesData(): PostingFeesApi {
  const [switches, setSwitches] = useState<Record<ChargeableKind, FeeSwitch>>(() => readCache() ?? CHARGED);
  const [loaded, setLoaded] = useState(false);
  const [notSetUp, setNotSetUp] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('posting_fees')
      .select('kind, charged, updated_at')
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          if (NOT_SET_UP_CODES.has(error.code)) {
            setNotSetUp(true);
            setSwitches(CHARGED);
          }
          // Any other failure keeps the saved copy until the next visit. The database decides either way.
        } else {
          const next: Record<ChargeableKind, FeeSwitch> = { ...CHARGED };
          for (const row of (data ?? []) as PostingFeeRow[]) {
            if (isChargeable(row.kind)) next[row.kind] = { charged: row.charged, updatedAt: row.updated_at };
          }
          setSwitches(next);
          writeCache(next);
        }
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setCharged = useCallback(async (kind: ChargeableKind, charged: boolean) => {
    const { error } = await supabase.rpc('set_posting_fee', { p_kind: kind, p_charged: charged });
    if (error) {
      if (NOT_SET_UP_CODES.has(error.code)) throw new Error('The fee switches are not set up yet: run supabase/024_posting_fees.sql in Supabase first.');
      throw new Error(error.message);
    }
    setSwitches((current) => {
      const next = { ...current, [kind]: { charged, updatedAt: new Date().toISOString() } };
      writeCache(next);
      return next;
    });
  }, []);

  const fees = useMemo(() => feesFor(switches), [switches]);
  return { fees, switches, loaded, notSetUp, setCharged };
}

/**
 * Whether a post may have been paid for, so removing it should say fees aren't refunded automatically:
 * always while its fee is charged; while it is free, only if the post was published before the fee was switched off.
 */
export function mayHavePaid(api: PostingFeesApi, kind: ChargeableKind, paidAt: string | null): boolean {
  if (paidAt === null) return false;
  const fee = api.switches[kind];
  if (fee.charged || fee.updatedAt === null) return true;
  return new Date(paidAt).getTime() < new Date(fee.updatedAt).getTime();
}

export const PostingFeesContext = createContext<PostingFeesApi>({
  fees: POSTING_FEES,
  switches: CHARGED,
  loaded: true,
  notSetUp: false,
  setCharged: async () => undefined,
});

/** What posting costs right now, from App.tsx. */
export const usePostingFees = () => useContext(PostingFeesContext);
