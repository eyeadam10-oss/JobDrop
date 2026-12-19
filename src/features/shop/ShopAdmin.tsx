import { useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, ReceiptText, ShoppingBag, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormError } from '@/components/ui/Field';
import { Photo } from '@/components/ui/Photo';
import { Pill } from '@/components/ui/Pill';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { categoryIcon, CONDITION_LABELS } from '@/features/market/marketOptions';
import type { ShopApi } from '@/hooks/useShop';
import { cx, errorMessage, formatPrice } from '@/lib/utils';
import type { ShopOrder, ShopOrderStatus, ShopProduct } from '@/types';
import { OrderDestination, OrderHeading, OrderItems } from './OrderParts';
import ProductForm from './ProductForm';
import { deliveryText, ORDER_STATUS_META, orderNeedsAction } from './shopOptions';
import { shopPhotoUrl } from './shopPhotos';

const notSetUpNote = (
  <EmptyState icon={ShoppingBag} title="The Shop is not switched on yet" text="Run supabase/009_shop.sql in the Supabase SQL Editor to turn on the JobDrop Shop." />
);

// ---------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------

/** Admin Control → Shop products: add, edit, hide and remove what the Shop sells. */
export function ShopProductsHub({ shop }: { shop: ShopApi }) {
  /** 'new' while adding a product, a product's id while editing it. */
  const [editing, setEditing] = useState<string | null>(null);
  if (shop.notSetUp) return notSetUpNote;

  const products = shop.products;
  const editingProduct = products.find((product) => product.id === editing);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-600 dark:text-ink-300">
          {products.length === 0 ? 'Nothing in the Shop yet.' : `${products.length} products · ${products.filter((product) => product.published).length} shown in the Shop`}
        </p>
        {editing === null && (
          <button type="button" onClick={() => setEditing('new')} className={cx(primaryButtonClass, 'px-4 py-2 text-sm')}>
            <Plus className="h-4 w-4" /> Add a product
          </button>
        )}
      </div>

      {editing === 'new' && (
        <ProductForm
          onSubmit={async (input, photos) => {
            await shop.addProduct(input, photos);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      )}

      <ul className="space-y-3">
        {products.map((product) =>
          editingProduct?.id === product.id ? (
            <li key={product.id}>
              <ProductForm
                initial={product}
                onSubmit={async (input, photos) => {
                  await shop.updateProduct(product.id, input, photos);
                  setEditing(null);
                }}
                onCancel={() => setEditing(null)}
              />
            </li>
          ) : (
            <ProductRow key={product.id} product={product} shop={shop} onEdit={() => setEditing(product.id)} />
          ),
        )}
      </ul>
    </div>
  );
}

function ProductRow({ product, shop, onEdit }: { product: ShopProduct; shop: ShopApi; onEdit: () => void }) {
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const held = product.stock - product.available;

  return (
    <li className="rounded-2xl border border-ink-200 p-3 dark:border-ink-800">
      <div className="flex gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ink-100 dark:bg-ink-800">
          <Photo photo={{ src: shopPhotoUrl(product.photos[0] ?? ''), alt: product.title }} fallbackIcon={categoryIcon(product)} className="h-full w-full" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-bold text-ink-900 dark:text-white">{product.title}</p>
            <span
              className={cx(
                'rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1',
                !product.published ? ORDER_STATUS_META.cancelled.classes : product.stock === 0 ? ORDER_STATUS_META.paid.classes : ORDER_STATUS_META.completed.classes,
              )}
            >
              {!product.published ? 'Hidden' : product.stock === 0 ? 'Sold out' : 'In the Shop'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
            {formatPrice(product.price)} · {CONDITION_LABELS[product.condition]} · {deliveryText(product)}
            {product.collectionAvailable && product.deliveryPrice !== null ? ' · collection too' : ''}
          </p>
          <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
            <span className="font-semibold text-ink-700 dark:text-ink-200">{product.stock} in stock</span>
            {held > 0 && ` · ${held} held for someone paying now`}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onEdit} disabled={busy} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
          <Pencil className="h-3.5 w-3.5" /> Edit
        </button>
        <button type="button" onClick={() => void run(() => shop.setPublished(product.id, !product.published))} disabled={busy} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
          {product.published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />} {product.published ? 'Hide from the Shop' : 'Show in the Shop'}
        </button>
        {confirmRemove ? (
          <span className="flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-300">
            Remove for good? Past orders keep their details.
            <button type="button" onClick={() => void run(() => shop.removeProduct(product.id))} disabled={busy} className="rounded-md bg-red-600 px-2 py-1 text-white hover:bg-red-700">
              Yes, remove
            </button>
            <button type="button" onClick={() => setConfirmRemove(false)} className="rounded-md px-2 py-1 hover:bg-red-100 dark:hover:bg-red-500/15">
              Cancel
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmRemove(true)}
            disabled={busy}
            className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50 dark:text-red-400 dark:ring-red-500/30 dark:hover:bg-red-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" /> Remove
          </button>
        )}
      </div>
      <FormError message={error} className="mt-2" />
    </li>
  );
}

// ---------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------

type OrderFilter = 'todo' | 'sent' | 'all';

/** Admin Control → Shop orders: every paid order, with the buyer's address, and its progress. */
export function ShopOrdersHub({ shop }: { shop: ShopApi }) {
  const [filter, setFilter] = useState<OrderFilter>('todo');
  if (shop.notSetUp) return notSetUpNote;

  const orders = shop.orders;
  const shown = orders.filter((order) =>
    filter === 'todo' ? orderNeedsAction(order) : filter === 'sent' ? order.status === 'dispatched' || order.status === 'completed' : true,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Which orders">
        <Pill size="sm" active={filter === 'todo'} onClick={() => setFilter('todo')}>
          To do <span className="opacity-70">{orders.filter(orderNeedsAction).length}</span>
        </Pill>
        <Pill size="sm" active={filter === 'sent'} onClick={() => setFilter('sent')}>
          Sent or completed
        </Pill>
        <Pill size="sm" active={filter === 'all'} onClick={() => setFilter('all')}>
          All orders <span className="opacity-70">{orders.length}</span>
        </Pill>
      </div>
      <p className="text-xs text-ink-500 dark:text-ink-400">
        Stripe can also email you about every payment: in Stripe, open Settings, find Communication preferences and tick Successful payments.
      </p>

      {shown.length === 0 ? (
        <EmptyState icon={ReceiptText} title={filter === 'todo' ? 'Nothing to send right now' : 'No orders here yet'} text="Paid orders from the JobDrop Shop appear here." />
      ) : (
        <ul className="space-y-4">
          {shown.map((order) => (
            <li key={order.id} className="space-y-3 rounded-2xl border border-ink-200 p-4 dark:border-ink-800">
              <OrderHeading order={order} />
              <OrderItems order={order} />
              <OrderDestination order={order} showContact />
              <OrderStatusForm key={`${order.id}-${order.status}-${order.staffNote}`} order={order} shop={shop} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const STATUS_CHOICES: { value: ShopOrderStatus; label: string; for?: 'delivery' | 'collection' }[] = [
  { value: 'paid', label: 'Paid, not sent yet' },
  { value: 'dispatched', label: 'Sent', for: 'delivery' },
  { value: 'ready', label: 'Ready to collect', for: 'collection' },
  { value: 'completed', label: 'Completed (delivered or collected)' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'refunded', label: 'Refunded' },
];

function OrderStatusForm({ order, shop }: { order: ShopOrder; shop: ShopApi }) {
  const [status, setStatus] = useState<ShopOrderStatus>(order.status);
  const [note, setNote] = useState(order.staffNote);
  const [restock, setRestock] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const ending = (status === 'cancelled' || status === 'refunded') && order.status !== 'cancelled' && order.status !== 'refunded';
  const changed = status !== order.status || note.trim() !== order.staffNote;

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await shop.setOrderStatus(order.id, status, note, ending && restock);
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2 border-t border-ink-100 pt-3 dark:border-ink-800">
      <div className="grid gap-2 sm:grid-cols-[14rem_1fr]">
        <label className="text-xs font-semibold text-ink-700 dark:text-ink-300">
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value as ShopOrderStatus)} className={cx(inputClass, 'mt-1')}>
            {STATUS_CHOICES.filter((choice) => !choice.for || choice.for === order.fulfilment).map((choice) => (
              <option key={choice.value} value={choice.value}>
                {choice.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-ink-700 dark:text-ink-300">
          Staff note <span className="font-normal text-ink-400">(only staff see this)</span>
          <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={1000} placeholder="e.g. Royal Mail tracking number, collection time" className={cx(inputClass, 'mt-1')} />
        </label>
      </div>

      {status === 'refunded' && order.status !== 'refunded' && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          Refund the money in Stripe first: Payments → find this payment ({order.buyerEmail || `order ${order.orderNumber}`}) → Refund. Then save here.
        </p>
      )}
      {ending && (
        <label className="flex items-center gap-2 text-xs text-ink-700 dark:text-ink-300">
          <input type="checkbox" checked={restock} onChange={(event) => setRestock(event.target.checked)} className="accent-accent-600" />
          Put the items back in stock
        </label>
      )}

      <FormError message={error} />
      <button type="button" onClick={() => void save()} disabled={busy || !changed} className={cx(primaryButtonClass, 'px-4 py-2 text-xs disabled:opacity-50')}>
        {busy ? 'Saving…' : 'Save'}
      </button>
    </div>
  );
}
