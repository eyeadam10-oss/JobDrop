import { useState, type FormEvent } from 'react';
import { Clock, HandCoins, MapPin, ScrollText, X } from 'lucide-react';
import { Field, FormError } from '@/components/ui/Field';
import { AgreeCheckbox, RulesList } from '@/components/ui/Rules';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { TradeBadge } from '@/components/ui/TradeBadge';
import { MAX_PRICE } from '@/constants';
import { cx, errorMessage, formatPrice, parsePrice } from '@/lib/utils';
import type { ServiceRequest } from '@/types';
import { PICK_UP_RULES, PICK_UP_RULES_TITLE } from './quickJobRules';

interface Props {
  request: ServiceRequest;
  onClose: () => void;
  /** amount: the Worker's own price, or null to take the customer's price (or leave it open). */
  onConfirm: (amount: number | null, note: string) => Promise<void>;
}

/** A Worker picks up a quick job: at the customer's price, or with an offer of their own. */
export default function PickUpDialog({ request, onClose, onConfirm }: Props) {
  const hasPrice = request.price !== null;
  const [ownPrice, setOwnPrice] = useState(!hasPrice);
  const [amountText, setAmountText] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!agreed) return setAgreeError('Please tick the box to agree to the rules before you pick up this job.');
    let amount: number | null = null;
    if (ownPrice) {
      amount = parsePrice(amountText);
      if (amount === null && hasPrice) return setError('Enter your price, or choose the customer’s price.');
      if (amount !== null && Number.isNaN(amount)) return setError('Enter a price, like 45 or 45.50.');
      if (amount !== null && amount <= 0) return setError('Enter a price above £0.');
      if (amount !== null && amount > MAX_PRICE) return setError(`Enter a price of up to ${formatPrice(MAX_PRICE)}.`);
    }
    setSubmitting(true);
    setError('');
    try {
      await onConfirm(amount, note.trim());
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink-950/50 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Pick up this job">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white shadow-2xl dark:bg-ink-900 sm:rounded-2xl">
        <div className="flex items-start justify-between border-b border-ink-200 px-5 py-4 dark:border-ink-800 sm:px-6">
          <div>
            <p className="eyebrow text-accent-700 dark:text-accent-400">Quick job</p>
            <h2 className="mt-1 text-lg font-bold text-ink-900 dark:text-white">Pick up this job</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} noValidate className="space-y-5 px-5 py-5 sm:px-6">
          <div className="rounded-xl bg-ink-50 p-4 dark:bg-ink-800/60">
            <div className="flex flex-wrap items-center gap-2">
              <TradeBadge trade={request.trade} />
              <span className="text-xs text-ink-500 dark:text-ink-400">Posted by {request.name}</span>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-ink-900 dark:text-white">
              <MapPin className="h-4 w-4 text-accent-700 dark:text-accent-400" /> {request.location}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-600 dark:text-ink-300">
              <Clock className="h-4 w-4 text-ink-400" /> {request.timing}
              {request.timingDate ? ` — ${request.timingDate}` : ''}
            </p>
            <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{request.details}</p>
          </div>

          <Field group label="Your price" icon={<HandCoins className="h-4 w-4 text-accent-700 dark:text-accent-400" />}>
            {hasPrice ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <PriceChoice active={!ownPrice} onClick={() => setOwnPrice(false)} title={`Do it for ${formatPrice(request.price ?? 0)}`} text="The customer's price" />
                <PriceChoice active={ownPrice} onClick={() => setOwnPrice(true)} title="Offer a different price" text="The customer can accept, decline or reply with another price" />
              </div>
            ) : (
              <p className="text-sm text-ink-600 dark:text-ink-300">{request.name} is open to offers. Suggest a price now, or leave it empty and agree one in the chat.</p>
            )}
            {ownPrice && (
              <div className="relative mt-3 max-w-[12rem]">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-500 dark:text-ink-400">£</span>
                <input
                  value={amountText}
                  onChange={(event) => setAmountText(event.target.value)}
                  inputMode="decimal"
                  aria-label="Your price in pounds"
                  placeholder={hasPrice ? 'Your price' : 'Your price (optional)'}
                  autoFocus
                  className={cx(inputClass, 'pl-7')}
                />
              </div>
            )}
          </Field>

          <Field label="Message to the customer" hint="optional">
            <textarea
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={2000}
              placeholder="Introduce yourself, say when you could do it, or ask a question."
              className={inputClass}
            />
          </Field>

          <p className="text-xs leading-relaxed text-ink-500 dark:text-ink-400">
            {request.name} gets your message in Chat and chooses who does the job. Your phone number is not shared.
          </p>

          <section aria-labelledby="pick-up-rules-title" className="rounded-xl border border-ink-200 dark:border-ink-700">
            <h3 id="pick-up-rules-title" className="flex items-center gap-2 border-b border-ink-200 px-4 py-3 text-sm font-bold text-ink-900 dark:border-ink-700 dark:text-white">
              <ScrollText className="h-4 w-4 text-accent-700 dark:text-accent-400" /> {PICK_UP_RULES_TITLE}
              <span className="ml-auto text-xs font-normal text-ink-500 dark:text-ink-400">Scroll to read all {PICK_UP_RULES.length}</span>
            </h3>
            <div className="max-h-52 overflow-y-auto px-4 py-3" tabIndex={0} aria-label={`${PICK_UP_RULES_TITLE}, scrollable`}>
              <RulesList rules={PICK_UP_RULES} />
            </div>
          </section>

          <AgreeCheckbox checked={agreed} onChange={setAgreed} error={agreeError}>
            I have read and agree to the {PICK_UP_RULES_TITLE.toLowerCase()}.
          </AgreeCheckbox>

          <FormError message={error} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className={cx(secondaryButtonClass, 'px-5 py-2.5 text-sm')}>
              Cancel
            </button>
            <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm disabled:opacity-60')}>
              <HandCoins className="h-4 w-4" /> {submitting ? 'Picking up…' : 'Pick up job'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PriceChoice({ active, onClick, title, text }: { active: boolean; onClick: () => void; title: string; text: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'rounded-xl px-4 py-3 text-left ring-1 transition',
        active
          ? 'bg-accent-50 ring-2 ring-accent-600 dark:bg-accent-500/10 dark:ring-accent-400'
          : 'bg-white ring-ink-200 hover:ring-ink-300 dark:bg-ink-900 dark:ring-ink-700 dark:hover:ring-ink-600',
      )}
    >
      <span className="block text-sm font-bold text-ink-900 dark:text-white">{title}</span>
      <span className="mt-0.5 block text-xs text-ink-500 dark:text-ink-400">{text}</span>
    </button>
  );
}
