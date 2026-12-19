import { Loader2, ReceiptText, ShoppingBag } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { primaryButtonClass } from '@/components/ui/styles';
import { MyPostCard } from '@/features/myposts/MyPostParts';
import { cx } from '@/lib/utils';
import type { ShopOrder } from '@/types';
import { OrderDestination, OrderHeading, OrderItems } from './OrderParts';
import { ShopWorkInProgressNotice } from './ShopNotice';
import { orderStatusHelp } from './shopOptions';

interface Props {
  /** The logged-in member's paid orders, newest first. */
  orders: ShopOrder[];
  loaded: boolean;
  /** An order to draw attention to, e.g. the one just paid for. */
  highlightId: string | null;
  onBrowse: () => void;
}

/** JobDrop Shop → My Orders: what the member bought and where each order is up to. */
export default function MyOrders({ orders, loaded, highlightId, onBrowse }: Props) {
  const header = (
    <>
      <PageHeader
        eyebrow="JobDrop Shop"
        eyebrowIcon={<ShoppingBag />}
        title="My Orders"
        description="Everything you've bought from the JobDrop Shop, and where each order is up to."
      />
      <ShopWorkInProgressNotice />
    </>
  );

  if (!loaded) {
    return (
      <div className="space-y-6">
        {header}
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading your orders…
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      {orders.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="No orders yet"
          text="When you buy something from the JobDrop Shop, your order and its progress appear here."
          action={
            <button type="button" onClick={onBrowse} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
              Browse the Shop
            </button>
          }
        />
      ) : (
        <ul className="space-y-4">
          {orders.map((order) => (
            <MyPostCard key={order.id} highlighted={order.id === highlightId}>
              <div className="space-y-3">
                <OrderHeading order={order} />
                <p className="text-sm text-ink-600 dark:text-ink-300">{orderStatusHelp(order)}</p>
                <OrderItems order={order} />
                <OrderDestination order={order} />
                <p className="text-xs text-ink-500 dark:text-ink-400">
                  Questions, or want to return something? Email{' '}
                  <a
                    href={`mailto:jobdrop.work@gmail.com?subject=${encodeURIComponent(`JobDrop order ${order.orderNumber}`)}`}
                    className="font-semibold text-accent-700 underline underline-offset-2 dark:text-accent-400"
                  >
                    jobdrop.work@gmail.com
                  </a>{' '}
                  and quote order {order.orderNumber}.
                </p>
              </div>
            </MyPostCard>
          ))}
        </ul>
      )}
    </div>
  );
}
