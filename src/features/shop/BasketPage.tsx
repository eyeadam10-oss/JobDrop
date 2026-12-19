import { useState, type ReactNode } from 'react';
import { CreditCard, Loader2, LogIn, PackageCheck, ShoppingBag, ShoppingBasket, Trash2, Truck } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormError } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { Photo } from '@/components/ui/Photo';
import { AgreeCheckbox, RulesCard } from '@/components/ui/Rules';
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { categoryIcon } from '@/features/market/marketOptions';
import { cx, errorMessage, formatPrice } from '@/lib/utils';
import type { BasketLine, Fulfilment, ShopProduct } from '@/types';
import { QuantityStepper } from './QuantityStepper';
import { ShopWorkInProgressNotice } from './ShopNotice';
import { formatPence, penceOf, SHOP_RULES, SHOP_RULES_TITLE, summariseBasket, type BasketRow } from './shopOptions';
import { shopPhotoUrl } from './shopPhotos';

interface Props {
  products: ShopProduct[];
  basket: BasketLine[];
  loaded: boolean;
  onSetQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  /** Opens Stripe's payment page; only returns if it couldn't. */
  onCheckout: (fulfilment: Fulfilment) => Promise<void>;
  /** Fetches the latest stock, e.g. after something sold out while paying. */
  onReload: () => void;
  onBrowse: () => void;
}

/** JobDrop Shop → Basket: what's in it, delivery or collection, and paying. */
export default function BasketPage({ products, basket, loaded, onSetQuantity, onRemove, onCheckout, onReload, onBrowse }: Props) {
  const { signedIn, openAuth } = useAuth();
  const [choice, setChoice] = useState<Fulfilment | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState('');
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);

  const summary = summariseBasket(basket, products);
  const allowed: Record<Fulfilment, boolean> = { delivery: summary.canDeliver, collection: summary.canCollect };
  const fulfilment: Fulfilment | null = choice && allowed[choice] ? choice : summary.canDeliver ? 'delivery' : summary.canCollect ? 'collection' : null;
  const deliveryPence = fulfilment === 'delivery' ? summary.deliveryPence : 0;
  const totalPence = summary.itemsPence + deliveryPence;
  const collectionNotes = [...new Set(summary.rows.map((row) => row.product.collectionNote.trim()).filter(Boolean))];

  const header = (
    <>
      <PageHeader eyebrow="JobDrop Shop" eyebrowIcon={<ShoppingBag />} title="Basket" description="Check your items, choose delivery or collection, then pay securely by card." />
      <ShopWorkInProgressNotice />
    </>
  );

  if (!loaded) {
    return (
      <div className="space-y-6">
        {header}
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading your basket…
        </p>
      </div>
    );
  }

  if (summary.rows.length === 0) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState
          icon={ShoppingBasket}
          title="Your basket is empty"
          text="Add tools, workwear or equipment from the JobDrop Shop and they'll appear here."
          action={
            <button type="button" onClick={onBrowse} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
              Browse the Shop
            </button>
          }
        />
      </div>
    );
  }

  const pay = async () => {
    setError('');
    if (!signedIn) {
      openAuth('login', 'Log in or create an account to buy from the JobDrop Shop. Your basket will still be here.');
      return;
    }
    if (!agreed) {
      setAgreeError('Please tick the box to agree before you pay.');
      return;
    }
    if (!fulfilment) return;
    setPaying(true);
    try {
      await onCheckout(fulfilment);
    } catch (caught) {
      setError(errorMessage(caught));
      setPaying(false);
      onReload();
    }
  };

  return (
    <div className="space-y-6">
      {header}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <ul className={cx(cardClass, 'divide-y divide-ink-100 dark:divide-ink-800')} aria-label="Items in your basket">
          {summary.rows.map((row) => (
            <BasketItem key={row.product.id} row={row} onSetQuantity={onSetQuantity} onRemove={onRemove} />
          ))}
        </ul>

        <aside className={cx(cardClass, 'space-y-4 p-5 lg:sticky lg:top-6')} aria-label="Order summary">
          <fieldset>
            <legend className="text-sm font-bold text-ink-900 dark:text-white">How do you want it?</legend>
            <div className="mt-2 space-y-2">
              <FulfilmentOption
                value="delivery"
                current={fulfilment}
                disabled={!summary.canDeliver}
                onChoose={setChoice}
                icon={<Truck className="h-4 w-4" />}
                title="Delivery"
                price={summary.deliveryPence === 0 ? 'Free' : formatPence(summary.deliveryPence)}
                note={summary.canDeliver ? 'To a UK address. You enter it on the payment page.' : 'Some items can only be collected.'}
              />
              <FulfilmentOption
                value="collection"
                current={fulfilment}
                disabled={!summary.canCollect}
                onChoose={setChoice}
                icon={<PackageCheck className="h-4 w-4" />}
                title="Collection"
                price="Free"
                note={
                  summary.canCollect
                    ? collectionNotes.length > 0
                      ? `${collectionNotes.join(' · ')}. We'll contact you to arrange a time.`
                      : "We'll contact you to arrange a time and place."
                    : "Some items can't be collected."
                }
              />
            </div>
            {!fulfilment && (
              <p className="mt-2 text-xs font-medium text-red-600 dark:text-red-400">
                Some items can only be collected and others can only be delivered, so they can't go in one order. Remove one kind and buy it separately.
              </p>
            )}
          </fieldset>

          <dl className="space-y-1.5 border-t border-ink-100 pt-3 text-sm dark:border-ink-800">
            <div className="flex justify-between gap-2">
              <dt className="text-ink-600 dark:text-ink-300">Items ({summary.itemCount})</dt>
              <dd className="font-semibold text-ink-900 dark:text-white">{formatPence(summary.itemsPence)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-ink-600 dark:text-ink-300">{fulfilment === 'collection' ? 'Collection' : 'Delivery'}</dt>
              <dd className="font-semibold text-ink-900 dark:text-white">{deliveryPence === 0 ? 'Free' : formatPence(deliveryPence)}</dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-ink-100 pt-1.5 text-base dark:border-ink-800">
              <dt className="font-bold text-ink-900 dark:text-white">Total</dt>
              <dd className="font-display text-xl font-semibold text-ink-900 dark:text-white">{formatPence(totalPence)}</dd>
            </div>
          </dl>

          {signedIn && (
            <AgreeCheckbox
              checked={agreed}
              onChange={(checked) => {
                setAgreed(checked);
                if (checked) setAgreeError('');
              }}
              error={agreeError}
            >
              I have read the Shop rules below, including returns, and agree to the Terms and Conditions.
            </AgreeCheckbox>
          )}

          {!summary.ready && <p className="text-xs font-medium text-red-600 dark:text-red-400">Fix the items marked in red before you pay.</p>}
          <FormError message={error} />

          <button
            type="button"
            onClick={() => void pay()}
            disabled={paying || !summary.ready || !fulfilment}
            className={cx(primaryButtonClass, 'w-full px-4 py-3 text-sm disabled:opacity-60')}
          >
            {paying ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Opening secure payment…
              </>
            ) : signedIn ? (
              <>
                <CreditCard className="h-4 w-4" /> Pay securely · {formatPence(totalPence)}
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" /> Log in to pay
              </>
            )}
          </button>
          <p className="text-center text-xs text-ink-500 dark:text-ink-400">You pay on Stripe's secure page. JobDrop never sees your card details.</p>
          <button type="button" onClick={onBrowse} className={cx(secondaryButtonClass, 'w-full px-4 py-2 text-sm')}>
            Keep shopping
          </button>
        </aside>
      </div>

      <RulesCard title={SHOP_RULES_TITLE} subtitle="Delivery, collection and returns" rules={SHOP_RULES} />
    </div>
  );
}

function BasketItem({ row, onSetQuantity, onRemove }: { row: BasketRow; onSetQuantity: Props['onSetQuantity']; onRemove: Props['onRemove'] }) {
  const { product, quantity, problem } = row;
  const canBuy = product.published && product.available > 0;

  return (
    <li className="flex gap-3 p-4 sm:gap-4">
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ink-100 dark:bg-ink-800 sm:h-24 sm:w-24">
        <Photo photo={{ src: shopPhotoUrl(product.photos[0] ?? ''), alt: product.title }} fallbackIcon={categoryIcon(product)} className="h-full w-full" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="line-clamp-2 text-sm font-bold text-ink-900 dark:text-white">{product.title}</p>
          <p className="shrink-0 text-sm font-bold text-ink-900 dark:text-white">{formatPence(penceOf(product.price) * quantity)}</p>
        </div>
        <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
          {formatPrice(product.price)} each · {product.deliveryPrice === null ? 'Collection only' : product.collectionAvailable ? 'Delivery or collection' : 'Delivery only'}
        </p>
        {problem && (
          <p className="mt-1 text-xs font-semibold text-red-600 dark:text-red-400">
            {problem}
            {canBuy && quantity > product.available && (
              <>
                {' · '}
                <button type="button" onClick={() => onSetQuantity(product.id, product.available)} className="underline underline-offset-2 hover:no-underline">
                  Change to {product.available}
                </button>
              </>
            )}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {canBuy && <QuantityStepper size="sm" value={quantity} max={Math.max(quantity, product.available)} onChange={(next) => onSetQuantity(product.id, next)} label={product.title} />}
          <button
            type="button"
            onClick={() => onRemove(product.id)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink-500 transition hover:text-red-600 dark:text-ink-400 dark:hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" /> Remove
          </button>
        </div>
      </div>
    </li>
  );
}

interface OptionProps {
  value: Fulfilment;
  current: Fulfilment | null;
  disabled: boolean;
  onChoose: (value: Fulfilment) => void;
  icon: ReactNode;
  title: string;
  price: string;
  note: string;
}

function FulfilmentOption({ value, current, disabled, onChoose, icon, title, price, note }: OptionProps) {
  const selected = current === value;
  return (
    <label
      className={cx(
        'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition',
        disabled
          ? 'cursor-not-allowed border-ink-200 opacity-60 dark:border-ink-800'
          : selected
            ? 'border-accent-500 bg-accent-50 ring-1 ring-accent-500 dark:border-accent-400 dark:bg-accent-500/10 dark:ring-accent-400'
            : 'border-ink-200 hover:border-accent-400 dark:border-ink-700 dark:hover:border-accent-500/60',
      )}
    >
      <input type="radio" name="fulfilment" value={value} checked={selected} disabled={disabled} onChange={() => onChoose(value)} className="mt-1 accent-accent-600" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2 text-sm font-semibold text-ink-900 dark:text-white">
          <span className="flex items-center gap-1.5 text-accent-700 dark:text-accent-400">
            {icon}
            <span className="text-ink-900 dark:text-white">{title}</span>
          </span>
          <span>{price}</span>
        </span>
        <span className="mt-0.5 block text-xs text-ink-500 dark:text-ink-400">{note}</span>
      </span>
    </label>
  );
}
