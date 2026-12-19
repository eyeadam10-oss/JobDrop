// Words, prices and basket sums for the JobDrop Shop. The database works out the real
// price of every order again (supabase/009_shop.sql), so these are only for showing.
import { formatPrice } from '@/lib/utils';
import type { BasketLine, Fulfilment, ShopOrder, ShopOrderStatus, ShopProduct } from '@/types';

export const SHOP_DESCRIPTION =
  'New and used work gear sold by JobDrop itself: tools, workwear, equipment and work vehicles. Add what you need to your basket and pay securely by card.';

export const SHOP_RULES_TITLE = 'Buying from the JobDrop Shop';

export const SHOP_RULES = [
  'JobDrop is the seller of everything in the Shop. Prices are in pounds and include VAT where it applies.',
  'You pay by card on Stripe’s secure page. JobDrop never sees your card details.',
  'Delivery is to UK addresses only. You pay one delivery charge per order: the highest delivery price of the items in your basket.',
  'Collection is free when every item in your basket can be collected. We’ll contact you to arrange a time.',
  'Changed your mind? You can cancel within 14 days of receiving your order. Email jobdrop.work@gmail.com, then send the item back within 14 days. You pay the return postage.',
  'We refund you within 14 days of getting the item back (or proof you sent it), including the standard delivery charge you paid.',
  'Faulty, damaged or not as described? Email us within 30 days of receiving it for a full refund, and we’ll pay the return postage.',
  'Used items are described honestly with photos. Normal wear that is shown or described is not a fault.',
  'The 14-day change-of-mind right is for personal buyers. Section 8 of the Terms and Conditions has the full details.',
];

/** The most of one product that can go in the basket at once. Keep in step with supabase/009_shop.sql. */
export const MAX_BASKET_QUANTITY = 100;
export const MAX_PRODUCT_PRICE = 1_000_000;
export const MAX_DELIVERY_PRICE = 10_000;

export const penceOf = (pounds: number) => Math.round(pounds * 100);
export const formatPence = (pence: number) => formatPrice(pence / 100);

/** e.g. "Free delivery", "Delivery £4.99" or "Collection only". */
export function deliveryText(product: Pick<ShopProduct, 'deliveryPrice'>): string {
  if (product.deliveryPrice === null) return 'Collection only';
  return product.deliveryPrice === 0 ? 'Free delivery' : `Delivery ${formatPrice(product.deliveryPrice)}`;
}

/** Why a basket line can't be bought as it is, or '' if it can. */
export function basketProblem(product: ShopProduct, quantity: number): string {
  if (!product.published) return 'No longer in the Shop';
  if (product.available === 0) return 'Sold out';
  if (quantity > product.available) return `Only ${product.available} left`;
  return '';
}

export interface BasketRow {
  product: ShopProduct;
  quantity: number;
  /** '' when this line can be bought. */
  problem: string;
}

export interface BasketSummary {
  rows: BasketRow[];
  /** Number of things in the basket, counting quantities. */
  itemCount: number;
  itemsPence: number;
  /** Every item can be delivered / collected. */
  canDeliver: boolean;
  canCollect: boolean;
  /** One delivery charge per order: the highest delivery price in the basket. */
  deliveryPence: number;
  /** Nothing in the basket needs fixing before paying. */
  ready: boolean;
}

/** Matches the basket with the Shop's products. Lines whose product has gone completely are left out. */
export function summariseBasket(lines: BasketLine[], products: ShopProduct[]): BasketSummary {
  const rows = lines.flatMap((line): BasketRow[] => {
    const product = products.find((candidate) => candidate.id === line.productId);
    return product ? [{ product, quantity: line.quantity, problem: basketProblem(product, line.quantity) }] : [];
  });
  return {
    rows,
    itemCount: rows.reduce((sum, row) => sum + row.quantity, 0),
    itemsPence: rows.reduce((sum, row) => sum + penceOf(row.product.price) * row.quantity, 0),
    canDeliver: rows.every((row) => row.product.deliveryPrice !== null),
    canCollect: rows.every((row) => row.product.collectionAvailable),
    deliveryPence: rows.reduce((highest, row) => Math.max(highest, penceOf(row.product.deliveryPrice ?? 0)), 0),
    ready: rows.length > 0 && rows.every((row) => row.problem === ''),
  };
}

const NEUTRAL = 'bg-ink-100 text-ink-600 ring-ink-200 dark:bg-ink-800 dark:text-ink-400 dark:ring-ink-700';
const GOLD = 'bg-accent-100 text-accent-800 ring-accent-200 dark:bg-accent-500/15 dark:text-accent-300 dark:ring-accent-500/30';
const GREEN = 'bg-emerald-100 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30';
const BLUE = 'bg-sky-100 text-sky-800 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30';

export const ORDER_STATUS_META: Record<ShopOrderStatus, { label: string; classes: string }> = {
  pending: { label: 'Waiting for payment', classes: NEUTRAL },
  paid: { label: 'Paid', classes: GOLD },
  dispatched: { label: 'Sent', classes: BLUE },
  ready: { label: 'Ready to collect', classes: BLUE },
  completed: { label: 'Completed', classes: GREEN },
  cancelled: { label: 'Cancelled', classes: NEUTRAL },
  refunded: { label: 'Refunded', classes: NEUTRAL },
};

/** What the buyer is told about where their order is up to. */
export function orderStatusHelp(order: Pick<ShopOrder, 'status' | 'fulfilment'>): string {
  switch (order.status) {
    case 'pending':
      return 'This order has not been paid for.';
    case 'paid':
      return order.fulfilment === 'delivery'
        ? "Thanks for your order. We're getting it ready to send."
        : "Thanks for your order. We'll contact you to arrange collection.";
    case 'dispatched':
      return 'Your order is on its way.';
    case 'ready':
      return 'Your order is ready to collect. We’ve sent you the details by email or phone.';
    case 'completed':
      return order.fulfilment === 'delivery' ? 'Your order has been delivered.' : 'Your order has been collected.';
    case 'cancelled':
      return 'This order was cancelled.';
    case 'refunded':
      return 'This order was refunded to your card. Refunds can take 5 to 10 working days to show.';
  }
}

export const FULFILMENT_LABELS: Record<Fulfilment, string> = { delivery: 'Delivery', collection: 'Collection' };

/** Orders that need something done by staff: paid and not sent yet, or waiting to be collected. */
export const orderNeedsAction = (order: Pick<ShopOrder, 'status'>) => order.status === 'paid' || order.status === 'ready';
