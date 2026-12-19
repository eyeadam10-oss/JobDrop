import { useEffect, useState } from 'react';
import { MAX_BASKET_QUANTITY } from '@/features/shop/shopOptions';
import { removeShopPhotos, uploadShopPhoto } from '@/features/shop/shopPhotos';
import {
  NOT_SET_UP_CODES,
  rowOf,
  rowsOf,
  SHOP_ORDER_COLUMNS,
  SHOP_PRODUCT_COLUMNS,
  shopProductWrite,
  toShopOrder,
  toShopProduct,
  type ShopOrderRow,
  type ShopProductRow,
} from '@/lib/db';
import { startShopCheckout } from '@/lib/payments';
import { supabase } from '@/lib/supabase';
import type { BasketLine, Fulfilment, ListingPhoto, NewShopProduct, Profile, ShopOrder, ShopOrderStatus, ShopProduct } from '@/types';

const PRODUCTS = 'shop_products';
const BASKET_KEY = 'jobdrop-basket';

/** The basket saved on this device; anything unreadable is dropped. */
function readBasket(): BasketLine[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(BASKET_KEY) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (line): line is BasketLine =>
        typeof line === 'object' &&
        line !== null &&
        typeof (line as BasketLine).productId === 'string' &&
        Number.isInteger((line as BasketLine).quantity) &&
        (line as BasketLine).quantity >= 1 &&
        (line as BasketLine).quantity <= MAX_BASKET_QUANTITY,
    );
  } catch {
    return [];
  }
}

const clampQuantity = (quantity: number) => Math.min(MAX_BASKET_QUANTITY, Math.max(1, Math.round(quantity)));

/**
 * The JobDrop Shop: its products, the basket (kept on this device), the logged-in member's
 * paid orders (every paid order, for staff), and what staff can change.
 * Every change throws an Error with a readable message if it fails.
 */
export function useShop(profile: Profile | null, authReady: boolean) {
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** True until supabase/009_shop.sql has been run. */
  const [notSetUp, setNotSetUp] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [basket, setBasket] = useState<BasketLine[]>(readBasket);

  const userId = profile?.id ?? null;
  const isAdmin = profile?.isAdmin ?? false;

  // Keep the basket on this device, and in step with other tabs.
  useEffect(() => {
    try {
      window.localStorage.setItem(BASKET_KEY, JSON.stringify(basket));
    } catch {
      // Private browsing may block storage; the basket still works until the page closes.
    }
  }, [basket]);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === BASKET_KEY) setBasket(readBasket());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const load = async () => {
      const productResult = await supabase.from(PRODUCTS).select(SHOP_PRODUCT_COLUMNS).order('created_at', { ascending: false });
      // Only paid orders matter here: unpaid ones are baskets someone didn't finish paying for.
      const orderResult = userId
        ? await supabase.from('shop_orders').select(SHOP_ORDER_COLUMNS).not('paid_at', 'is', null).order('created_at', { ascending: false })
        : null;
      if (cancelled) return;

      const error = productResult.error ?? orderResult?.error ?? null;
      if (error) {
        if (NOT_SET_UP_CODES.has(error.code)) {
          setNotSetUp(true);
          setProducts([]);
          setOrders([]);
        } else {
          setLoadError(error.message);
        }
      } else {
        setNotSetUp(false);
        setLoadError('');
        const loadedProducts = (productResult.data as unknown as ShopProductRow[]).map(toShopProduct);
        setProducts(loadedProducts);
        // Products taken out of the Shop for good leave the basket too.
        const ids = new Set(loadedProducts.map((product) => product.id));
        setBasket((current) => {
          const kept = current.filter((line) => ids.has(line.productId));
          return kept.length === current.length ? current : kept;
        });
        setOrders(orderResult ? (orderResult.data as unknown as ShopOrderRow[]).map(toShopOrder) : []);
      }
      setLoaded(true);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authReady, userId, isAdmin, reloadCount]);

  const reload = () => setReloadCount((count) => count + 1);

  // ----- Basket -----

  const addToBasket = (productId: string, quantity: number) =>
    setBasket((current) => {
      const existing = current.find((line) => line.productId === productId);
      if (!existing) return [...current, { productId, quantity: clampQuantity(quantity) }];
      return current.map((line) => (line.productId === productId ? { ...line, quantity: clampQuantity(line.quantity + quantity) } : line));
    });

  const setBasketQuantity = (productId: string, quantity: number) =>
    setBasket((current) => current.map((line) => (line.productId === productId ? { ...line, quantity: clampQuantity(quantity) } : line)));

  const removeFromBasket = (productId: string) => setBasket((current) => current.filter((line) => line.productId !== productId));

  const clearBasket = () => setBasket([]);

  /** Sends the buyer to Stripe for everything in the basket that is still in the Shop. */
  const checkout = async (fulfilment: Fulfilment) => {
    const lines = basket.filter((line) => products.some((product) => product.id === line.productId));
    if (lines.length === 0) throw new Error('Your basket is empty.');
    await startShopCheckout(lines, fulfilment);
  };

  // ----- Staff: products -----

  /** Uploads the new photos, in order. Returns every path, and the ones just uploaded (to undo if saving fails). */
  const uploadPhotos = async (photos: ListingPhoto[]) => {
    const uploaded: string[] = [];
    try {
      const paths: string[] = [];
      for (const photo of photos) {
        if (photo.kind === 'saved') {
          paths.push(photo.path);
        } else {
          const path = await uploadShopPhoto(photo.file);
          uploaded.push(path);
          paths.push(path);
        }
      }
      return { paths, uploaded };
    } catch (error) {
      void removeShopPhotos(uploaded);
      throw error;
    }
  };

  /** Photos that past orders still show, so they are kept when a product changes or is removed. */
  const photosInOrders = () => new Set(orders.flatMap((order) => order.items.map((item) => item.photo).filter((photo): photo is string => photo !== null)));

  const addProduct = async (input: NewShopProduct, photos: ListingPhoto[]) => {
    const { paths, uploaded } = await uploadPhotos(photos);
    const result = await supabase.from(PRODUCTS).insert(shopProductWrite(input, paths)).select(SHOP_PRODUCT_COLUMNS).single();
    if (result.error) void removeShopPhotos(uploaded);
    const product = toShopProduct(rowOf<ShopProductRow>(result));
    setProducts((previous) => [product, ...previous]);
  };

  const updateProduct = async (id: string, input: NewShopProduct, photos: ListingPhoto[]) => {
    const before = products.find((product) => product.id === id);
    const { paths, uploaded } = await uploadPhotos(photos);
    let rows: ShopProductRow[];
    try {
      rows = rowsOf<ShopProductRow>(await supabase.from(PRODUCTS).update(shopProductWrite(input, paths)).eq('id', id).select(SHOP_PRODUCT_COLUMNS));
      if (rows.length === 0) throw new Error('Only JobDrop staff can change products.');
    } catch (error) {
      void removeShopPhotos(uploaded);
      throw error;
    }
    const updated = toShopProduct(rows[0]);
    setProducts((previous) => previous.map((product) => (product.id === id ? updated : product)));
    if (before) {
      const kept = photosInOrders();
      void removeShopPhotos(before.photos.filter((path) => !paths.includes(path) && !kept.has(path)));
    }
  };

  const setPublished = async (id: string, published: boolean) => {
    const rows = rowsOf<ShopProductRow>(await supabase.from(PRODUCTS).update({ published }).eq('id', id).select(SHOP_PRODUCT_COLUMNS));
    if (rows.length === 0) throw new Error('Only JobDrop staff can change products.');
    const updated = toShopProduct(rows[0]);
    setProducts((previous) => previous.map((product) => (product.id === id ? updated : product)));
  };

  const removeProduct = async (id: string) => {
    const deleted = rowsOf<{ id: string; photos: string[] | null }>(await supabase.from(PRODUCTS).delete().eq('id', id).select('id, photos'));
    if (deleted.length === 0) throw new Error('Only JobDrop staff can remove products.');
    setProducts((previous) => previous.filter((product) => product.id !== id));
    const kept = photosInOrders();
    void removeShopPhotos((deleted[0].photos ?? []).filter((path) => !kept.has(path)));
  };

  // ----- Staff: orders -----

  /** Moves an order along. Putting items back in stock only happens when it is cancelled or refunded. */
  const setOrderStatus = async (id: string, status: ShopOrderStatus, note: string, restock: boolean) => {
    const { error } = await supabase.rpc('shop_set_order_status', { p_order: id, p_status: status, p_note: note, p_restock: restock });
    if (error) throw new Error(error.message);
    reload();
  };

  return {
    products,
    orders,
    loaded,
    notSetUp,
    loadError,
    reload,
    basket,
    addToBasket,
    setBasketQuantity,
    removeFromBasket,
    clearBasket,
    checkout,
    addProduct,
    updateProduct,
    setPublished,
    removeProduct,
    setOrderStatus,
  };
}

export type ShopApi = ReturnType<typeof useShop>;
