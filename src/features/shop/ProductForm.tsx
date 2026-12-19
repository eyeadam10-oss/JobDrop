import { useState, type FormEvent } from 'react';
import { Eye, PackageCheck, Save, Truck } from 'lucide-react';
import { CheckOption } from '@/components/ui/CheckOption';
import { Field, FormError } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import ListingPhotosField from '@/features/market/ListingPhotosField';
import { CONDITIONS, MARKET_CATEGORIES } from '@/features/market/marketOptions';
import { cx, errorMessage, formatPrice, parsePrice } from '@/lib/utils';
import type { ItemCondition, ListingPhoto, MarketCategory, NewShopProduct, ShopProduct } from '@/types';
import { MAX_DELIVERY_PRICE, MAX_PRODUCT_PRICE } from './shopOptions';
import { shopPhotoUrl } from './shopPhotos';

interface FormState {
  category: MarketCategory | '';
  title: string;
  description: string;
  condition: ItemCondition | '';
  price: string;
  stock: string;
  delivers: boolean;
  deliveryPrice: string;
  collects: boolean;
  collectionNote: string;
  published: boolean;
}

const EMPTY_FORM: FormState = {
  category: '',
  title: '',
  description: '',
  condition: 'new',
  price: '',
  stock: '1',
  delivers: true,
  deliveryPrice: '',
  collects: false,
  collectionNote: '',
  published: true,
};

const fromProduct = (product: ShopProduct): FormState => ({
  category: product.category,
  title: product.title,
  description: product.description,
  condition: product.condition,
  price: String(product.price),
  stock: String(product.stock),
  delivers: product.deliveryPrice !== null,
  deliveryPrice: product.deliveryPrice === null ? '' : String(product.deliveryPrice),
  collects: product.collectionAvailable,
  collectionNote: product.collectionNote,
  published: product.published,
});

interface Props {
  /** Editing a product: the form starts with its details. */
  initial?: ShopProduct;
  onSubmit: (input: NewShopProduct, photos: ListingPhoto[]) => Promise<void>;
  onCancel: () => void;
}

/** Admin Control → Shop products: add or change a product. */
export default function ProductForm({ initial, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState<FormState>(() => (initial ? fromProduct(initial) : EMPTY_FORM));
  const [photos, setPhotos] = useState<ListingPhoto[]>(() => initial?.photos.map((path): ListingPhoto => ({ kind: 'saved', path })) ?? []);
  const [error, setError] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [saving, setSaving] = useState(false);

  const update = <K extends keyof FormState>(field: K, value: FormState[K]) => setForm((current) => ({ ...current, [field]: value }));

  const check = (): { problem: string } | { input: NewShopProduct } => {
    const price = parsePrice(form.price);
    const delivery = form.delivers ? parsePrice(form.deliveryPrice) : null;
    const stock = Number(form.stock);
    if (!form.category) return { problem: 'Choose a section for the product.' };
    if (form.title.trim().length < 3) return { problem: 'Give the product a title of at least 3 characters.' };
    if (!form.condition) return { problem: 'Choose the condition.' };
    if (price === null || Number.isNaN(price) || price <= 0) return { problem: 'Enter a price, like 24.99.' };
    if (price > MAX_PRODUCT_PRICE) return { problem: `Enter a price of up to ${formatPrice(MAX_PRODUCT_PRICE)}.` };
    if (!form.stock.trim() || !Number.isInteger(stock) || stock < 0 || stock > 100_000) return { problem: 'Enter how many are in stock, as a whole number (0 or more).' };
    if (!form.delivers && !form.collects) return { problem: 'Tick delivery, collection or both, so customers can get it.' };
    if (form.delivers && (delivery === null || Number.isNaN(delivery))) return { problem: 'Enter the delivery price, or 0 for free delivery.' };
    if (delivery !== null && delivery > MAX_DELIVERY_PRICE) return { problem: `Enter a delivery price of up to ${formatPrice(MAX_DELIVERY_PRICE)}.` };
    if (form.description.trim().length < 20) return { problem: 'Add a description of at least 20 characters.' };
    return {
      input: {
        category: form.category,
        title: form.title.trim(),
        description: form.description.trim(),
        condition: form.condition,
        price,
        deliveryPrice: form.delivers ? delivery : null,
        collectionAvailable: form.collects,
        collectionNote: form.collects ? form.collectionNote.trim() : '',
        stock,
        published: form.published,
      },
    };
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = check();
    const noPhotos = photos.length === 0;
    setError('problem' in result ? result.problem : '');
    setPhotoError(noPhotos ? 'Add at least one photo.' : '');
    if ('problem' in result || noPhotos) return;

    setSaving(true);
    try {
      await onSubmit(result.input, photos);
    } catch (caught) {
      setError(errorMessage(caught));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-2xl border border-accent-200 bg-accent-50/40 p-4 sm:p-5 dark:border-accent-500/30 dark:bg-accent-500/5">
      <h3 className="text-base font-bold text-ink-900 dark:text-white">{initial ? `Edit "${initial.title}"` : 'Add a product'}</h3>

      <Field label="Section" required group>
        <div className="flex flex-wrap gap-2">
          {MARKET_CATEGORIES.map((category) => (
            <Pill key={category.value} size="sm" active={form.category === category.value} onClick={() => update('category', category.value)}>
              <category.icon className="h-3.5 w-3.5" /> {category.label}
            </Pill>
          ))}
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Title" required className="sm:col-span-3">
          <input value={form.title} onChange={(event) => update('title', event.target.value)} maxLength={80} placeholder="e.g. Snickers work trousers, size 34R" className={inputClass} />
        </Field>
        <Field label="Condition" required>
          <select value={form.condition} onChange={(event) => update('condition', event.target.value as ItemCondition | '')} className={inputClass}>
            {CONDITIONS.map((condition) => (
              <option key={condition.value} value={condition.value}>
                {condition.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Price" required>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-500 dark:text-ink-400">£</span>
            <input value={form.price} onChange={(event) => update('price', event.target.value)} inputMode="decimal" placeholder="e.g. 24.99" className={cx(inputClass, 'pl-7')} />
          </div>
        </Field>
        <Field label="In stock" required hint="0 shows it as sold out">
          <input value={form.stock} onChange={(event) => update('stock', event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" className={inputClass} />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <CheckOption
            checked={form.delivers}
            onChange={(checked) => update('delivers', checked)}
            icon={<Truck className="h-4 w-4 text-accent-700 dark:text-accent-400" />}
            label="Can be delivered"
            description="To UK addresses. Each order pays one delivery charge: the highest in the basket."
          />
          {form.delivers && (
            <Field label="Delivery price" hint="0 for free delivery">
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-500 dark:text-ink-400">£</span>
                <input value={form.deliveryPrice} onChange={(event) => update('deliveryPrice', event.target.value)} inputMode="decimal" placeholder="e.g. 4.99" className={cx(inputClass, 'pl-7')} />
              </div>
            </Field>
          )}
        </div>
        <div className="space-y-2">
          <CheckOption
            checked={form.collects}
            onChange={(checked) => update('collects', checked)}
            icon={<PackageCheck className="h-4 w-4 text-accent-700 dark:text-accent-400" />}
            label="Can be collected"
            description="Free. You contact the buyer to arrange a time."
          />
          {form.collects && (
            <Field label="Where from?" hint="Optional, shown to buyers">
              <input value={form.collectionNote} onChange={(event) => update('collectionNote', event.target.value)} maxLength={120} placeholder="e.g. Collect from Bristol, BS7" className={inputClass} />
            </Field>
          )}
        </div>
      </div>

      <Field label="Description" required>
        <textarea
          value={form.description}
          onChange={(event) => update('description', event.target.value)}
          rows={5}
          maxLength={3000}
          placeholder="What it is, brand and model, size, condition (for used items, any marks or wear), and what's included."
          className={inputClass}
        />
      </Field>

      <Field label="Photos" required group>
        <ListingPhotosField
          photos={photos}
          photoUrl={shopPhotoUrl}
          onChange={(next) => {
            setPhotos(next);
            if (next.length > 0) setPhotoError('');
          }}
          error={photoError}
        />
      </Field>

      <CheckOption
        checked={form.published}
        onChange={(checked) => update('published', checked)}
        icon={<Eye className="h-4 w-4 text-accent-700 dark:text-accent-400" />}
        label="Show in the Shop"
        description="Untick to keep it hidden while you get it ready."
      />

      <FormError message={error} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={saving} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm disabled:opacity-60')}>
          <Save className="h-4 w-4" /> {saving ? 'Saving…' : initial ? 'Save changes' : 'Add to the Shop'}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className={cx(secondaryButtonClass, 'px-5 py-2.5 text-sm')}>
          Cancel
        </button>
      </div>
    </form>
  );
}
