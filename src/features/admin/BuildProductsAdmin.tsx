import { useState, type FormEvent } from 'react';
import { Download, Eye, EyeOff, FileUp, PackagePlus, PackageSearch, Pencil, Save, Trash2, X } from 'lucide-react';
import { CheckOption } from '@/components/ui/CheckOption';
import { Field, FormError } from '@/components/ui/Field';
import { Photo } from '@/components/ui/Photo';
import { Pill } from '@/components/ui/Pill';
import { dangerOutlineButtonClass, fileInputClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { buildPhotoUrl, DOWNLOAD_ACCEPT, DOWNLOAD_MAX_BYTES, openBuildDownload, type BuildProductsApi } from '@/features/build/buildData';
import { BUILD_NEED_LABELS, BUILD_NEEDS } from '@/features/build/buildOptions';
import ListingPhotosField from '@/features/market/ListingPhotosField';
import { formatPence } from '@/features/shop/shopOptions';
import { cx, errorMessage, parsePrice } from '@/lib/utils';
import type { BuildDownload, BuildNeed, BuildProduct, ListingPhoto, NewBuildProduct } from '@/types';
import { EmptyHub } from './AdminHubs';

/** Admin Control → JobDrop Build → Ready-made products: add, change, show or hide, and remove. */
export function BuildProductsHub({ api }: { api: BuildProductsApi }) {
  const [editing, setEditing] = useState<BuildProduct | 'new' | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState('');

  if (api.notSetUp) return <EmptyHub icon={PackageSearch} text="Ready-made products aren't set up in the database yet. Run supabase/017_build_products.sql in Supabase." />;
  if (!api.loaded) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading products…</p>;

  if (editing) {
    return (
      <BuildProductForm
        initial={editing === 'new' ? undefined : editing}
        onCancel={() => setEditing(null)}
        onSubmit={async (input, photos, download) => {
          if (editing === 'new') await api.add(input, photos, download);
          else await api.update(editing.id, input, photos, download);
          setEditing(null);
        }}
      />
    );
  }

  const run = async (id: string, action: () => Promise<void>) => {
    setBusyId(id);
    setError('');
    try {
      await action();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyId(null);
      setConfirmId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-ink-500 dark:text-ink-400">
          Shown products appear on JobDrop Build → Ready-made, where logged-in members can buy them by card. A product can include a file (e.g. a
          spreadsheet) that buyers download straight after paying.
        </p>
        <button type="button" onClick={() => setEditing('new')} className={cx(primaryButtonClass, 'px-4 py-2 text-sm')}>
          <PackagePlus className="h-4 w-4" /> Add a product
        </button>
      </div>
      <FormError message={error} />

      {api.products.length === 0 ? (
        <EmptyHub icon={PackageSearch} text="No ready-made products yet. Add the first one: a tool or spreadsheet you have already built." />
      ) : (
        <ul className="space-y-3">
          {api.products.map((product) => {
            const busy = busyId === product.id;
            return (
              <li key={product.id} className="rounded-xl border border-ink-200 p-3 dark:border-ink-700 sm:p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg bg-ink-100 dark:bg-ink-800">
                      <Photo photo={{ src: product.photos[0] ? buildPhotoUrl(product.photos[0]) : '', alt: '' }} fallbackIcon={PackageSearch} className="h-full w-full" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-ink-900 dark:text-white">{product.title}</p>
                      <p className="mt-0.5 text-xs text-ink-600 dark:text-ink-300">
                        {formatPence(product.pricePence)} · {BUILD_NEED_LABELS[product.category]}
                        {product.downloadName && ` · download: ${product.downloadName}`}
                      </p>
                      <span
                        className={cx(
                          'mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold',
                          product.published
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300',
                        )}
                      >
                        {product.published ? 'Shown' : 'Hidden'}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button type="button" onClick={() => setEditing(product)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void run(product.id, () => api.setPublished(product.id, !product.published))}
                      className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-60')}
                    >
                      {product.published ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
                      {product.published ? 'Hide' : 'Show'}
                    </button>
                    {confirmId === product.id ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void run(product.id, () => api.remove(product.id))}
                          className={cx(dangerOutlineButtonClass, 'px-3 py-1.5 text-xs disabled:opacity-60')}
                        >
                          Yes, remove
                        </button>
                        <button type="button" onClick={() => setConfirmId(null)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
                          Keep it
                        </button>
                      </>
                    ) : (
                      <button type="button" onClick={() => setConfirmId(product.id)} className={cx(dangerOutlineButtonClass, 'px-3 py-1.5 text-xs')}>
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

interface FormState {
  category: BuildNeed | '';
  title: string;
  price: string;
  summary: string;
  description: string;
  includes: string;
  published: boolean;
}

const fromProduct = (product: BuildProduct): FormState => ({
  category: product.category,
  title: product.title,
  price: (product.pricePence / 100).toFixed(2).replace(/\.00$/, ''),
  summary: product.summary,
  description: product.description,
  includes: product.includes.join('\n'),
  published: product.published,
});

const EMPTY: FormState = { category: '', title: '', price: '', summary: '', description: '', includes: '', published: true };

function BuildProductForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: BuildProduct;
  onSubmit: (input: NewBuildProduct, photos: ListingPhoto[], download: BuildDownload) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<FormState>(() => (initial ? fromProduct(initial) : EMPTY));
  const [photos, setPhotos] = useState<ListingPhoto[]>(() => initial?.photos.map((path): ListingPhoto => ({ kind: 'saved', path })) ?? []);
  const [download, setDownload] = useState<BuildDownload>(() =>
    initial?.downloadPath && initial.downloadName ? { kind: 'saved', path: initial.downloadPath, name: initial.downloadName } : null,
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  const check = (): { problem: string } | { input: NewBuildProduct } => {
    const price = parsePrice(form.price);
    const includes = form.includes
      .split('\n')
      .map((line) => line.replace(/^[\s•*-]+/, '').trim())
      .filter(Boolean);
    if (!form.category) return { problem: 'Choose what kind of product it is.' };
    if (form.title.trim().length < 3) return { problem: 'Give the product a title of at least 3 characters.' };
    if (price === null || Number.isNaN(price) || price < 1) return { problem: 'Enter a price of at least £1, like 49 or 149.99.' };
    if (price > 100_000) return { problem: 'Enter a price of up to £100,000.' };
    if (form.description.trim().length < 20) return { problem: 'Add a description of at least 20 characters.' };
    if (includes.length > 12) return { problem: '"What\'s included" can have up to 12 lines.' };
    if (includes.some((line) => line.length > 200)) return { problem: 'Each "What\'s included" line can be up to 200 characters.' };
    return {
      input: {
        category: form.category,
        title: form.title.trim(),
        summary: form.summary.trim(),
        description: form.description.trim(),
        pricePence: Math.round(price * 100),
        includes,
        published: form.published,
      },
    };
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = check();
    setError('problem' in result ? result.problem : '');
    if ('problem' in result) return;
    setSaving(true);
    try {
      await onSubmit(result.input, photos, download);
    } catch (caught) {
      setError(errorMessage(caught));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-2xl border border-accent-200 bg-accent-50/40 p-4 sm:p-5 dark:border-accent-500/30 dark:bg-accent-500/5">
      <h3 className="text-base font-bold text-ink-900 dark:text-white">{initial ? `Edit "${initial.title}"` : 'Add a ready-made product'}</h3>

      <Field label="What kind of product" required group>
        <div className="flex flex-wrap gap-2">
          {BUILD_NEEDS.map((need) => (
            <Pill key={need.id} size="sm" active={form.category === need.id} onClick={() => update('category', need.id)}>
              <need.icon className="h-3.5 w-3.5" /> {need.label}
            </Pill>
          ))}
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Title" required className="sm:col-span-2">
          <input value={form.title} onChange={(event) => update('title', event.target.value)} maxLength={80} placeholder="e.g. Staff rota planner" className={inputClass} />
        </Field>
        <Field label="Price" required>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-500 dark:text-ink-400">£</span>
            <input value={form.price} onChange={(event) => update('price', event.target.value)} inputMode="decimal" placeholder="e.g. 49" className={cx(inputClass, 'pl-7')} />
          </div>
        </Field>
        <Field label="One-line summary" hint="shown on the product's card" className="sm:col-span-3">
          <input
            value={form.summary}
            onChange={(event) => update('summary', event.target.value)}
            maxLength={160}
            placeholder="e.g. Plan weekly shifts for up to 30 staff and share them by phone."
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="Description" required>
        <textarea
          value={form.description}
          onChange={(event) => update('description', event.target.value)}
          rows={5}
          maxLength={4000}
          placeholder="What it does, who it is for, and how it works."
          className={inputClass}
        />
      </Field>

      <Field label="What's included" hint="one point per line">
        <textarea
          value={form.includes}
          onChange={(event) => update('includes', event.target.value)}
          rows={4}
          placeholder={'e.g.\nSet up with your business name and logo\nTraining for you and your staff\n12 months of free support'}
          className={inputClass}
        />
      </Field>

      <Field label="Photos or screenshots" hint="optional, up to 6" group>
        <ListingPhotosField photos={photos} photoUrl={buildPhotoUrl} onChange={setPhotos} max={6} showCover />
      </Field>

      <Field label="File to download" hint="optional, e.g. the spreadsheet" group>
        <DownloadField value={download} onChange={setDownload} />
      </Field>

      <CheckOption
        checked={form.published}
        onChange={(checked) => update('published', checked)}
        icon={<Eye className="h-4 w-4 text-accent-700 dark:text-accent-400" />}
        label="Show on the Ready-made page"
        description="Untick to keep it hidden while you get it ready."
      />

      <FormError message={error} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <button type="submit" disabled={saving} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm disabled:opacity-60')}>
          <Save className="h-4 w-4" /> {saving ? 'Saving…' : initial ? 'Save changes' : 'Add the product'}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className={cx(secondaryButtonClass, 'px-5 py-2.5 text-sm')}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function DownloadField({ value, onChange }: { value: BuildDownload; onChange: (value: BuildDownload) => void }) {
  const [error, setError] = useState('');
  if (value) {
    const name = value.kind === 'saved' ? value.name : value.file.name;
    return (
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-ink-200 bg-white p-2.5 text-sm dark:border-ink-700 dark:bg-ink-800">
          <FileUp className="h-4 w-4 text-accent-700 dark:text-accent-400" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate font-semibold text-ink-900 dark:text-white">{name}</span>
          {value.kind === 'saved' && (
            <button
              type="button"
              onClick={() => openBuildDownload(value.path, value.name).catch((caught: unknown) => setError(errorMessage(caught)))}
              className={cx(secondaryButtonClass, 'px-2.5 py-1 text-xs')}
            >
              <Download className="h-3.5 w-3.5" /> Check it
            </button>
          )}
          <button type="button" onClick={() => onChange(null)} className={cx(secondaryButtonClass, 'px-2.5 py-1 text-xs')}>
            <X className="h-3.5 w-3.5" /> {value.kind === 'saved' ? 'Remove from product' : 'Choose another'}
          </button>
        </div>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          {value.kind === 'new'
            ? 'Uploaded when you save.'
            : 'People who already bought this product can still download the file they bought, even if you change or remove it here.'}
        </p>
        <FormError message={error} />
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <input
        type="file"
        accept={DOWNLOAD_ACCEPT}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          if (file.size > DOWNLOAD_MAX_BYTES) {
            setError(`"${file.name}" is too big: files can be up to 20 MB.`);
            return;
          }
          setError('');
          onChange({ kind: 'new', file });
        }}
        className={fileInputClass}
      />
      <p className="text-xs text-ink-500 dark:text-ink-400">Excel, OpenOffice, CSV, PDF, Word or ZIP, up to 20 MB. Only people who paid can download it.</p>
      <FormError message={error} />
    </div>
  );
}
