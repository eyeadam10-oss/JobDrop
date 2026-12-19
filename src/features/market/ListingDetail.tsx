import { useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Loader2, LogIn, MapPin, MessageCircle, Phone, ShieldAlert, Trash2, X } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { canManage, canReport } from '@/auth/permissions';
import { FormError } from '@/components/ui/Field';
import { ReportButton } from '@/components/ui/Moderation';
import { Photo } from '@/components/ui/Photo';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage, formatPrice, timeAgo } from '@/lib/utils';
import type { MarketListing } from '@/types';
import { Chip } from './ListingCard';
import { CATEGORY_LABELS, categoryIcon, CONDITION_LABELS, kindLabel, VEHICLE_LABELS } from './marketOptions';
import { listingPhotoUrl } from './marketPhotos';

interface Props {
  listing: MarketListing;
  onClose: () => void;
  /** Starts (or continues) a chat with the seller, then opens it. */
  onContact: (listingId: string, note: string) => Promise<void>;
  getPhone: (listingId: string) => Promise<string | null>;
  onRemove: (listingId: string) => Promise<void>;
  onReport: (targetName: string) => void;
  /** Opens My Listings, for the seller's own item. */
  onManage: () => void;
}

/** An item's photos and details, with ways to contact the seller. */
export default function ListingDetail({ listing, onClose, onContact, getPhone, onRemove, onReport, onManage }: Props) {
  const { profile, signedIn, openAuth } = useAuth();
  const [photoIndex, setPhotoIndex] = useState(0);
  const own = profile?.id === listing.sellerId;
  const photoCount = listing.photos.length;

  const showPhoto = (step: number) => setPhotoIndex((index) => (index + step + photoCount) % photoCount);

  // Escape closes; the arrow keys move between photos.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (photoCount > 1 && event.key === 'ArrowRight') setPhotoIndex((index) => (index + 1) % photoCount);
      if (photoCount > 1 && event.key === 'ArrowLeft') setPhotoIndex((index) => (index - 1 + photoCount) % photoCount);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, photoCount]);

  const details: [string, string][] = [
    ['Section', CATEGORY_LABELS[listing.category]],
    ...(listing.vehicleType ? [['Type', VEHICLE_LABELS[listing.vehicleType]] as [string, string]] : []),
    ['Condition', CONDITION_LABELS[listing.condition]],
    ...(listing.vehicleYear ? [['Year', String(listing.vehicleYear)] as [string, string]] : []),
    ...(listing.vehicleMileage ? [['Mileage or hours', listing.vehicleMileage] as [string, string]] : []),
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink-950/60 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={listing.title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 cursor-default" />
      <div className="relative flex max-h-[95dvh] w-full max-w-4xl flex-col overflow-y-auto rounded-t-2xl bg-white shadow-2xl dark:bg-ink-900 sm:rounded-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 rounded-full bg-ink-950/60 p-2 text-white transition hover:bg-ink-950"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid md:grid-cols-[1.25fr_1fr]">
          {/* Photos */}
          <div className="bg-ink-950">
            <div className="relative aspect-[4/3]">
              <Photo
                key={listing.photos[photoIndex]}
                photo={{ src: listingPhotoUrl(listing.photos[photoIndex] ?? ''), alt: `${listing.title}, photo ${photoIndex + 1} of ${photoCount}` }}
                fallbackIcon={categoryIcon(listing)}
                eager
                className="h-full w-full !object-contain"
              />
              {photoCount > 1 && (
                <>
                  <button type="button" onClick={() => showPhoto(-1)} aria-label="Previous photo" className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-ink-950/60 p-2 text-white hover:bg-ink-950">
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button type="button" onClick={() => showPhoto(1)} aria-label="Next photo" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-ink-950/60 p-2 text-white hover:bg-ink-950">
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-md bg-ink-950/70 px-2 py-0.5 text-xs font-semibold text-white">
                    {photoIndex + 1} / {photoCount}
                  </span>
                </>
              )}
            </div>
            {photoCount > 1 && (
              <ul className="flex gap-1.5 overflow-x-auto p-2" aria-label="All photos">
                {listing.photos.map((path, index) => (
                  <li key={path} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setPhotoIndex(index)}
                      aria-label={`Show photo ${index + 1}`}
                      aria-current={index === photoIndex ? 'true' : undefined}
                      className={cx('block h-14 w-14 overflow-hidden rounded-lg ring-2 transition', index === photoIndex ? 'ring-accent-400' : 'ring-transparent opacity-70 hover:opacity-100')}
                    >
                      <img src={listingPhotoUrl(path)} alt="" loading="lazy" className="h-full w-full object-cover" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Details and actions */}
          <div className="flex flex-col gap-4 p-5 sm:p-6">
            <div>
              <p className="font-display text-3xl font-semibold text-ink-900 dark:text-white">{formatPrice(listing.price)}</p>
              <h2 className="mt-1 text-lg font-bold leading-snug text-ink-900 dark:text-white">{listing.title}</h2>
              <p className="mt-1.5 flex items-center gap-1 text-sm text-ink-600 dark:text-ink-400">
                <MapPin className="h-4 w-4 shrink-0 text-accent-700 dark:text-accent-400" aria-hidden /> {listing.location}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Chip>{kindLabel(listing)}</Chip>
                <Chip>{CONDITION_LABELS[listing.condition]}</Chip>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl bg-ink-50 p-3 text-sm dark:bg-ink-800/60">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-500 dark:text-ink-400">{label}</dt>
                  <dd className="font-semibold text-ink-900 dark:text-white">{value}</dd>
                </div>
              ))}
            </dl>

            <p className="text-xs text-ink-500 dark:text-ink-400">
              Sold by <span className="font-semibold text-ink-800 dark:text-ink-200">{listing.sellerName}</span> · listed {timeAgo(listing.paidAt ?? listing.createdAt)}
            </p>

            {own ? (
              <div className="rounded-xl border border-accent-200 bg-accent-50 p-3 text-sm text-ink-700 dark:border-accent-500/30 dark:bg-accent-500/10 dark:text-ink-200">
                This is your item. Edit it, mark it as sold or remove it in My Listings.
                <button type="button" onClick={onManage} className={cx(secondaryButtonClass, 'mt-2 w-full px-3 py-2 text-xs')}>
                  Open My Listings
                </button>
              </div>
            ) : signedIn ? (
              <>
                <ContactSeller listing={listing} onContact={onContact} />
                {listing.showPhone && <PhoneReveal listingId={listing.id} getPhone={getPhone} />}
              </>
            ) : (
              <button
                type="button"
                onClick={() => openAuth('login', 'Log in or create an account to message sellers on the Marketplace.')}
                className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}
              >
                <LogIn className="h-4 w-4" /> Log in to message the seller
              </button>
            )}

            <p className="flex items-start gap-2 text-xs text-ink-500 dark:text-ink-400">
              <ShieldAlert className="mt-px h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
              Never pay a deposit or send money before you've seen the item. JobDrop does not take part in sales.
            </p>

            <div className="flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3 dark:border-ink-800">
              {canReport(profile, listing.sellerId) && <ReportButton onClick={() => onReport(listing.sellerName)} />}
              {!own && canManage(profile, listing.sellerId) && <AdminRemove onRemove={() => onRemove(listing.id)} />}
            </div>
          </div>
        </div>

        <div className="border-t border-ink-100 p-5 dark:border-ink-800 sm:p-6">
          <h3 className="text-sm font-bold text-ink-900 dark:text-white">Description</h3>
          <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-ink-700 dark:text-ink-300">{listing.description}</p>
        </div>
      </div>
    </div>
  );
}

function ContactSeller({ listing, onContact }: { listing: MarketListing; onContact: Props['onContact'] }) {
  const [note, setNote] = useState('Hi, is this still available?');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onContact(listing.id, note.trim());
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className="space-y-2">
      <label className="block text-sm font-semibold text-ink-800 dark:text-ink-200" htmlFor={`note-${listing.id}`}>
        Message {listing.sellerName}
      </label>
      <textarea id={`note-${listing.id}`} value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={2000} className={cx(inputClass, 'resize-none')} />
      <button type="submit" disabled={busy} className={cx(primaryButtonClass, 'w-full px-4 py-2.5 text-sm disabled:opacity-60')}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />} {busy ? 'Opening chat…' : 'Message seller'}
      </button>
      <p className="text-xs text-ink-500 dark:text-ink-400">You can make an offer in the chat.</p>
      <FormError message={error} />
    </form>
  );
}

function PhoneReveal({ listingId, getPhone }: { listingId: string; getPhone: Props['getPhone'] }) {
  const [phone, setPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reveal = async () => {
    setBusy(true);
    setError('');
    try {
      const number = await getPhone(listingId);
      if (number) setPhone(number);
      else setError('The seller has no phone number to show. Please message them instead.');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  if (phone) {
    return (
      <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm')}>
        <Phone className="h-4 w-4" /> {phone}
      </a>
    );
  }

  return (
    <div>
      <button type="button" onClick={() => void reveal()} disabled={busy} className={cx(secondaryButtonClass, 'w-full px-4 py-2.5 text-sm disabled:opacity-60')}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Phone className="h-4 w-4" />} Show phone number
      </button>
      <FormError message={error} className="mt-1.5 text-xs" />
    </div>
  );
}

/** Admins can take down someone else's item. */
function AdminRemove({ onRemove }: { onRemove: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      await onRemove();
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  };

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50 dark:text-red-400 dark:ring-red-500/30 dark:hover:bg-red-500/10"
      >
        <Trash2 className="h-3.5 w-3.5" /> Remove (admin)
      </button>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-semibold text-red-700 dark:text-red-300">Remove this item for everyone?</span>
      <button type="button" onClick={() => void remove()} disabled={busy} className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60">
        {busy ? 'Removing…' : 'Yes, remove'}
      </button>
      <button type="button" onClick={() => setConfirming(false)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
        Cancel
      </button>
      <FormError message={error} className="w-full text-xs" />
    </span>
  );
}
