import { useState, type FormEvent } from 'react';
import { Check, Copy, Mail, PoundSterling, Send, Undo2 } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { compactSelectClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { BUILD_OFFER_PATH } from '@/constants';
import { formatPence } from '@/features/shop/shopOptions';
import { cx, errorMessage, parsePrice } from '@/lib/utils';
import type { BuildOffer, BuildProduct, BuildRequest } from '@/types';
import type { BuildOrdersAdminApi } from './useBuildOrders';

const VALID_FOR = [7, 14, 30, 60, 90];

const offerLink = (id: string) => `${window.location.origin}${BUILD_OFFER_PATH}/${id}`;

const dateOf = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

const offerState = (offer: BuildOffer): { label: string; className: string } => {
  if (offer.status === 'paid') return { label: 'Paid', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' };
  if (offer.status === 'withdrawn') return { label: 'Withdrawn', className: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300' };
  if (new Date(offer.expiresAt).getTime() < Date.now()) return { label: 'Expired', className: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300' };
  return { label: 'Waiting to be paid', className: 'bg-accent-100 text-accent-800 dark:bg-accent-500/15 dark:text-accent-300' };
};

/**
 * Inside a JobDrop Build request: set a personal price for this person (e.g. a
 * ready-made product with the changes they asked for). They pay it by card from its link.
 */
export function BuildOfferPanel({
  request,
  product,
  offers,
  api,
}: {
  request: BuildRequest;
  product: BuildProduct | null;
  offers: BuildOffer[];
  api: BuildOrdersAdminApi;
}) {
  const [making, setMaking] = useState(false);
  const [title, setTitle] = useState(product?.title ?? '');
  const [details, setDetails] = useState('');
  const [price, setPrice] = useState('');
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (api.notSetUp) return null;

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const pounds = parsePrice(price);
    if (title.trim().length < 3) return setError('Give the offer a title of at least 3 characters, e.g. what it is for.');
    if (pounds === null || Number.isNaN(pounds) || pounds < 1) return setError('Enter a price of at least £1, like 120 or 249.99.');
    if (pounds > 100_000) return setError('Enter a price of up to £100,000.');
    setBusy(true);
    setError('');
    try {
      await api.createOffer({
        requestId: request.id,
        productId: product?.id ?? null,
        title: title.trim(),
        details: details.trim(),
        pricePence: Math.round(pounds * 100),
        days,
      });
      setMaking(false);
      setDetails('');
      setPrice('');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 rounded-lg border border-dashed border-ink-300 p-3 dark:border-ink-600">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-ink-800 dark:text-ink-100">
          <PoundSterling className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />
          Personal price
        </p>
        {!making && (
          <button type="button" onClick={() => setMaking(true)} className={cx(secondaryButtonClass, 'px-2.5 py-1 text-xs')}>
            Make a personal price
          </button>
        )}
      </div>
      <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
        Set a price just for {request.name}, e.g. {product ? `"${product.title}" with the changes they asked for` : 'for what they asked for'}. Send them its
        link: they log in and pay by card, and the order appears in Orders.
      </p>

      {offers.length > 0 && (
        <ul className="mt-3 space-y-2">
          {offers.map((offer) => (
            <OfferRow key={offer.id} offer={offer} request={request} api={api} />
          ))}
        </ul>
      )}

      {making && (
        <form onSubmit={create} noValidate className="mt-3 space-y-2">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_8rem_8rem]">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-600 dark:text-ink-300">Title (they see this)</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={80}
                placeholder="e.g. Staff rota planner with holiday booking"
                className={cx(inputClass, 'py-2 text-xs')}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-600 dark:text-ink-300">Price (£)</span>
              <input value={price} onChange={(event) => setPrice(event.target.value)} inputMode="decimal" placeholder="e.g. 120" className={cx(inputClass, 'py-2 text-xs')} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-600 dark:text-ink-300">Valid for</span>
              <select value={days} onChange={(event) => setDays(Number(event.target.value))} className={cx(compactSelectClass, 'w-full')}>
                {VALID_FOR.map((option) => (
                  <option key={option} value={option}>
                    {option} days
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-600 dark:text-ink-300">What the price includes (they see this)</span>
            <textarea
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="e.g. The rota planner set up for 2 shops, with holiday booking added, training for 3 managers and 12 months of free support."
              className={cx(inputClass, 'resize-y py-2 text-xs')}
            />
          </label>
          <FormError message={error} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={cx(primaryButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-60')}>
              <Send className="h-3.5 w-3.5" aria-hidden="true" /> {busy ? 'Saving…' : 'Create the offer'}
            </button>
            <button type="button" disabled={busy} onClick={() => setMaking(false)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function OfferRow({ offer, request, api }: { offer: BuildOffer; request: BuildRequest; api: BuildOrdersAdminApi }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const state = offerState(offer);
  const link = offerLink(offer.id);
  const live = state.label === 'Waiting to be paid';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(`Copying didn't work here. The link is: ${link}`);
    }
  };

  const withdraw = async () => {
    setBusy(true);
    setError('');
    try {
      await api.withdrawOffer(offer.id);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const subject = encodeURIComponent(`Your JobDrop Build price: ${offer.title}`);
  const body = encodeURIComponent(
    `Hi ${request.name},\n\nThank you for telling us about your business. Here is your personal price for "${offer.title}": ${formatPence(offer.pricePence)}.\n\nYou can see what it includes and pay by card here (log in or create a free JobDrop account first):\n${link}\n\nThis price is valid until ${dateOf(offer.expiresAt)}.\n\nThe JobDrop team`,
  );

  return (
    <li className="rounded-lg bg-ink-50 p-2.5 text-xs dark:bg-ink-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 font-semibold text-ink-900 dark:text-white">
          {offer.title} · {formatPence(offer.pricePence)}
          <span className="font-normal text-ink-500 dark:text-ink-400">
            {' '}
            · {offer.status === 'paid' && offer.paidAt ? `paid ${dateOf(offer.paidAt)}` : `valid until ${dateOf(offer.expiresAt)}`}
          </span>
        </p>
        <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', state.className)}>{state.label}</span>
      </div>
      {offer.details && <p className="mt-1 whitespace-pre-wrap break-words text-ink-600 dark:text-ink-300">{offer.details}</p>}
      {live && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="min-w-0 max-w-full truncate rounded bg-white px-2 py-1 text-[11px] text-ink-700 dark:bg-ink-900 dark:text-ink-200">{link}</code>
          <button type="button" onClick={() => void copy()} className={cx(secondaryButtonClass, 'px-2.5 py-1 text-xs')}>
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy link'}
          </button>
          <a href={`mailto:${request.email}?subject=${subject}&body=${body}`} className={cx(secondaryButtonClass, 'px-2.5 py-1 text-xs')}>
            <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Email it
          </a>
          <button type="button" disabled={busy} onClick={() => void withdraw()} className={cx(secondaryButtonClass, 'px-2.5 py-1 text-xs disabled:opacity-60')}>
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" /> Withdraw
          </button>
        </div>
      )}
      <FormError message={error} className="mt-1.5" />
    </li>
  );
}
