import { useMemo, useState } from 'react';
import { Loader2, PackagePlus, ShoppingBag, ShoppingBasket } from 'lucide-react';
import { EmptyState, NoResults } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pill } from '@/components/ui/Pill';
import { RulesCard } from '@/components/ui/Rules';
import { compactSelectClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { MARKET_CATEGORIES } from '@/features/market/marketOptions';
import { cx, plural } from '@/lib/utils';
import type { BasketLine, MarketCategory, ShopProduct } from '@/types';
import ProductCard from './ProductCard';
import ProductDetail from './ProductDetail';
import { formatPence, SHOP_DESCRIPTION, SHOP_RULES, SHOP_RULES_TITLE, summariseBasket } from './shopOptions';

type Sort = 'newest' | 'price-low' | 'price-high';

const SORTS: { value: Sort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-low', label: 'Price: low to high' },
  { value: 'price-high', label: 'Price: high to low' },
];

interface Props {
  /** Products in the Shop (hidden ones are left out). */
  products: ShopProduct[];
  basket: BasketLine[];
  loaded: boolean;
  notSetUp: boolean;
  loadError: string;
  onAdd: (productId: string, quantity: number) => void;
  onOpenBasket: () => void;
  /** JobDrop team only: opens Admin Control → Shop products. */
  onManage?: () => void;
}

/** JobDrop Shop → Shop: everything JobDrop sells, with sections, search and sorting. */
export default function ShopPage({ products, basket, loaded, notSetUp, loadError, onAdd, onOpenBasket, onManage }: Props) {
  const [category, setCategory] = useState<MarketCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<Sort>('newest');
  const [openId, setOpenId] = useState<string | null>(null);
  const open = products.find((product) => product.id === openId) ?? null;
  const summary = summariseBasket(basket, products);

  const shown = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = products.filter(
      (product) =>
        (category === 'all' || product.category === category) &&
        (!query || [product.title, product.description].some((text) => text.toLowerCase().includes(query))),
    );
    // Sold-out products go to the end.
    return matches.sort((a, b) => {
      if ((a.available === 0) !== (b.available === 0)) return a.available === 0 ? 1 : -1;
      if (sort === 'price-low') return a.price - b.price;
      if (sort === 'price-high') return b.price - a.price;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [products, category, search, sort]);

  const header = (
    <PageHeader
      eyebrow="JobDrop Shop"
      eyebrowIcon={<ShoppingBag />}
      title="Shop"
      description={SHOP_DESCRIPTION}
      actions={
        onManage && (
          <button type="button" onClick={onManage} className={cx(secondaryButtonClass, 'whitespace-nowrap px-4 py-2 text-sm')}>
            <PackagePlus className="h-4 w-4" /> Add or edit products
          </button>
        )
      }
    />
  );

  if (notSetUp) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState icon={ShoppingBag} title="The Shop is not open yet" text="Check back soon: JobDrop will be selling tools, workwear and equipment here." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}

      {summary.itemCount > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-accent-200 bg-accent-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-accent-500/30 dark:bg-accent-500/10">
          <p className="flex items-center gap-2 text-sm text-ink-700 dark:text-ink-200">
            <ShoppingBasket className="h-5 w-5 text-accent-700 dark:text-accent-400" aria-hidden />
            <span>
              <span className="font-semibold text-ink-900 dark:text-white">Your basket:</span> {plural(summary.itemCount, 'item')} · {formatPence(summary.itemsPence)}
            </span>
          </p>
          <button type="button" onClick={onOpenBasket} className={cx(primaryButtonClass, 'px-4 py-2 text-sm')}>
            View basket
          </button>
        </div>
      )}

      <RulesCard title={SHOP_RULES_TITLE} subtitle="Delivery, collection and returns" rules={SHOP_RULES} />

      {!loaded ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading the Shop…
        </p>
      ) : (
        <section className="space-y-4">
          {loadError && <p className="text-sm font-medium text-red-600 dark:text-red-400">{loadError}</p>}

          <div className="flex flex-wrap gap-2" role="group" aria-label="Sections">
            <Pill size="sm" active={category === 'all'} onClick={() => setCategory('all')}>
              Everything <span className="opacity-70">{products.length}</span>
            </Pill>
            {MARKET_CATEGORIES.map((option) => (
              <Pill key={option.value} size="sm" active={category === option.value} onClick={() => setCategory(option.value)}>
                <option.icon className="h-3.5 w-3.5" /> {option.label} <span className="opacity-70">{products.filter((product) => product.category === option.value).length}</span>
              </Pill>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-500 dark:text-ink-400">{plural(shown.length, 'product')}</p>
            <div className="flex gap-2">
              <input
                type="search"
                aria-label="Search the Shop"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search the Shop…"
                className={cx(inputClass, 'sm:w-64')}
              />
              <select value={sort} onChange={(event) => setSort(event.target.value as Sort)} aria-label="Sort products" className={compactSelectClass}>
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {shown.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((product) => (
                <ProductCard key={product.id} product={product} onOpen={() => setOpenId(product.id)} />
              ))}
            </ul>
          ) : products.length > 0 ? (
            <NoResults>No products match that search or section.</NoResults>
          ) : (
            <EmptyState icon={ShoppingBag} title="New stock is on its way" text="JobDrop will be selling tools, workwear and equipment here. Check back soon." />
          )}
        </section>
      )}

      {open && (
        <ProductDetail
          key={open.id}
          product={open}
          inBasket={basket.find((line) => line.productId === open.id)?.quantity ?? 0}
          onClose={() => setOpenId(null)}
          onAdd={onAdd}
          onOpenBasket={() => {
            setOpenId(null);
            onOpenBasket();
          }}
        />
      )}
    </div>
  );
}
