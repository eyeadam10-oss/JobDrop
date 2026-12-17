import type { PhotoInfo } from '@/components/ui/Photo';
import type { Trade } from '@/types';

// Front-page photos, served from public/images. To use your own, replace a file and keep its name.
// A missing file shows a coloured panel instead, so the page never breaks.

export const PHOTOS = {
  hero: { src: '/images/hero.jpg', alt: 'A tradesperson at work in a customer’s home' },
  hiring: { src: '/images/hiring.jpg', alt: 'A small business owner talking with a job applicant' },
  community: { src: '/images/community.jpg', alt: 'A local high street with independent shops' },
} satisfies Record<string, PhotoInfo>;

export const TRADE_PHOTOS: Record<Trade, PhotoInfo> = {
  Cleaner: { src: '/images/cleaning.jpg', alt: 'A cleaner wiping down a kitchen worktop' },
  'Car Detailer': { src: '/images/car-detailing.jpg', alt: 'A car being washed and polished by hand' },
  Landscaper: { src: '/images/landscaping.jpg', alt: 'A newly landscaped garden with a lawn and paving' },
  Builder: { src: '/images/building.jpg', alt: 'A builder working on a house renovation' },
  Gardener: { src: '/images/gardening.jpg', alt: 'A gardener tending plants in a garden bed' },
};

/** Photographers to credit in the footer (Unsplash licence: free to use, credit appreciated). */
export const PHOTO_CREDITS: { name: string; url: string }[] = [];
