import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, CheckCircle2, CreditCard, Eye, EyeOff, Gift, Package, Pencil, Plus, ReceiptText, Tag, Trash2 } from 'lucide-react';
import { Field, FormError } from '@/components/ui/Field';
import { dangerOutlineButtonClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import {
  bundleSaving,
  feeFrom,
  formatPence,
  PAID_KINDS,
  perPostText,
  postsText,
  saleEndText,
  usePostingFees,
  type Bundle,
  type FeeSetting,
  type PaidKind,
} from '@/features/fees/postingFees';
import { ProfileName } from '@/features/profiles/ProfileName';
import { NOT_SET_UP_CODES } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { cx, errorMessage, timeAgo } from '@/lib/utils';
import { EmptyHub } from './AdminHubs';

const KIND_NAMES: Record<PaidKind, string> = { advert: 'Job Adverts', listing: 'Marketplace items' };
const ONE_NAME: Record<PaidKind, string> = { advert: 'a Job Advert', listing: 'a Marketplace item' };

/** "5", "£5", "4.99", "50p" → pence; null if it isn't an amount. */
function parsePounds(text: string): number | null {
  const clean = text.trim().replace(/[£,\s]/g, '');
  if (!clean) return null;
  const pence = /^(\d+)p$/i.exec(clean);
  if (pence) return Number(pence[1]);
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

/** Pence as a pounds amount to type in a box: 500 → "5", 250 → "2.50". */
const poundsInput = (pence: number) => (pence % 100 === 0 ? String(pence / 100) : (pence / 100).toFixed(2));

/** A date as yyyy-mm-dd in this browser's time zone, for a date box. */
function dateInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The end of a day picked in a date box (23:59:59 here), as an ISO timestamp. */
const endOfDay = (day: string) => new Date(`${day}T23:59:59`).toISOString();

const sectionHeading = 'text-base font-bold text-ink-900 dark:text-white';
const boxClass = 'rounded-2xl border border-ink-200 p-4 dark:border-ink-700 sm:p-5';

/**
 * Admin Control → Payments → Posting fees: whether Job Adverts and Marketplace items cost money at all,
 * what they cost, sales, the bundles on offer, and the bundles sold.
 */
export function PostingFeesHub() {
  const fees = usePostingFees();

  if (!fees.loaded) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading the posting fees…</p>;

  return (
    <div className="space-y-8">
      <p className="text-sm leading-relaxed text-ink-600 dark:text-ink-300">
        Members see a change the next time they open JobDrop, and JobDrop&apos;s server always charges what is set here. A change never
        affects posts or bundles already paid for. Quick Jobs are always free, so they aren&apos;t here.
      </p>

      <FeeSwitches />

      {fees.notSetUp ? (
        <EmptyHub
          icon={Tag}
          text="Prices, sales and bundles aren't set up in the database yet, so the standard prices apply when a fee is charged (£5 a Job Advert, £1 a Marketplace item). Run supabase/025_posting_prices_and_bundles.sql in Supabase."
        />
      ) : (
        <>
      <section className="space-y-3" aria-labelledby="fees-prices">
        <h3 id="fees-prices" className={sectionHeading}>
          Prices and sales
        </h3>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {PAID_KINDS.map((kind) => (
            <PriceCard key={`${kind}-${fees.settings[kind].updatedAt ?? 'standard'}`} kind={kind} setting={fees.settings[kind]} />
          ))}
        </div>
      </section>

      <BundlesEditor />
      <BundlesSold />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Charged or free
// ---------------------------------------------------------------------

const WHEN_CHARGED: Record<PaidKind, string> = { advert: 'live for 30 days', listing: 'listed until it sells' };

/** One switch per kind of post: charge for it, or let people post it for free (supabase/024_posting_fees.sql). */
function FeeSwitches() {
  const fees = usePostingFees();
  const [busy, setBusy] = useState<PaidKind | null>(null);
  const [error, setError] = useState('');

  const change = async (kind: PaidKind, charged: boolean) => {
    setBusy(kind);
    setError('');
    try {
      await fees.setCharged(kind, charged);
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="space-y-3" aria-labelledby="fees-switches">
      <h3 id="fees-switches" className={sectionHeading}>
        Charged or free
      </h3>
      {fees.switchesNotSetUp ? (
        <EmptyHub
          icon={Gift}
          text="The fee switches aren't set up in the database yet, so Job Adverts and Marketplace items are charged. Run supabase/024_posting_fees.sql in Supabase."
        />
      ) : (
        <>
          <p className="text-sm leading-relaxed text-ink-500 dark:text-ink-400">
            Switch a fee to Free to let people post for free: a new post goes live straight away, without Stripe, drafts can be published for
            free, and no bundles are sold for it. Switch it back to Charged to charge the price below again. Posts already live stay live either
            way, nobody is charged for a post made while the fee was off, and members keep their bundle posts for later.
          </p>
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            Before you switch a fee back to Charged: the Terms (section 1.5) promise to announce it on JobDrop at least 7 days before it comes
            back on. The front page headline then changes by itself from "Free, local, no fees" to "Local, no commission", but the picture
            shown when someone shares a JobDrop link still says "Free, local, no fees": ask for a new one when Marketplace items are charged.
          </p>
          <FormError message={error} />
          <ul className="space-y-3">
            {PAID_KINDS.map((kind) => {
              const state = fees.switches[kind];
              const charged = state.charged;
              const labelId = `posting-fee-${kind}`;
              const price = feeFrom(fees.settings[kind]);
              return (
                <li
                  key={kind}
                  className={cx(
                    'flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:p-5',
                    charged ? 'border-ink-200 dark:border-ink-700' : 'border-emerald-200 dark:border-emerald-500/30',
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p id={labelId} className="flex items-center gap-2 font-bold text-ink-900 dark:text-white">
                      {charged ? (
                        <CreditCard className="h-4 w-4 text-accent-700 dark:text-accent-400" aria-hidden="true" />
                      ) : (
                        <Gift className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      )}
                      {KIND_NAMES[kind]}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-ink-400">
                      When charged: {price.price} per {kind === 'advert' ? 'advert' : 'item'}, {WHEN_CHARGED[kind]}
                      {price.onSale && ' (sale price)'}.
                    </p>
                    <p className={cx('mt-2 text-xs font-semibold', charged ? 'text-ink-600 dark:text-ink-300' : 'text-emerald-700 dark:text-emerald-400')}>
                      {charged ? 'Charged: posters pay with Stripe' : 'Free: posts go live without payment'}
                      {state.updatedAt && ` · changed ${timeAgo(state.updatedAt)}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={charged}
                    aria-labelledby={labelId}
                    disabled={busy !== null}
                    onClick={() => void change(kind, !charged)}
                    className="flex shrink-0 items-center gap-3 self-start rounded-full text-sm font-semibold text-ink-700 disabled:opacity-60 sm:self-center dark:text-ink-200"
                  >
                    <span
                      aria-hidden="true"
                      className={cx('relative inline-flex h-7 w-12 items-center rounded-full transition', charged ? 'bg-accent-700 dark:bg-accent-500' : 'bg-ink-300 dark:bg-ink-600')}
                    >
                      <span className={cx('inline-block h-5 w-5 rounded-full bg-white shadow transition', charged ? 'translate-x-6' : 'translate-x-1')} />
                    </span>
                    <span className="w-24 text-left">{busy === kind ? 'Saving…' : charged ? 'Charged' : 'Free'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------
// One price, and its sale
// ---------------------------------------------------------------------

type SaleMode = 'percent' | 'price';

function PriceCard({ kind, setting }: { kind: PaidKind; setting: FeeSetting }) {
  const { savePrice, switches } = usePostingFees();
  const free = !switches[kind].charged;
  const current = feeFrom(setting);
  const saleStillOn = current.onSale;
  const [price, setPrice] = useState(poundsInput(setting.pricePence));
  const [saleOn, setSaleOn] = useState(saleStillOn);
  const [mode, setMode] = useState<SaleMode>('percent');
  const [percent, setPercent] = useState(() =>
    saleStillOn && setting.salePence !== null ? String(Math.round((1 - setting.salePence / setting.pricePence) * 100)) : '50',
  );
  const [salePrice, setSalePrice] = useState(saleStillOn && setting.salePence !== null ? poundsInput(setting.salePence) : '');
  const [endDay, setEndDay] = useState(saleStillOn && setting.saleEndsAt ? dateInput(new Date(setting.saleEndsAt)) : '');
  const [told, setTold] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const today = dateInput(new Date());

  const pricePence = parsePounds(price);
  const percentValue = /^\d{1,2}$/.test(percent.trim()) ? Number(percent.trim()) : null;
  const salePence = !saleOn
    ? null
    : mode === 'percent'
      ? pricePence !== null && percentValue !== null && percentValue > 0
        ? Math.round((pricePence * (100 - percentValue)) / 100)
        : null
      : parsePounds(salePrice);
  const raising = pricePence !== null && pricePence > setting.pricePence;

  /** What members will pay, in words, or the first problem with the form. */
  const check = (): { problem: string } | { pricePence: number; salePence: number | null; endsAt: string | null } => {
    if (pricePence === null || pricePence < 30 || pricePence > 100000) return { problem: 'Enter a normal price between 30p and £1,000, like 5 or 2.50.' };
    if (!saleOn) return { pricePence, salePence: null, endsAt: null };
    if (mode === 'percent' && (percentValue === null || percentValue < 1 || percentValue > 99)) return { problem: 'Enter how much to take off, from 1 to 99%.' };
    if (salePence === null) return { problem: 'Enter the sale price, like 2.50 or 50p.' };
    if (salePence < 30) return { problem: 'The sale price must be at least 30p: that is the least a card payment can be.' };
    if (salePence >= pricePence) return { problem: 'The sale price must be lower than the normal price.' };
    if (endDay && endDay < today) return { problem: 'Choose an end date that is still to come, or leave it empty.' };
    return { pricePence, salePence, endsAt: endDay ? endOfDay(endDay) : null };
  };
  const result = check();

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDone('');
    if ('problem' in result) return setError(result.problem);
    if (raising && !told) return setError('Tick the box to confirm members were told about the higher price first.');
    setBusy(true);
    setError('');
    try {
      await savePrice(kind, result.pricePence, result.salePence, result.endsAt);
      setDone('Saved. Members see the new price now.');
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  };

  const preview =
    'problem' in result
      ? null
      : result.salePence === null
        ? `Members pay ${formatPence(result.pricePence)} for ${ONE_NAME[kind]}.`
        : `Members pay ${formatPence(result.salePence)} instead of ${formatPence(result.pricePence)} for ${ONE_NAME[kind]}${
            result.endsAt ? ` until the end of ${saleEndText(result.endsAt)}` : ', until you stop the sale'
          }.`;

  return (
    <form onSubmit={(event) => void save(event)} className={cx(boxClass, 'space-y-4')} noValidate>
      <div>
        <p className="font-bold text-ink-900 dark:text-white">{KIND_NAMES[kind]}</p>
        {free && (
          <p className="mt-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400">Free right now: this price applies when you switch the fee back to Charged.</p>
        )}
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
          {free ? 'When charged: ' : 'Now '}
          {current.price}
          {current.onSale && ` (sale, usually ${current.regularPrice}${current.saleEndsAt ? `, until ${saleEndText(current.saleEndsAt)}` : ''})`}
          {kind === 'advert' ? ' for 30 days' : ', until the item sells'}
          {setting.updatedAt && ` · changed ${timeAgo(setting.updatedAt)}`}
        </p>
      </div>

      <Field label="Normal price (£)">
        <input value={price} onChange={(event) => setPrice(event.target.value)} inputMode="decimal" className={inputClass} placeholder="e.g. 5" />
      </Field>

      {raising && (
        <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
          <p className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            This raises the price. The Terms (section 1.5) promise members at least 14 days&apos; notice before a normal price goes up, for
            example with a Community post or an email.
          </p>
          <label className="flex items-start gap-2 font-semibold">
            <input type="checkbox" checked={told} onChange={(event) => setTold(event.target.checked)} className="mt-0.5 h-4 w-4 accent-amber-600" />
            Members were told about the higher price at least 14 days ago
          </label>
        </div>
      )}

      <label className="flex items-center gap-2 text-sm font-semibold text-ink-800 dark:text-ink-200">
        <input type="checkbox" checked={saleOn} onChange={(event) => setSaleOn(event.target.checked)} className="h-4 w-4 accent-emerald-600" />
        Run a sale
      </label>

      {saleOn && (
        <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/5">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-ink-800 dark:text-ink-200">Sale</legend>
            <div className="flex flex-wrap gap-4 text-sm text-ink-700 dark:text-ink-200">
              <label className="flex items-center gap-2">
                <input type="radio" name={`sale-mode-${kind}`} checked={mode === 'percent'} onChange={() => setMode('percent')} className="accent-emerald-600" />
                Take a % off
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name={`sale-mode-${kind}`} checked={mode === 'price'} onChange={() => setMode('price')} className="accent-emerald-600" />
                Set a sale price
              </label>
            </div>
          </fieldset>
          {mode === 'percent' ? (
            <Field label="% off">
              <input value={percent} onChange={(event) => setPercent(event.target.value)} inputMode="numeric" className={inputClass} placeholder="e.g. 50" />
            </Field>
          ) : (
            <Field label="Sale price (£)">
              <input value={salePrice} onChange={(event) => setSalePrice(event.target.value)} inputMode="decimal" className={inputClass} placeholder="e.g. 2.50" />
            </Field>
          )}
          <Field label="Last day of the sale" hint="optional">
            <input type="date" value={endDay} min={today} onChange={(event) => setEndDay(event.target.value)} className={inputClass} />
          </Field>
          <p className="text-xs text-ink-500 dark:text-ink-400">Leave the last day empty to keep the sale on until you untick Run a sale.</p>
        </div>
      )}

      {preview && <p className="text-sm font-semibold text-ink-800 dark:text-ink-100">{preview}</p>}
      <FormError message={error} />
      {done && (
        <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {done}
        </p>
      )}
      <button type="submit" disabled={busy} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm disabled:opacity-60')}>
        {busy ? 'Saving…' : `Save ${KIND_NAMES[kind]} price`}
      </button>
    </form>
  );
}

// ---------------------------------------------------------------------
// Bundles on offer
// ---------------------------------------------------------------------

interface BundleDraft {
  id: string | null;
  kind: PaidKind;
  posts: string;
  price: string;
  active: boolean;
}

const NEW_BUNDLE: BundleDraft = { id: null, kind: 'listing', posts: '10', price: '', active: true };

function BundlesEditor() {
  const fees = usePostingFees();
  const [draft, setDraft] = useState<BundleDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
      return true;
    } catch (problem) {
      setError(errorMessage(problem));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const toggle = (bundle: Bundle) => void run(() => fees.saveBundle({ ...bundle, active: !bundle.active }));
  const remove = async (id: string) => {
    if (await run(() => fees.removeBundle(id))) setRemoving(null);
  };

  return (
    <section className="space-y-3" aria-labelledby="fees-bundles">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="fees-bundles" className={sectionHeading}>
          Bundles
        </h3>
        {!draft && (
          <button type="button" onClick={() => setDraft(NEW_BUNDLE)} className={cx(primaryButtonClass, 'px-3.5 py-2 text-xs')}>
            <Plus className="h-3.5 w-3.5" /> Add a bundle
          </button>
        )}
      </div>
      <p className="text-sm leading-relaxed text-ink-500 dark:text-ink-400">
        Members pay once for several posts, then use them whenever they like: bundle posts never run out. Bundles show on Sell an item,
        Advertise a Job, My Listings and My Adverts. Hiding or removing a bundle stops new sales; members who bought it keep their posts.
      </p>

      {draft && <BundleForm draft={draft} onCancel={() => setDraft(null)} onSaved={() => setDraft(null)} />}
      <FormError message={error} />

      {PAID_KINDS.map((kind) => {
        const list = fees.bundles.filter((bundle) => bundle.kind === kind).sort((a, b) => a.posts - b.posts);
        const regular = fees.settings[kind].pricePence;
        return (
          <div key={kind} className={boxClass}>
            <p className="font-bold text-ink-900 dark:text-white">{KIND_NAMES[kind]}</p>
            {!fees.switches[kind].charged && (
              <p className="mt-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Posting these is free right now, so these bundles aren&apos;t shown or sold until you switch the fee back to Charged.
              </p>
            )}
            {list.length === 0 ? (
              <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">No bundles yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-ink-200 dark:divide-ink-800">
                {list.map((bundle) =>
                  draft?.id === bundle.id ? null : (
                    <li key={bundle.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900 dark:text-white">
                          <Package className="h-4 w-4 text-accent-600 dark:text-accent-400" aria-hidden="true" />
                          {postsText(kind, bundle.posts)} for {formatPence(bundle.pricePence)}
                          <span
                            className={cx(
                              'rounded-full px-2 py-0.5 text-xs font-semibold',
                              bundle.active
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300',
                            )}
                          >
                            {bundle.active ? 'On offer' : 'Hidden'}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
                          {perPostText(bundle)}
                          {bundleSaving(bundle, regular) > 0
                            ? ` · saves ${bundleSaving(bundle, regular)}% on the normal price`
                            : ' · no saving on the normal price'}
                        </p>
                      </div>
                      {removing === bundle.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-red-700 dark:text-red-300">Remove this bundle?</span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void remove(bundle.id)}
                            className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                          >
                            Yes, remove
                          </button>
                          <button type="button" disabled={busy} onClick={() => setRemoving(null)} className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setDraft({ id: bundle.id, kind: bundle.kind, posts: String(bundle.posts), price: poundsInput(bundle.pricePence), active: bundle.active })
                            }
                            className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button type="button" disabled={busy} onClick={() => toggle(bundle)} className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}>
                            {bundle.active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            {bundle.active ? 'Hide' : 'Show'}
                          </button>
                          <button type="button" disabled={busy} onClick={() => setRemoving(bundle.id)} className={cx(dangerOutlineButtonClass, 'px-3 py-2 text-xs')}>
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        </div>
                      )}
                    </li>
                  ),
                )}
              </ul>
            )}
          </div>
        );
      })}
    </section>
  );
}

function BundleForm({ draft, onCancel, onSaved }: { draft: BundleDraft; onCancel: () => void; onSaved: () => void }) {
  const fees = usePostingFees();
  const [form, setForm] = useState(draft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const editing = draft.id !== null;

  const posts = /^\d+$/.test(form.posts.trim()) ? Number(form.posts.trim()) : null;
  const pricePence = parsePounds(form.price);
  const regular = fees.settings[form.kind].pricePence;
  const valid = posts !== null && posts >= 2 && posts <= 500 && pricePence !== null && pricePence >= 30 && pricePence <= 1000000;
  const saving = valid ? bundleSaving({ posts, pricePence }, regular) : 0;

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (posts === null || posts < 2 || posts > 500) return setError('A bundle needs between 2 and 500 posts.');
    if (pricePence === null || pricePence < 30 || pricePence > 1000000) return setError('Enter a bundle price between 30p and £10,000, like 5 or 4.99.');
    setBusy(true);
    setError('');
    try {
      await fees.saveBundle({ id: form.id, kind: form.kind, posts, pricePence, active: form.active });
      onSaved();
    } catch (problem) {
      setError(errorMessage(problem));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(event) => void save(event)} className={cx(boxClass, 'space-y-4 border-accent-300 dark:border-accent-500/40')} noValidate>
      <p className="font-bold text-ink-900 dark:text-white">{editing ? 'Change this bundle' : 'New bundle'}</p>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Posts for">
          <select value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value as PaidKind })} className={inputClass}>
            {PAID_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {KIND_NAMES[kind]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="How many posts">
          <input value={form.posts} onChange={(event) => setForm({ ...form, posts: event.target.value })} inputMode="numeric" className={inputClass} placeholder="e.g. 10" />
        </Field>
        <Field label="Bundle price (£)">
          <input value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} inputMode="decimal" className={inputClass} placeholder="e.g. 5" />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold text-ink-800 dark:text-ink-200">
        <input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} className="h-4 w-4 accent-emerald-600" />
        On offer to members (untick to keep it hidden for now)
      </label>
      {valid && posts !== null && pricePence !== null && (
        <p className={cx('text-sm font-semibold', saving > 0 ? 'text-ink-800 dark:text-ink-100' : 'text-amber-700 dark:text-amber-300')}>
          {postsText(form.kind, posts)} for {formatPence(pricePence)}: {perPostText({ posts, pricePence })}.{' '}
          {saving > 0
            ? `Members save ${saving}% against ${formatPence(regular)} each.`
            : `That's no cheaper than ${posts} × ${formatPence(regular)} at the normal price.`}
        </p>
      )}
      {editing && <p className="text-xs text-ink-500 dark:text-ink-400">Changes only affect bundles bought from now on.</p>}
      <FormError message={error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm disabled:opacity-60')}>
          {busy ? 'Saving…' : editing ? 'Save changes' : 'Add bundle'}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm')}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------
// Bundles sold
// ---------------------------------------------------------------------

interface PurchaseRow {
  id: string;
  created_at: string;
  kind: string;
  posts: number;
  amount_pence: number;
  user_id: string | null;
  member_name: string;
  credits_left: number;
}

function BundlesSold() {
  const [rows, setRows] = useState<PurchaseRow[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: problem } = await supabase.rpc('admin_bundle_purchases');
    if (problem) {
      setError(
        NOT_SET_UP_CODES.has(problem.code) ? "This isn't set up yet: run supabase/025_posting_prices_and_bundles.sql in Supabase." : "The bundles sold couldn't be loaded. Please refresh the page.",
      );
      return;
    }
    setError('');
    setRows((data ?? []) as PurchaseRow[]);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const total = rows?.reduce((sum, row) => sum + row.amount_pence, 0) ?? 0;

  return (
    <section className="space-y-3" aria-labelledby="fees-sold">
      <h3 id="fees-sold" className={sectionHeading}>
        Bundles sold
      </h3>
      {error ? (
        <FormError message={error} />
      ) : rows === null ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">Loading…</p>
      ) : rows.length === 0 ? (
        <EmptyHub icon={ReceiptText} text="No bundles sold yet." />
      ) : (
        <>
          <p className="text-sm text-ink-500 dark:text-ink-400">
            {rows.length === 200 ? 'The latest 200' : rows.length} {rows.length === 1 ? 'bundle' : 'bundles'} · {formatPence(total)} in total.
            &quot;Left now&quot; is how many posts of that kind the member still has.
          </p>
          <div className="overflow-x-auto rounded-2xl border border-ink-200 dark:border-ink-700">
            <table className="w-full text-left text-sm">
              <thead className="bg-ink-50 text-xs uppercase tracking-wide text-ink-500 dark:bg-ink-900 dark:text-ink-400">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Bought
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Member
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Bundle
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                    Paid
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                    Left now
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-200 dark:divide-ink-800">
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap px-4 py-2.5 text-ink-500 dark:text-ink-400">{timeAgo(row.created_at)}</td>
                    <td className="px-4 py-2.5 font-semibold text-ink-900 dark:text-white">
                      <ProfileName userId={row.user_id ?? undefined}>{row.member_name}</ProfileName>
                    </td>
                    <td className="px-4 py-2.5 text-ink-700 dark:text-ink-200">
                      {row.kind === 'advert' || row.kind === 'listing' ? postsText(row.kind, row.posts) : `${row.posts} posts`}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right text-ink-700 dark:text-ink-200">{formatPence(row.amount_pence)}</td>
                    <td className="px-4 py-2.5 text-right text-ink-700 dark:text-ink-200">{row.user_id ? row.credits_left : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
