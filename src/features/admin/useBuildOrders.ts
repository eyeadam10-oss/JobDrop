// Admin Control: JobDrop Build orders and personal offers (supabase/017_build_products.sql).
import { useCallback, useEffect, useState } from 'react';
import { OFFER_COLUMNS, ORDER_COLUMNS, toBuildOffer, toBuildOrders, type BuildOfferRow, type BuildOrderRow } from '@/features/build/buildData';
import { NOT_SET_UP_CODES, rowsOf } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { errorMessage } from '@/lib/utils';
import type { BuildOffer, BuildOrder, BuildOrderStatus } from '@/types';

export interface NewBuildOffer {
  requestId: string;
  productId: string | null;
  title: string;
  details: string;
  pricePence: number;
  /** How many days the price is valid for. */
  days: number;
}

/** Paid JobDrop Build orders and every personal offer, for the JobDrop team. */
export function useBuildOrdersAdmin() {
  const [orders, setOrders] = useState<BuildOrder[]>([]);
  const [offers, setOffers] = useState<BuildOffer[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');

  const reload = useCallback(async () => {
    const [orderResult, offerResult] = await Promise.all([
      supabase.from('build_orders').select(ORDER_COLUMNS).not('paid_at', 'is', null).order('paid_at', { ascending: false }).limit(500),
      supabase.from('build_offers').select(OFFER_COLUMNS).order('created_at', { ascending: false }).limit(500),
    ]);
    const missing = [orderResult.error, offerResult.error].some((error) => error && NOT_SET_UP_CODES.has(error.code));
    if (missing) {
      setNotSetUp(true);
    } else {
      try {
        setOrders(toBuildOrders(rowsOf<BuildOrderRow>(orderResult)));
        setOffers(rowsOf<BuildOfferRow>(offerResult).map(toBuildOffer));
        setLoadError('');
      } catch (error) {
        setLoadError(errorMessage(error));
      }
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const updateOrder = async (id: string, status: BuildOrderStatus, note: string) => {
    const { error } = await supabase.rpc('build_order_update', { p_order: id, p_status: status, p_note: note });
    if (error) throw new Error(error.message);
    setOrders((current) => current.map((order) => (order.id === id ? { ...order, status, staffNote: note } : order)));
  };

  const createOffer = async (input: NewBuildOffer): Promise<BuildOffer> => {
    const expires = new Date(Date.now() + input.days * 24 * 60 * 60 * 1000).toISOString();
    const rows = rowsOf<BuildOfferRow>(
      await supabase
        .from('build_offers')
        .insert({
          request_id: input.requestId,
          product_id: input.productId,
          title: input.title,
          details: input.details,
          price_pence: input.pricePence,
          expires_at: expires,
        })
        .select(OFFER_COLUMNS),
    );
    if (rows.length === 0) throw new Error('Only the JobDrop team can make offers.');
    const offer = toBuildOffer(rows[0]);
    setOffers((current) => [offer, ...current]);
    return offer;
  };

  const withdrawOffer = async (id: string) => {
    const rows = rowsOf<BuildOfferRow>(await supabase.from('build_offers').update({ status: 'withdrawn' }).eq('id', id).select(OFFER_COLUMNS));
    if (rows.length === 0) throw new Error('This offer could not be withdrawn. It may have just been paid: reload the page.');
    const updated = toBuildOffer(rows[0]);
    setOffers((current) => current.map((offer) => (offer.id === id ? updated : offer)));
  };

  return { orders, offers, loaded, notSetUp, loadError, reload, updateOrder, createOffer, withdrawOffer };
}

export type BuildOrdersAdminApi = ReturnType<typeof useBuildOrdersAdmin>;
