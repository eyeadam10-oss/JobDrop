import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Hammer, Images, Loader2, MessageSquareText, PackagePlus, PackageSearch, Sparkles } from 'lucide-react';
import { EmptyState, NoResults } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Photo } from '@/components/ui/Photo';
import { PhotoGallery } from '@/components/ui/PhotoGallery';
import { Pill } from '@/components/ui/Pill';
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { formatPence } from '@/features/shop/shopOptions';
import { cx } from '@/lib/utils';
import type { BuildNeed, BuildProduct } from '@/types';
import { buildPhotoUrl, type BuildProductsApi } from './buildData';
import { BUILD_NEEDS, BUILD_NEED_LABELS, READY_MADE_DESCRIPTION } from './buildOptions';
import { BuyBox } from './BuyBox';

const iconFor = (category: BuildNeed) => BUILD_NEEDS.find((need) => need.id === category)?.icon ?? Sparkles;

interface Props {
  api: BuildProductsApi;
  /** The product shown on its own (/build/ready/<id>), or null for the list. */
  openId: string | null;
  onOpen: (id: string | null) => void;
  /** "I'd like this with changes": opens the message form about this product. */
  onAskChanges: (productId: string) => void;
  onContact: () => void;
  /** For the JobDrop team: opens Admin Control → Ready-made products. */
  onManage?: () => void;
}

/** JobDrop Build → Ready-made: products the team has already built, to buy by card. */
export default function ReadyMadePage({ api, openId, onOpen, onAskChanges, onContact, onManage }: Props) {
  const [category, setCategory] = useState<BuildNeed | 'all'>('all');
  const shown = useMemo(() => api.products.filter((product) => product.published), [api.products]);
  const categories = useMemo(() => BUILD_NEEDS.filter((need) => shown.some((product) => product.category === need.id)), [shown]);
  const listed = category === 'all' ? shown : shown.filter((product) => product.category === category);

  const header = (
    <PageHeader
      eyebrow="JobDrop Build"
      eyebrowIcon={<Hammer />}
      title="Ready-made"
      description={READY_MADE_DESCRIPTION}
      actions={
        onManage && (
          <button type="button" onClick={onManage} className={cx(secondaryButtonClass, 'whitespace-nowrap px-4 py-2 text-sm')}>
            <PackagePlus className="h-4 w-4" /> Add or edit products
          </button>
        )
      }
    />
  );

  if (api.notSetUp) {
    return (
      <div className="space-y-6">
        {header}
        <p className={cx(cardClass, 'p-5 text-sm text-ink-600 dark:text-ink-300')}>Ready-made products are not switched on yet. Please check back soon.</p>
      </div>
    );
  }
  if (!api.loaded) {
    return (
      <div className="space-y-6">
        {header}
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading products…
        </p>
      </div>
    );
  }

  const open = openId ? shown.find((product) => product.id === openId) : undefined;
  if (openId) {
    return open ? (
      <ProductView product={open} onBack={() => onOpen(null)} onAskChanges={() => onAskChanges(open.id)} />
    ) : (
      <div className="space-y-6">
        {header}
        <EmptyState
          icon={PackageSearch}
          title="This product isn't available"
          text="It may have been taken off JobDrop Build. Have a look at the others, or tell us what you need."
          action={
            <button type="button" onClick={() => onOpen(null)} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}>
              See all ready-made products
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}
      {api.loadError && (
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          Products couldn't load ({api.loadError}). Check your connection and reload the page.
        </p>
      )}

      {shown.length === 0 ? (
        <EmptyState
          icon={PackageSearch}
          title="No ready-made products yet"
          text="We are adding them soon. In the meantime, tell us what you need and we will build it for you."
          action={
            <button type="button" onClick={onContact} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}>
              Message the team
            </button>
          }
        />
      ) : (
        <>
          {categories.length > 1 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Kind of product">
              <Pill size="sm" active={category === 'all'} onClick={() => setCategory('all')}>
                All <span className="opacity-70">{shown.length}</span>
              </Pill>
              {categories.map((need) => (
                <Pill key={need.id} size="sm" active={category === need.id} onClick={() => setCategory(need.id)}>
                  <need.icon className="h-3.5 w-3.5" /> {need.label}
                </Pill>
              ))}
            </div>
          )}
          {listed.length === 0 ? (
            <NoResults>Nothing in this section right now.</NoResults>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {listed.map((product) => (
                <ProductCard key={product.id} product={product} onOpen={() => onOpen(product.id)} />
              ))}
            </ul>
          )}
          <ChangesCard onClick={onContact} text="Need something a little different? Tell us what you would like changed, added or taken off, and we will give you a price for your business." />
        </>
      )}
    </div>
  );
}

function ProductCard({ product, onOpen }: { product: BuildProduct; onOpen: () => void }) {
  const Icon = iconFor(product.category);
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:border-accent-400 hover:shadow-md dark:border-ink-800 dark:bg-ink-900 dark:hover:border-accent-500/60"
      >
        <span className="relative block aspect-[4/3] overflow-hidden bg-ink-100 dark:bg-ink-800">
          <Photo
            photo={{ src: product.photos[0] ? buildPhotoUrl(product.photos[0]) : '', alt: product.title }}
            fallbackIcon={Icon}
            className="h-full w-full transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
          {product.photos.length > 1 && (
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-ink-950/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">
              <Images className="h-3 w-3" aria-hidden /> {product.photos.length}
              <span className="sr-only">photos</span>
            </span>
          )}
        </span>
        <span className="flex flex-1 flex-col p-4">
          <span className="font-display text-xl font-semibold text-ink-900 dark:text-white">{formatPence(product.pricePence)}</span>
          <span className="mt-0.5 line-clamp-2 text-sm font-bold text-ink-900 dark:text-white">{product.title}</span>
          {product.summary && <span className="mt-1 line-clamp-2 text-sm text-ink-600 dark:text-ink-400">{product.summary}</span>}
          <span className="mt-auto flex flex-wrap gap-1.5 pt-3">
            <span className="inline-flex items-center gap-1 rounded-md bg-ink-100 px-2 py-0.5 text-[11px] font-semibold text-ink-700 dark:bg-ink-800 dark:text-ink-200">
              <Icon className="h-3 w-3" aria-hidden /> {BUILD_NEED_LABELS[product.category]}
            </span>
            {product.downloadName && (
              <span className="rounded-md bg-accent-500/15 px-2 py-0.5 text-[11px] font-semibold text-accent-800 dark:text-accent-300">Instant download</span>
            )}
          </span>
        </span>
      </button>
    </li>
  );
}

function ProductView({ product, onBack, onAskChanges }: { product: BuildProduct; onBack: () => void; onAskChanges: () => void }) {
  const Icon = iconFor(product.category);
  return (
    <div className="space-y-5">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-700 hover:underline dark:text-accent-400">
        <ArrowLeft className="h-4 w-4" /> All ready-made products
      </button>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <article className={cx(cardClass, 'overflow-hidden')}>
          {product.photos.length > 0 ? (
            <PhotoGallery urls={product.photos.map(buildPhotoUrl)} alt={product.title} fallbackIcon={Icon} />
          ) : (
            <div className="flex aspect-[16/7] items-center justify-center bg-ink-900 text-accent-400">
              <Icon className="h-14 w-14" />
            </div>
          )}
          <div className="space-y-4 p-5 sm:p-7">
            <div>
              <p className="eyebrow flex items-center gap-1.5 text-accent-700 dark:text-accent-400">
                <Icon className="h-3.5 w-3.5" /> {BUILD_NEED_LABELS[product.category]}
              </p>
              <h1 className="mt-1.5 font-display text-3xl font-semibold text-ink-900 dark:text-white">{product.title}</h1>
              {product.summary && <p className="mt-1.5 text-ink-600 dark:text-ink-300">{product.summary}</p>}
            </div>
            <p className="whitespace-pre-line leading-relaxed text-ink-700 dark:text-ink-300">{product.description}</p>
            {product.includes.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-ink-900 dark:text-white">What's included</h2>
                <ul className="mt-2 space-y-1.5">
                  {product.includes.map((point) => (
                    <li key={point} className="flex items-start gap-2 text-sm text-ink-700 dark:text-ink-200">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-500/15 text-accent-700 dark:text-accent-400">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </article>

        <div className="space-y-4 lg:sticky lg:top-6">
          <BuyBox pricePence={product.pricePence} downloadName={product.downloadName} target={{ productId: product.id }} />
          <ChangesCard
            onClick={onAskChanges}
            text="Want it changed for your business: something added, changed or taken off? Tell us, and we will set a price just for you, also paid by card."
          />
        </div>
      </div>
    </div>
  );
}

function ChangesCard({ text, onClick }: { text: string; onClick: () => void }) {
  return (
    <div className={cx(cardClass, 'flex flex-col gap-3 p-4 sm:flex-row sm:items-center lg:flex-col lg:items-start')}>
      <p className="flex-1 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{text}</p>
      <button type="button" onClick={onClick} className={cx(secondaryButtonClass, 'shrink-0 px-4 py-2 text-sm')}>
        <MessageSquareText className="h-4 w-4" /> Ask for changes
      </button>
    </div>
  );
}
