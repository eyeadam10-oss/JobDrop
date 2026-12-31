import { useState, type FormEvent } from 'react';
import { CreditCard, Package, Phone, Save, Send } from 'lucide-react';
import { CheckOption } from '@/components/ui/CheckOption';
import { FeeNote } from '@/components/ui/FeeNote';
import { Field, FormError } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { AgreeCheckbox } from '@/components/ui/Rules';
import { cardClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { FeePrice } from '@/features/fees/FeeParts';
import { postsText, usePostingFees } from '@/features/fees/postingFees';
import { noCommissionText, POSTING_FEES } from '@/lib/listing';
import { cx, errorMessage, formatPrice, parsePrice } from '@/lib/utils';
import type { ItemCondition, ListingPhoto, MarketCategory, MarketListing, NewMarketListing, VehicleType } from '@/types';
import ListingPhotosField from './ListingPhotosField';
import { CONDITIONS, MARKET_CATEGORIES, MAX_LISTING_PRICE, SELL_RULES_TITLE, VEHICLE_TYPES } from './marketOptions';

interface FormState {
  category: MarketCategory | '';
  vehicleType: VehicleType | '';
  title: string;
  description: string;
  condition: ItemCondition | '';
  price: string;
  location: string;
  vehicleYear: string;
  vehicleMileage: string;
  showPhone: boolean;
}

const EMPTY_FORM: FormState = {
  category: '',
  vehicleType: '',
  title: '',
  description: '',
  condition: '',
  price: '',
  location: '',
  vehicleYear: '',
  vehicleMileage: '',
  showPhone: false,
};

const fromListing = (listing: MarketListing): FormState => ({
  category: listing.category,
  vehicleType: listing.vehicleType ?? '',
  title: listing.title,
  description: listing.description,
  condition: listing.condition,
  price: String(listing.price),
  location: listing.location,
  vehicleYear: listing.vehicleYear ? String(listing.vehicleYear) : '',
  vehicleMileage: listing.vehicleMileage,
  showPhone: listing.showPhone,
});

const TITLE_EXAMPLES: Record<MarketCategory | '', string> = {
  '': 'e.g. Makita 18V combi drill with 2 batteries',
  vehicles: 'e.g. Ford Transit Custom 280 L1, 2019',
  tools: 'e.g. Makita 18V combi drill with 2 batteries',
  workwear: 'e.g. Snickers work trousers, size 34R',
  equipment: 'e.g. 3-section aluminium ladder, 4.5 m',
  other: 'e.g. Van roof rack, fits most medium vans',
};

const DESCRIPTION_HINTS: Record<MarketCategory | '', string> = {
  '': 'What it is, its condition, any faults, what is included, and how the buyer can collect it.',
  vehicles:
    'Make and model, engine and fuel, gearbox, payload, service history, MOT, number of owners, any faults or damage, and whether there is outstanding finance.',
  tools: 'Make and model, how much it has been used, any faults, and what comes with it (batteries, charger, case).',
  workwear: 'Brand, size, colour, how much it has been worn, and any safety rating (for example EN ISO 20345 for boots).',
  equipment: 'What it is, its size or capacity, its condition, any faults, and how the buyer can collect it.',
  other: 'What it is, its condition, any faults, what is included, and how the buyer can collect it.',
};

interface Props {
  onSubmit: (input: NewMarketListing, photos: ListingPhoto[]) => Promise<void>;
  /** The seller's phone number from their account; empty if they have none. */
  phone: string;
  /** Editing an item already listed: the form starts with its details and saves without the rules tick box or payment. */
  initial?: MarketListing;
  onCancel?: () => void;
}

export default function ListingForm({ onSubmit, phone, initial, onCancel }: Props) {
  const editing = initial !== undefined;
  const fees = usePostingFees();
  const now = fees.fee('listing');
  const fee = { ...POSTING_FEES.listing, free: now.free, price: now.price };
  /** Bundle posts left: a new item is published with one of these instead of paying (see postListing in App.tsx). Not used while listing is free. */
  const bundleLeft = editing || fee.free ? 0 : fees.credits.listing;
  const [form, setForm] = useState<FormState>(() => (initial ? fromListing(initial) : EMPTY_FORM));
  const [photos, setPhotos] = useState<ListingPhoto[]>(() => initial?.photos.map((path): ListingPhoto => ({ kind: 'saved', path })) ?? []);
  const [error, setError] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [agreeError, setAgreeError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isVehicle = form.category === 'vehicles';
  const thisYear = new Date().getFullYear();

  const update = <K extends keyof FormState>(field: K, value: FormState[K]) => setForm((current) => ({ ...current, [field]: value }));

  /** The first problem with the form, or the listing it describes. */
  const check = (): { problem: string } | { input: NewMarketListing } => {
    const price = parsePrice(form.price);
    const year = form.vehicleYear.trim() ? Number(form.vehicleYear.trim()) : null;
    if (!form.category) return { problem: 'Choose what kind of item you are selling.' };
    if (isVehicle && !form.vehicleType) return { problem: 'Choose the type of vehicle.' };
    if (form.title.trim().length < 3) return { problem: 'Give your item a title of at least 3 characters.' };
    if (!form.condition) return { problem: 'Choose the condition of the item.' };
    if (price === null || Number.isNaN(price) || price <= 0) return { problem: 'Enter an asking price, like 250 or 8500.' };
    if (price > MAX_LISTING_PRICE) return { problem: `Enter a price of up to ${formatPrice(MAX_LISTING_PRICE)}.` };
    if (form.location.trim().length < 2) return { problem: 'Add the town and postcode area where the item is, e.g. Leeds, LS11.' };
    if (isVehicle && year !== null && (!Number.isInteger(year) || year < 1900 || year > thisYear + 1)) {
      return { problem: `Enter the year as four digits, like ${thisYear - 5}.` };
    }
    if (form.description.trim().length < 20) return { problem: 'Add a description of at least 20 characters.' };
    return {
      input: {
        category: form.category,
        vehicleType: isVehicle && form.vehicleType ? form.vehicleType : null,
        title: form.title.trim(),
        description: form.description.trim(),
        condition: form.condition,
        price,
        location: form.location.trim(),
        vehicleYear: isVehicle ? year : null,
        vehicleMileage: isVehicle ? form.vehicleMileage.trim() : '',
        showPhone: form.showPhone && phone.trim() !== '',
      },
    };
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = check();
    const noPhotos = photos.length === 0;
    const needsAgreement = !editing && !agreed;
    setError('problem' in result ? result.problem : '');
    setPhotoError(noPhotos ? 'Add at least one photo of the item.' : '');
    setAgreeError(needsAgreement ? 'Please tick the box to agree to the rules before you continue.' : '');
    if ('problem' in result || noPhotos || needsAgreement) return;

    setSubmitting(true);
    try {
      await onSubmit(result.input, photos);
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className={cx(!editing && cardClass, !editing && 'p-5 sm:p-7')}>
      {!editing && (
        <div className="mb-5">
          <h2 className="text-lg font-bold text-ink-900 dark:text-white">Sell an item</h2>
          <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">Clear photos and honest details help your item sell faster.</p>
        </div>
      )}

      <Field label="What are you selling?" required group>
        <div className="flex flex-wrap gap-2">
          {MARKET_CATEGORIES.map((category) => (
            <Pill key={category.value} size="sm" active={form.category === category.value} onClick={() => update('category', category.value)}>
              <category.icon className="h-3.5 w-3.5" /> {category.label}
            </Pill>
          ))}
        </div>
        {form.category && <p className="mt-2 text-xs text-ink-500 dark:text-ink-400">{MARKET_CATEGORIES.find((category) => category.value === form.category)?.hint}</p>}
        {isVehicle && (
          <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">Work vehicles only: ordinary cars can't be listed.</p>
        )}
      </Field>

      {isVehicle && (
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Type of vehicle" required>
            <select value={form.vehicleType} onChange={(event) => update('vehicleType', event.target.value as VehicleType | '')} className={inputClass}>
              <option value="">Choose…</option>
              {VEHICLE_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Year" hint="Optional">
            <input
              value={form.vehicleYear}
              onChange={(event) => update('vehicleYear', event.target.value.replace(/\D/g, '').slice(0, 4))}
              inputMode="numeric"
              placeholder={`e.g. ${thisYear - 5}`}
              className={inputClass}
            />
          </Field>
          <Field label="Mileage or hours" hint="Optional">
            <input
              value={form.vehicleMileage}
              onChange={(event) => update('vehicleMileage', event.target.value)}
              maxLength={40}
              placeholder="e.g. 85,000 miles"
              className={inputClass}
            />
          </Field>
        </div>
      )}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Title" required className="sm:col-span-2">
          <input value={form.title} onChange={(event) => update('title', event.target.value)} maxLength={80} placeholder={TITLE_EXAMPLES[form.category]} className={inputClass} />
        </Field>
        <Field label="Condition" required>
          <select value={form.condition} onChange={(event) => update('condition', event.target.value as ItemCondition | '')} className={inputClass}>
            <option value="">Choose…</option>
            {CONDITIONS.map((condition) => (
              <option key={condition.value} value={condition.value}>
                {condition.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Asking price" required>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-500 dark:text-ink-400">£</span>
            <input value={form.price} onChange={(event) => update('price', event.target.value)} inputMode="decimal" placeholder="e.g. 250" className={cx(inputClass, 'pl-7')} />
          </div>
        </Field>
        <Field label="Where is it?" required className="sm:col-span-2">
          <input value={form.location} onChange={(event) => update('location', event.target.value)} maxLength={80} placeholder="Town and postcode area, e.g. Leeds, LS11" className={inputClass} />
        </Field>
        <Field label="Description" required className="sm:col-span-2">
          <textarea
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            rows={6}
            maxLength={3000}
            placeholder={DESCRIPTION_HINTS[form.category]}
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="Photos" required group className="mt-4">
        <ListingPhotosField photos={photos} onChange={(next) => { setPhotos(next); if (next.length > 0) setPhotoError(''); }} error={photoError} />
      </Field>

      <div className="mt-5">
        {phone.trim() ? (
          <CheckOption
            checked={form.showPhone}
            onChange={(checked) => update('showPhone', checked)}
            icon={<Phone className="h-4 w-4 text-accent-700 dark:text-accent-400" />}
            label="Show my phone number"
            description={`Logged-in members can tap "Show phone number" on your item to see ${phone.trim()}. Otherwise buyers can only message you in Chat.`}
          />
        ) : (
          <p className="rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs text-ink-500 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-400">
            Buyers will message you in Chat. To let them call you too, add a phone number in Settings, then edit this item.
          </p>
        )}
      </div>

      {!editing && (
        <div className="mt-5 space-y-4">
          <AgreeCheckbox checked={agreed} onChange={setAgreed} error={agreeError}>
            I have read and agree to the {SELL_RULES_TITLE.toLowerCase()} above.
          </AgreeCheckbox>
          {fee.free ? (
            <FeeNote>
              Listing an item is <strong>free</strong> right now. It goes on the Market as soon as you list it and stays there {fee.duration}.
              Editing it is free. JobDrop takes no commission when your item sells: you keep the full price.
            </FeeNote>
          ) : bundleLeft > 0 ? (
            <FeeNote>
              You have <strong>{postsText('listing', bundleLeft)}</strong> left in your bundle, so this one is already paid for: it goes on the
              Market as soon as you post it and stays there {fee.duration}. Editing it is free. JobDrop takes no commission when it sells, and you
              keep the full price.
            </FeeNote>
          ) : (
            <FeeNote>
              Listing an item costs <FeePrice kind="listing" /> and it stays on the Market {fee.duration}. You pay by card on Stripe's secure
              page, and your item goes live as soon as the payment goes through. Editing it is free. If you don't finish paying, it's saved as a
              draft in My Listings. {noCommissionText(fee)}
            </FeeNote>
          )}
        </div>
      )}

      <FormError message={error} className="mt-4" />
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'px-5 py-3 text-sm disabled:opacity-60')}>
          {editing ? (
            <>
              <Save className="h-4 w-4" /> {submitting ? 'Saving…' : 'Save changes'}
            </>
          ) : bundleLeft > 0 ? (
            <>
              <Package className="h-4 w-4" /> {submitting ? 'Uploading photos and publishing…' : `Post with your bundle (${bundleLeft} left)`}
            </>
          ) : (
            <>
              {fee.free ? <Send className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
              {fee.free
                ? submitting
                  ? 'Uploading photos…'
                  : 'List it for free'
                : submitting
                  ? 'Uploading photos and opening secure payment…'
                  : `Continue to payment · ${fee.price}`}
            </>
          )}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={submitting} className={cx(secondaryButtonClass, 'px-5 py-3 text-sm')}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
