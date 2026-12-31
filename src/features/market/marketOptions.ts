// Marketplace sections, vehicle types, conditions, and the texts and rules shown on the Market and Sell pages.
// The database accepts the same values (supabase/008_marketplace.sql).
import { Construction, HardHat, Package, Truck, Wrench, type LucideIcon } from 'lucide-react';
import { isLive } from '@/lib/listing';
import type { ItemCondition, MarketCategory, MarketListing, VehicleType } from '@/types';

export const MARKET_CATEGORIES: { value: MarketCategory; label: string; hint: string; icon: LucideIcon }[] = [
  { value: 'vehicles', label: 'Work vehicles', hint: 'Vans, pickups, lorries, tractors, trailers and plant', icon: Truck },
  { value: 'tools', label: 'Tools', hint: 'Power tools, hand tools and garden tools', icon: Wrench },
  { value: 'workwear', label: 'Workwear & PPE', hint: 'Work clothes, boots, hi-vis and safety gear', icon: HardHat },
  { value: 'equipment', label: 'Equipment & materials', hint: 'Ladders, scaffolding, generators and building materials', icon: Construction },
  { value: 'other', label: 'Other work items', hint: 'Anything else you use for work', icon: Package },
];

export const CATEGORY_LABELS = Object.fromEntries(MARKET_CATEGORIES.map((category) => [category.value, category.label])) as Record<MarketCategory, string>;

export const VEHICLE_TYPES: { value: VehicleType; label: string }[] = [
  { value: 'van', label: 'Van' },
  { value: 'pickup', label: 'Pickup truck' },
  { value: 'tipper', label: 'Tipper / dropside' },
  { value: 'lorry', label: 'Lorry / HGV' },
  { value: 'tractor', label: 'Tractor' },
  { value: 'plant', label: 'Plant & machinery' },
  { value: 'trailer', label: 'Trailer' },
  { value: 'other_vehicle', label: 'Other work vehicle' },
];

export const VEHICLE_LABELS = Object.fromEntries(VEHICLE_TYPES.map((type) => [type.value, type.label])) as Record<VehicleType, string>;

export const CONDITIONS: { value: ItemCondition; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'like_new', label: 'Used – like new' },
  { value: 'good', label: 'Used – good' },
  { value: 'fair', label: 'Used – fair' },
  { value: 'spares', label: 'Spares or repair' },
];

export const CONDITION_LABELS = Object.fromEntries(CONDITIONS.map((condition) => [condition.value, condition.label])) as Record<ItemCondition, string>;

/** The icon for an item's section, used when a photo can't be shown. */
export const categoryIcon = (listing: Pick<MarketListing, 'category'>) => MARKET_CATEGORIES.find((category) => category.value === listing.category)?.icon ?? Package;

/** The kind of item in a few words: the vehicle type for vehicles, otherwise the section. */
export const kindLabel = (listing: Pick<MarketListing, 'category' | 'vehicleType'>) =>
  listing.vehicleType ? VEHICLE_LABELS[listing.vehicleType] : CATEGORY_LABELS[listing.category];

/** For sale on the Market right now: paid for, not ended and not sold. */
export const isOnMarket = (listing: MarketListing) => isLive(listing) && listing.status === 'available';

/** The highest asking price, in pounds (the database checks the same). */
export const MAX_LISTING_PRICE = 1_000_000;
export const MAX_PHOTOS = 6;

export const MARKET_DESCRIPTION =
  'Buy work vans, pickups, lorries, tractors and plant, tools, workwear and equipment from local people and businesses. Message the seller, make an offer and arrange the sale together.';

export const BUY_RULES_TITLE = 'Buying safely';

export const BUY_RULES = [
  'See the item in person before you pay, and check that it works.',
  "For a vehicle, check that the V5C logbook matches the seller and the vehicle, and run a vehicle history check for outstanding finance, theft and write-offs. You can check a vehicle's MOT history for free on GOV.UK.",
  "Never pay a deposit or send money by bank transfer for something you haven't seen. Be careful if a price looks too good to be true.",
  'Meet somewhere safe, such as a busy public place or the seller’s business address, and take someone with you for expensive items.',
  'Keep your messages and offers in JobDrop Chat, so there is a record if something goes wrong.',
  'JobDrop does not take part in sales: the deal is between you and the seller. Report any listing or seller that seems suspicious.',
];

/** The Sell an item page's introduction. Pass what listing costs now: usePostingFees().fee('listing'). */
export const sellDescription = (fee: { free: boolean; price: string }) =>
  `Sell your work vehicle, tools, workwear or equipment to local people. Add photos and the details${fee.free ? '' : `, pay the ${fee.price} listing fee`}, and your item stays on the Market until it sells or you remove it.${fee.free ? ' Listing is free right now, and' : ''} JobDrop takes no commission when it sells.`;

export const SELL_RULES_TITLE = 'Rules for selling';

/** The rules for selling. Pass whether listing is free right now (Admin Control → Posting fees): the last rule then leaves out fees. */
export const sellRules = (free: boolean) => [
  'Only sell things you own and have the right to sell. Never list stolen goods.',
  'Only list work-related items: work vehicles (such as vans, pickups, lorries, tractors, trailers and plant), tools, workwear and PPE, and work equipment and materials. Ordinary cars and personal items are not allowed.',
  'Describe the item honestly, including any faults or damage, and use your own photos of the actual item.',
  'For a vehicle, say whether there is any outstanding finance, whether it has ever been written off, and whether you have the V5C logbook, MOT and service history where they apply.',
  'Show the real price. Never ask a buyer for a deposit or payment before they have seen the item.',
  'No illegal, counterfeit, unsafe or recalled items, and no safety equipment (such as harnesses or hard hats) that is damaged or past its use-by date.',
  "One item, or one set sold together, per listing. Don't list the same item more than once.",
  'Be respectful, and keep your messages and offers in JobDrop Chat.',
  'Mark the item as sold, or remove it, as soon as it has gone: it stays on the Market until you do.',
  free
    ? 'JobDrop may remove any listing or account that breaks these rules.'
    : 'JobDrop may remove any listing or account that breaks these rules. Listing fees are not refunded for listings removed for breaking the rules.',
];
