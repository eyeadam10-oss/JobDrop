import { useEffect, useState } from 'react';
import { BadgePercent, Hammer, Loader2 } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Photo } from '@/components/ui/Photo';
import { cardClass, primaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import type { BuildOfferView } from '@/types';
import { buildPhotoUrl, loadBuildOffer } from './buildData';
import { BUILD_EMAIL } from './buildOptions';
import { BuyBox } from './BuyBox';

const untilText = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));

/** /build/offer/<id>: a price the JobDrop team set for one person, to pay by card. */
export default function OfferPage({ offerId, onContact }: { offerId: string | null; onContact: () => void }) {
  const [offer, setOffer] = useState<BuildOfferView | null | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!offerId) {
      setOffer(null);
      return;
    }
    let live = true;
    loadBuildOffer(offerId)
      .then((found) => live && setOffer(found))
      .catch((caught: unknown) => live && setError(errorMessage(caught)));
    return () => {
      live = false;
    };
  }, [offerId]);

  const header = <PageHeader eyebrow="JobDrop Build" eyebrowIcon={<Hammer />} title="Your personal offer" description="A price the JobDrop team has set just for you." />;

  if (error) {
    return (
      <div className="space-y-6">
        {header}
        <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          The offer couldn't load ({error}). Check your connection and reload the page.
        </p>
      </div>
    );
  }
  if (offer === undefined) {
    return (
      <div className="space-y-6">
        {header}
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading your offer…
        </p>
      </div>
    );
  }
  if (offer === null) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState
          icon={BadgePercent}
          title="We couldn't find this offer"
          text={`Check that the link is complete, or message the team and we will send it again. You can also email ${BUILD_EMAIL}.`}
          action={
            <button type="button" onClick={onContact} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}>
              Message the team
            </button>
          }
        />
      </div>
    );
  }

  const unavailable =
    offer.status === 'paid'
      ? 'This offer has been paid for. Thank you! You can find it in JobDrop Build → My purchases.'
      : offer.status === 'withdrawn'
        ? `This offer is no longer available. Please message the team or email ${BUILD_EMAIL}.`
        : offer.status === 'expired'
          ? `This offer ended on ${untilText(offer.expiresAt)}. Message the team and we will send you a new one.`
          : undefined;
  const cover = offer.product?.photos[0];

  return (
    <div className="space-y-6">
      {header}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <article className={cx(cardClass, 'overflow-hidden')}>
          {cover && (
            <div className="aspect-[16/7] bg-ink-100 dark:bg-ink-800">
              <Photo photo={{ src: buildPhotoUrl(cover), alt: offer.title }} fallbackIcon={BadgePercent} className="h-full w-full" />
            </div>
          )}
          <div className="space-y-3 p-5 sm:p-7">
            <h2 className="font-display text-2xl font-semibold text-ink-900 dark:text-white">{offer.title}</h2>
            {offer.product && offer.product.title !== offer.title && (
              <p className="text-sm text-ink-500 dark:text-ink-400">Based on our ready-made product "{offer.product.title}".</p>
            )}
            {offer.details && <p className="whitespace-pre-line leading-relaxed text-ink-700 dark:text-ink-300">{offer.details}</p>}
            {offer.status === 'open' && <p className="text-sm font-semibold text-ink-600 dark:text-ink-300">This price is yours until {untilText(offer.expiresAt)}.</p>}
          </div>
        </article>
        <div className="lg:sticky lg:top-6">
          <BuyBox pricePence={offer.pricePence} downloadName={offer.product?.downloadName ?? null} target={{ offerId: offer.id }} unavailable={unavailable} />
        </div>
      </div>
    </div>
  );
}
