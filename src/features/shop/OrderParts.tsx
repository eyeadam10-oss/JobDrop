import { Mail, MapPin, PackageCheck, Phone } from 'lucide-react';
import { Photo } from '@/components/ui/Photo';
import { formatLongDate } from '@/lib/listing';
import { cx } from '@/lib/utils';
import type { ShopOrder } from '@/types';
import { formatPence, ORDER_STATUS_META } from './shopOptions';
import { shopPhotoUrl } from './shopPhotos';

/** "Order 1001 · 19 December 2026" with its status. */
export function OrderHeading({ order }: { order: ShopOrder }) {
  const meta = ORDER_STATUS_META[order.status];
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm font-bold text-ink-900 dark:text-white">
        Order {order.orderNumber}
        <span className="font-normal text-ink-500 dark:text-ink-400"> · {formatLongDate(order.paidAt ?? order.createdAt)}</span>
      </p>
      <span className={cx('rounded-full px-2.5 py-1 text-xs font-semibold ring-1', meta.classes)}>{meta.label}</span>
    </div>
  );
}

/** The items in an order, with the delivery charge and the total. */
export function OrderItems({ order }: { order: ShopOrder }) {
  return (
    <div>
      <ul className="divide-y divide-ink-100 dark:divide-ink-800">
        {order.items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 py-2">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-ink-100 dark:bg-ink-800">
              <Photo photo={{ src: item.photo ? shopPhotoUrl(item.photo) : '', alt: item.title }} className="h-full w-full" />
            </div>
            <p className="min-w-0 flex-1 text-sm text-ink-800 dark:text-ink-200">
              <span className="line-clamp-2 font-semibold">{item.title}</span>
              <span className="text-xs text-ink-500 dark:text-ink-400">
                {item.quantity} × {formatPence(item.unitPence)}
              </span>
            </p>
            <p className="shrink-0 text-sm font-semibold text-ink-900 dark:text-white">{formatPence(item.unitPence * item.quantity)}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-2 space-y-1 border-t border-ink-100 pt-2 text-sm dark:border-ink-800">
        <div className="flex justify-between gap-2">
          <dt className="text-ink-600 dark:text-ink-300">{order.fulfilment === 'delivery' ? 'Delivery' : 'Collection'}</dt>
          <dd className="text-ink-900 dark:text-white">{order.deliveryPence === 0 ? 'Free' : formatPence(order.deliveryPence)}</dd>
        </div>
        <div className="flex justify-between gap-2 font-bold">
          <dt className="text-ink-900 dark:text-white">Total paid</dt>
          <dd className="text-ink-900 dark:text-white">{formatPence(order.totalPence)}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Where the order goes: the delivery address, or collection. Staff also see how to reach the buyer. */
export function OrderDestination({ order, showContact = false }: { order: ShopOrder; showContact?: boolean }) {
  const address = order.shipping;
  return (
    <div className="space-y-1.5 rounded-xl bg-ink-50 p-3 text-sm text-ink-700 dark:bg-ink-800/60 dark:text-ink-200">
      {order.fulfilment === 'delivery' ? (
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden />
          {address ? (
            <span>
              <span className="font-semibold text-ink-900 dark:text-white">Deliver to {address.name}</span>
              <br />
              {[address.line1, address.line2, address.city, address.postcode].filter(Boolean).join(', ')}
            </span>
          ) : (
            <span>Delivery address not received yet.</span>
          )}
        </p>
      ) : (
        <p className="flex items-start gap-2">
          <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden />
          <span>
            <span className="font-semibold text-ink-900 dark:text-white">Collection</span>
            {showContact ? ' · arrange a time with the buyer' : " · we'll contact you to arrange a time"}
          </span>
        </p>
      )}
      {showContact && (
        <>
          <p className="flex items-center gap-2">
            <Mail className="h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden />
            <span>
              {order.buyerName ? `${order.buyerName} · ` : ''}
              {order.buyerEmail ? (
                <a href={`mailto:${order.buyerEmail}?subject=${encodeURIComponent(`Your JobDrop order ${order.orderNumber}`)}`} className="font-semibold underline underline-offset-2">
                  {order.buyerEmail}
                </a>
              ) : (
                'No email'
              )}
            </span>
          </p>
          {order.phone && (
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden />
              <a href={`tel:${order.phone.replace(/[^\d+]/g, '')}`} className="font-semibold underline underline-offset-2">
                {order.phone}
              </a>
            </p>
          )}
        </>
      )}
    </div>
  );
}
