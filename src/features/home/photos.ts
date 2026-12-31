import type { PhotoInfo } from '@/components/ui/Photo';
import type { HomeTrade } from '@/constants';

// Front-page photos, served from public/images. To use your own, replace a file and keep its name.
// A missing file shows a coloured panel instead, so the page never breaks.
// `position` keeps faces and hands in view when a tall photo fills a wide frame.

export const PHOTOS = {
  hero: { src: '/images/hero.jpg', alt: 'A smiling tradesman chatting with a homeowner at his front door', position: 'center 20%' },
  hiring: { src: '/images/hiring.jpg', alt: 'A café owner handing an apron to a new team member', position: 'center 40%' },
  localBridge: { src: '/images/localbridge.jpg', alt: 'A gardener trimming a hedge outside a row of terraced houses', position: 'center 30%' },
  jobAlert: { src: '/images/jobalert.jpg', alt: 'A warehouse worker in a hi-vis vest scanning a parcel', position: 'center 25%' },
  marketplace: {
    src: '/images/marketplace.webp',
    alt: 'Illustration of tradespeople around a globe, an online shop selling a hard hat, drill and hi-vis vest, a toolbox, a van and a mini digger',
    position: 'center 62%',
  },
  shop: {
    src: '/images/shop.webp',
    alt: 'JobDrop Shop: work gear from JobDrop. A hard hat, cordless drill, tape measure, safety boots and a hi-vis vest. New and used items at fixed prices, secure card payments, 14 days to change your mind.',
  },
  build: {
    src: '/images/build.webp',
    alt: 'JobDrop Build: business tools made simple. A laptop showing a business dashboard, with HR management, inventory management, task tools, website management, and spreadsheets and reports.',
  },
  community: {
    src: '/images/community.webp',
    alt: 'Local people at work: gardening, warehouse work, building, serving coffee, car cleaning, cleaning and bricklaying',
  },
} satisfies Record<string, PhotoInfo>;

export const TRADE_PHOTOS: Record<HomeTrade, PhotoInfo> = {
  Cleaner: { src: '/images/cleaning.jpg', alt: 'A cleaner mopping a tiled kitchen floor', position: 'center 70%' },
  'Car Detailer': { src: '/images/car-detailing.jpg', alt: 'A car bonnet being polished by hand with a cloth' },
  Landscaper: { src: '/images/landscaping.jpg', alt: 'A lawn being mowed in a front garden', position: 'center 55%' },
  Builder: { src: '/images/building.jpg', alt: 'A builder in work gloves laying bricks' },
  Gardener: { src: '/images/gardening.jpg', alt: 'A gardener pruning pink roses with secateurs', position: 'center 35%' },
};

/** Photographers to credit in the footer. Empty: the current photos are JobDrop's own. */
export const PHOTO_CREDITS: { name: string; url: string }[] = [];
