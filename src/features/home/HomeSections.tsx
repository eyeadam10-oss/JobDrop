import { useState, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  BriefcaseBusiness,
  Car,
  Check,
  ClipboardList,
  Layers,
  Flower2,
  Hammer,
  HandCoins,
  HandHelping,
  Heart,
  MessageCircle,
  MessagesSquare,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trees,
  UserRound,
  UserSearch,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { Photo, type PhotoInfo } from '@/components/ui/Photo';
import { Reveal } from '@/components/ui/Reveal';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { HOME_TRADES, TRADE_STYLES, TRADES, type HomeTrade } from '@/constants';
import { usePostingFees } from '@/features/sections/postingFees';
import { useSiteSections, type SiteSection } from '@/features/sections/siteSections';
import { cx, formatPrice } from '@/lib/utils';
import type { JobAdvert, MarketListing, ServiceRequest, Trade } from '@/types';
import { SectionHeading, sectionClass, type HomeActions } from './homeUi';
import { PHOTOS, TRADE_PHOTOS } from './photos';

// Ticker

interface TickerItem {
  label: string;
  detail: string;
  icon: LucideIcon;
  open: () => void;
  /** Left out while the team has this part of the site hidden (Admin Control → Site sections). */
  section?: SiteSection;
}

/** A slow, endless strip of everything on JobDrop, with the newest quick jobs, job adverts and Market items in between. Each one opens its page. */
export function HomeTicker({
  requests,
  adverts,
  listings,
  actions,
}: {
  requests: ServiceRequest[];
  adverts: JobAdvert[];
  listings: MarketListing[];
  actions: HomeActions;
}) {
  const { isPublic } = useSiteSections();
  const allParts: TickerItem[] = [
    { label: 'Quick Jobs', detail: 'cleaners, builders, gardeners and more', icon: ClipboardList, open: actions.openBoard, section: 'quick' },
    { label: 'Find a worker', detail: 'profiles and photos of their work', icon: UserSearch, open: actions.findWorker, section: 'quick' },
    { label: 'Job Adverts', detail: 'full-time, part-time and apprenticeships', icon: BriefcaseBusiness, open: actions.findWork, section: 'jobs' },
    { label: 'Marketplace', detail: 'vans, tools and workwear from local sellers', icon: Store, open: actions.openMarket, section: 'market' },
    { label: 'JobDrop Shop', detail: 'new and used work gear', icon: ShoppingBag, open: actions.openShop, section: 'shop' },
    { label: 'JobDrop Build', detail: 'websites, business tools and spreadsheets', icon: Hammer, open: actions.openBuild, section: 'build' },
    { label: 'Ready-made tools', detail: 'business tools you can buy today', icon: Layers, open: actions.openBuild, section: 'build' },
    { label: 'Chat', detail: 'message, agree a price, get it done', icon: MessageCircle, open: actions.openChat, section: 'chat' },
    { label: 'Community', detail: 'posts, tips and group chats', icon: UsersRound, open: actions.openCommunity, section: 'community' },
  ];
  const parts = allParts.filter((part) => !part.section || isPublic(part.section));
  const posts: (TickerItem & { time: string })[] = [
    ...(isPublic('quick') ? requests : []).map((request) => ({
      label: 'New quick job',
      detail: `${request.trade} needed · ${request.location}`,
      icon: Sparkles,
      open: actions.openBoard,
      time: request.createdAt,
    })),
    ...(isPublic('jobs') ? adverts : []).map((advert) => ({
      label: 'New job',
      detail: `${advert.title} · ${advert.location}`,
      icon: Sparkles,
      open: actions.findWork,
      time: advert.createdAt,
    })),
    ...(isPublic('market') ? listings : []).map((listing) => ({
      label: 'For sale',
      detail: `${listing.title} · ${formatPrice(listing.price)}`,
      icon: Tag,
      open: actions.openMarket,
      time: listing.createdAt,
    })),
  ]
    .sort((a, b) => b.time.localeCompare(a.time))
    .slice(0, parts.length);
  // One part of the site, then one new post, and so on.
  const items = parts.flatMap((part, index) => (posts[index] ? [part, posts[index]] : [part]));
  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Everything on JobDrop"
      className="group relative overflow-hidden border-y border-ink-200 bg-white/60 py-3 dark:border-ink-800 dark:bg-ink-900/40 motion-reduce:overflow-x-auto"
    >
      {/* Two copies one after the other, so the strip loops without a gap. The second is only for show. */}
      <div
        className="flex w-max animate-marquee group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] motion-reduce:animate-none"
        style={{ animationDuration: `${items.length * 5}s` }}
      >
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1 || undefined} className="flex shrink-0 items-center gap-3 pr-3">
            {items.map((item, index) => (
              <li key={`${copy}-${index}`} className="flex items-center gap-3">
                <button
                  type="button"
                  tabIndex={copy === 1 ? -1 : undefined}
                  onClick={item.open}
                  className="flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-sm text-ink-600 transition hover:bg-accent-500/10 hover:text-ink-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-500 dark:text-ink-300 dark:hover:text-white"
                >
                  <item.icon aria-hidden="true" className="h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
                  <span className="font-semibold text-ink-900 dark:text-white">{item.label}</span>
                  <span>{item.detail}</span>
                </button>
                <span aria-hidden="true" className="text-accent-600/60 dark:text-accent-400/60">✦</span>
              </li>
            ))}
          </ul>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-ink-50 to-transparent dark:from-ink-950" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-20 bg-gradient-to-l from-ink-50 to-transparent dark:from-ink-950" />
    </nav>
  );
}

// What we do

interface Service {
  name: string;
  tag: string;
  title: string;
  text: string;
  points: string[];
  icon: LucideIcon;
  open: () => void;
  openLabel: string;
  photo: PhotoInfo;
  /** The picture is a banner with its own title and logo: shown whole, without the name written over it. */
  banner?: boolean;
  badge?: string;
  /** Left out while the team has this part of the site hidden (Admin Control → Site sections). */
  section?: SiteSection;
}

const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

export function WhatWeDo({ actions }: { actions: HomeActions }) {
  const { isPublic } = useSiteSections();
  const listingFree = usePostingFees().fees.listing.free;
  const quick = isPublic('quick');
  const allServices: Service[] = [
    {
      name: 'Quick Jobs',
      tag: 'Around the home',
      title: 'Get a hand with jobs around the home.',
      text: 'Need a cleaner, plumber, electrician, builder or gardener? Post what you need, where and when, or find a worker and message them. Local pros pick up your job and chat with you.',
      points: ['Free to post, live in about a minute', `${TRADES.length} local trades to choose from`, 'Browse worker profiles and photos of their work'],
      photo: PHOTOS.localBridge,
      icon: ClipboardList,
      open: actions.openBoard,
      openLabel: 'Open Quick Jobs',
      section: 'quick',
    },
    {
      name: 'Job Adverts',
      tag: 'Employment & hiring',
      title: 'Find real jobs with local employers.',
      text: 'Local businesses advertise full-time, part-time and temporary roles and apprenticeships. Job seekers apply in a few clicks, with a CV or cover letter when one is asked for.',
      points: ['Clear pay, hours and location', 'Apply straight from the advert', 'New roles as soon as they are posted'],
      photo: PHOTOS.jobAlert,
      icon: BriefcaseBusiness,
      open: actions.findWork,
      openLabel: 'Open Job Adverts',
      section: 'jobs',
    },
    {
      name: 'Marketplace',
      tag: 'Buy & sell work gear',
      title: 'Buy and sell what you use for work.',
      text: 'Sell the van, tractor, tools or workwear you no longer need, or find what you are after from local people and businesses. Message the seller, make an offer and arrange the sale together.',
      points: [listingFree ? 'Free to list an item until it sells' : '£1 to list an item until it sells', 'No commission: you keep the full price', 'Browsing and messaging sellers is free'],
      photo: PHOTOS.marketplace,
      icon: Store,
      open: actions.openMarket,
      openLabel: 'Open the Marketplace',
      section: 'market',
    },
    {
      name: 'JobDrop Shop',
      tag: 'Sold by JobDrop',
      title: 'Work gear from JobDrop itself.',
      text: 'New and used tools, workwear and equipment, sold by JobDrop at fixed prices. Fill your basket, pay securely by card, then choose delivery or collection.',
      points: ['New and used items at fixed prices', 'Pay securely by card', '14 days to change your mind'],
      photo: PHOTOS.shop,
      banner: true,
      icon: ShoppingBag,
      open: actions.openShop,
      openLabel: 'Visit the Shop',
      section: 'shop',
    },
    {
      name: 'JobDrop Build',
      tag: 'For businesses',
      title: 'Websites, tools and spreadsheets for your business.',
      text: 'We built JobDrop, and we can build for you too: websites, HR tools, rotas, stock management, bookings, online shops and spreadsheets. Buy a ready-made tool today, or tell us what you need for a free quote.',
      points: ['Ready-made tools and spreadsheets to buy now', 'Or made for your business, with a free quote', 'Training and free support with every project'],
      photo: PHOTOS.build,
      banner: true,
      icon: Hammer,
      open: actions.openBuild,
      openLabel: 'See JobDrop Build',
      section: 'build',
    },
  ];
  const services = allServices.filter((service) => !service.section || isPublic(service.section));
  // Two to a row on wide screens; an odd one out at the end takes the whole row, with its picture beside the text.
  const isWide = (index: number) => services.length % 2 === 1 && index === services.length - 1;
  if (services.length === 0) return null;

  return (
    <section id="what" className={cx(sectionClass, 'scroll-mt-20 py-20 sm:py-24')}>
      <Reveal>
        <SectionHeading
          eyebrow="What we do"
          title={
            <>
              {COUNT_WORDS[services.length] ?? services.length} ways to keep work <span className="italic text-accent-700 dark:text-accent-400">local.</span>
            </>
          }
          text={
            quick
              ? 'JobDrop exists so that the cleaner down the road, the builder in the next town, the café that is hiring and the farmer selling an old tractor can all be found in one place. When local people find local work, money and trust stay in the community.'
              : 'JobDrop exists so that the café that is hiring, the person looking for their next job and the farmer selling an old tractor can all be found in one place. When local people find local work, money and trust stay in the community.'
          }
        />
      </Reveal>

      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        {services.map((service, index) => (
          <Reveal key={service.name} delay={(index % 2) * 120} className={isWide(index) ? 'lg:col-span-2' : undefined}>
            <article
              className={cx(
                'group flex h-full flex-col overflow-hidden rounded-3xl border border-ink-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-accent-400/70 hover:shadow-xl dark:border-ink-800 dark:bg-ink-900 dark:hover:border-accent-500/50',
                isWide(index) && 'lg:flex-row',
              )}
            >
              <div className={cx('relative aspect-[16/9] shrink-0 overflow-hidden', isWide(index) && 'lg:w-[55%] lg:self-center')}>
                <Photo photo={service.photo} fallbackIcon={service.icon} className="h-full w-full transition duration-700 group-hover:scale-105" />
                {!service.banner && (
                  <>
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/70 via-ink-950/10 to-transparent" />
                    <div className="absolute bottom-4 left-5 flex items-center gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-500 text-ink-950">
                        <service.icon className="h-4 w-4" />
                      </span>
                      <span>
                        <span className="block text-lg font-bold text-white">{service.name}</span>
                        <span className="eyebrow block text-white/70">{service.tag}</span>
                      </span>
                    </div>
                  </>
                )}
                {service.badge && (
                  <span className="absolute bottom-5 right-5 rounded-full bg-accent-500 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-ink-950">
                    {service.badge}
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col p-6 sm:p-7">
                {service.banner && (
                  <div className="mb-4 flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-500 text-ink-950">
                      <service.icon className="h-4 w-4" />
                    </span>
                    <span>
                      <span className="block text-lg font-bold leading-tight text-ink-900 dark:text-white">{service.name}</span>
                      <span className="eyebrow block text-ink-500 dark:text-ink-400">{service.tag}</span>
                    </span>
                  </div>
                )}
                <h3 className="font-display text-2xl font-semibold text-ink-900 dark:text-white">{service.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-600 dark:text-ink-300">{service.text}</p>
                <ul className="mt-5 space-y-2">
                  {service.points.map((point) => (
                    <li key={point} className="flex items-center gap-2.5 text-sm text-ink-700 dark:text-ink-200">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-500/15 text-accent-700 dark:text-accent-400">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      {point}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-6">
                  <button type="button" onClick={service.open} className={cx(secondaryButtonClass, 'group/button rounded-xl px-4 py-2.5 text-sm')}>
                    {service.openLabel} <ArrowRight className="h-4 w-4 transition group-hover/button:translate-x-0.5" />
                  </button>
                </div>
              </div>
            </article>
          </Reveal>
        ))}
      </div>

    </section>
  );
}

// How it works

type AudienceId = 'help' | 'hire' | 'work' | 'trade';

interface Audience {
  id: AudienceId;
  label: string;
  icon: LucideIcon;
  steps: { title: string; text: string }[];
  cta: string;
}

const AUDIENCES: Audience[] = [
  {
    id: 'help',
    label: 'I need a hand',
    icon: HandHelping,
    steps: [
      { title: 'Create a free account', text: 'Choose Customer / Employer when you sign up. It takes under a minute.' },
      { title: 'Post a quick job', text: 'Pick the trade, add your area, what you need and when. Posting is free.' },
      { title: 'Chat with local pros', text: 'Local workers pick up your job and message you in Chat. They can offer a different price, and you choose who does it.' },
    ],
    cta: 'Post a quick job',
  },
  {
    id: 'hire',
    label: 'I am hiring',
    icon: BriefcaseBusiness,
    steps: [
      { title: 'Create a free account', text: 'Sign up as a Customer / Employer for your business.' },
      { title: 'Advertise the role', text: 'Add the job title, pay, hours and whether you need a CV or cover letter. £5 for 30 days.' },
      { title: 'Receive applications', text: 'Job seekers apply from your advert, and you see their details and CVs in My Adverts.' },
    ],
    cta: 'Advertise a job',
  },
  {
    id: 'work',
    label: 'I want work',
    icon: UserRound,
    steps: [
      { title: 'Create a free account', text: 'Choose Worker / Job seeker when you sign up.' },
      { title: 'Browse both boards', text: 'Find quick jobs near you and longer-term roles in Job Adverts.' },
      { title: 'Pick up jobs and apply', text: 'Pick up quick jobs and chat with the customer, apply for roles in a few clicks, and list the days you are free.' },
    ],
    cta: 'Start finding work',
  },
  {
    id: 'trade',
    label: 'Buying & selling',
    icon: Tag,
    steps: [
      { title: 'Create a free account', text: 'Any account can buy and sell on the Marketplace, whether you joined as a Customer or a Worker.' },
      { title: 'List or browse', text: 'List a van, tractor, tools or workwear for £1 with up to 6 photos. It stays up until it sells, with no commission, and browsing is free.' },
      { title: 'Chat and agree', text: 'Message the seller in Chat, make an offer and arrange to see the item. You agree payment and collection together.' },
    ],
    cta: 'Open the Marketplace',
  },
];

/** "I want work" while Quick Jobs is hidden: Job Adverts only. */
const WORK_WITHOUT_QUICK_JOBS: Audience['steps'] = [
  { title: 'Create a free account', text: 'Choose Worker / Job seeker when you sign up.' },
  { title: 'Browse Job Adverts', text: 'Find full-time, part-time and temporary roles and apprenticeships with local employers.' },
  { title: 'Apply in a few clicks', text: 'Apply straight from the advert, with a CV or cover letter when one is asked for. Fill in your profile so employers can see your work.' },
];

/** "I am hiring" and "Buying & selling" while the Job Advert or Marketplace fee is switched off. */
const stepsWith = (id: AudienceId, from: string, to: string): Audience['steps'] =>
  (AUDIENCES.find((option) => option.id === id)?.steps ?? []).map((step) => ({ ...step, text: step.text.replace(from, to) }));
const FREE_ADVERT_STEPS = stepsWith('hire', '£5 for 30 days.', 'Free right now, for 30 days.');
const FREE_LISTING_STEPS = stepsWith('trade', 'for £1 with', 'for free with');

export function HowItWorks({ actions }: { actions: HomeActions }) {
  // While Quick Jobs is hidden (Admin Control → Site sections), "I need a hand" goes and "I want work" is about Job Adverts only.
  // A hidden Job Adverts takes "I am hiring" and "I want work" with it; a hidden Marketplace takes "Buying & selling".
  const { isPublic } = useSiteSections();
  const { fees } = usePostingFees();
  const quick = isPublic('quick');
  const shownFor: Record<AudienceId, boolean> = { help: quick, hire: isPublic('jobs'), work: isPublic('jobs'), trade: isPublic('market') };
  // While a fee is switched off (Admin Control → Posting fees), its step says it is free.
  const freeSteps: Partial<Record<AudienceId, Audience['steps']>> = {
    ...(fees.advert.free && { hire: FREE_ADVERT_STEPS }),
    ...(fees.listing.free && { trade: FREE_LISTING_STEPS }),
  };
  const audiences = AUDIENCES.filter((option) => shownFor[option.id]).map((option) => {
    if (option.id === 'work' && !quick) return { ...option, steps: WORK_WITHOUT_QUICK_JOBS };
    const steps = freeSteps[option.id];
    return steps ? { ...option, steps } : option;
  });
  const [chosen, setActive] = useState<AudienceId | null>(null);
  const audience = audiences.find((option) => option.id === chosen) ?? (audiences[0] as Audience | undefined);
  if (!audience) return null;
  const active = audience.id;
  const runCta = { help: actions.getHelp, hire: actions.hire, work: actions.joinAsWorker, trade: actions.openMarket }[active];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    const index = audiences.findIndex((option) => option.id === active);
    const next = audiences[(index + (event.key === 'ArrowRight' ? 1 : audiences.length - 1)) % audiences.length];
    setActive(next.id);
    document.getElementById(`how-tab-${next.id}`)?.focus();
  };

  return (
    <section id="how" className="scroll-mt-20 border-y border-ink-200 bg-white/50 py-20 dark:border-ink-800 dark:bg-ink-900/30 sm:py-24">
      <div className={sectionClass}>
        <Reveal>
          <SectionHeading center eyebrow="How it works" title="Three steps, whoever you are." text="Pick what you are here for to see how JobDrop works for you." />
        </Reveal>

        <div
          role="tablist"
          aria-label="Who are you?"
          onKeyDown={onKeyDown}
          className="mx-auto mt-10 flex w-fit flex-wrap justify-center gap-1 rounded-2xl border border-ink-200 bg-white p-1.5 shadow-sm dark:border-ink-800 dark:bg-ink-900"
        >
          {audiences.map((option) => (
            <button
              key={option.id}
              id={`how-tab-${option.id}`}
              type="button"
              role="tab"
              aria-selected={active === option.id}
              aria-controls="how-panel"
              tabIndex={active === option.id ? 0 : -1}
              onClick={() => setActive(option.id)}
              className={cx(
                'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition',
                active === option.id
                  ? 'bg-accent-700 text-white shadow-sm dark:bg-accent-500 dark:text-ink-950'
                  : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-white',
              )}
            >
              <option.icon className="h-4 w-4" />
              {option.label}
            </button>
          ))}
        </div>

        <div id="how-panel" role="tabpanel" aria-labelledby={`how-tab-${active}`} className="mt-10">
          <ol key={active} className="grid gap-4 md:grid-cols-3">
            {audience.steps.map((step, index) => (
              <li
                key={step.title}
                className="relative animate-fade-up rounded-3xl border border-ink-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-accent-400/70 hover:shadow-lg dark:border-ink-800 dark:bg-ink-900 dark:hover:border-accent-500/50"
                style={{ animationDelay: `${index * 110}ms` }}
              >
                <span className="font-mono text-sm font-semibold text-accent-700 dark:text-accent-400">0{index + 1}</span>
                <h3 className="mt-3 text-lg font-bold text-ink-900 dark:text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{step.text}</p>
                {index < audience.steps.length - 1 && (
                  <ArrowRight aria-hidden="true" className="absolute -right-3.5 top-1/2 z-10 hidden h-7 w-7 -translate-y-1/2 rounded-full border border-ink-200 bg-white p-1.5 text-accent-600 dark:border-ink-700 dark:bg-ink-900 dark:text-accent-400 md:block" />
                )}
              </li>
            ))}
          </ol>
          <div className="mt-8 text-center">
            <button type="button" onClick={runCta} className={cx(primaryButtonClass, 'group rounded-xl px-6 py-3 text-sm')}>
              {audience.cta} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

// Chat and Community

export function ChatAndCommunity({ actions }: { actions: HomeActions }) {
  const { signedIn } = useAuth();
  // While Quick Jobs is hidden (Admin Control → Site sections), Chat is described with Marketplace items and profiles only.
  // A hidden Chat or Community takes its card with it.
  const { isPublic } = useSiteSections();
  const quick = isPublic('quick');
  const chat = isPublic('chat');
  const community = isPublic('community');

  const allFeatures = [
    {
      icon: MessagesSquare,
      name: 'Chat',
      shown: chat,
      tag: 'Private messages',
      text: quick
        ? 'Every quick job and Marketplace item comes with its own private chat. Only the two people in a chat can read it.'
        : 'Every Marketplace item comes with its own private chat, and you can message any member from their profile. Only the two people in a chat can read it.',
      points: quick
        ? ['Workers who pick up your quick job message you here', 'Make, accept or turn down offers on price', 'Ask sellers about Marketplace items', 'Your phone number stays private']
        : ['Ask sellers about Marketplace items', 'Make, accept or turn down offers on price', 'Message members from their profile', 'Your phone number stays private'],
      preview: quick ? <ChatPreview /> : <MarketChatPreview />,
      button: signedIn ? 'Open Chat' : 'Log in to chat',
      action: actions.openChat,
    },
    {
      icon: UsersRound,
      name: 'Community',
      shown: community,
      tag: 'For JobDrop members',
      text: 'A friendly place for JobDrop members to show their work, swap tips and have a laugh together.',
      points: ['Share photos of your work, tips and news', 'Post memes and have a laugh', "Comment on and like other members' posts", 'Posts appear straight away, so keep it friendly'],
      preview: <CommunityPreview />,
      button: signedIn ? 'Open the Community' : 'Join the Community',
      action: actions.openCommunity,
    },
  ];
  const features = allFeatures.filter((feature) => feature.shown);
  if (features.length === 0) return null;
  const intro =
    chat && community
      ? 'No need to swap numbers with strangers. Agree prices and details in Chat, and meet other local workers and businesses in the Community.'
      : chat
        ? 'No need to swap numbers with strangers. Agree prices and details in Chat, right here on JobDrop.'
        : 'Meet other local workers and businesses in the Community: show your work, swap tips and have a laugh together.';

  return (
    <section id="connect" className={cx(sectionClass, 'scroll-mt-20 py-20 sm:py-24')}>
      <Reveal>
        <SectionHeading
          eyebrow="Chat & Community"
          title={
            <>
              Talk it through, <span className="italic text-accent-700 dark:text-accent-400">right here.</span>
            </>
          }
          text={intro}
        />
      </Reveal>

      <div className={cx('mt-12 grid gap-6', features.length > 1 && 'lg:grid-cols-2')}>
        {features.map((feature, index) => (
          <Reveal key={feature.name} delay={index * 120}>
            <article className="group flex h-full flex-col rounded-3xl border border-ink-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-accent-400/70 hover:shadow-xl dark:border-ink-800 dark:bg-ink-900 dark:hover:border-accent-500/50 sm:p-7">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-500 text-ink-950">
                  <feature.icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-display text-2xl font-semibold text-ink-900 dark:text-white">{feature.name}</span>
                  <span className="eyebrow block text-ink-500 dark:text-ink-400">{feature.tag}</span>
                </span>
              </div>
              <div className="mt-6">{feature.preview}</div>
              <p className="mt-6 leading-relaxed text-ink-600 dark:text-ink-300">{feature.text}</p>
              <ul className="mt-5 space-y-2">
                {feature.points.map((point) => (
                  <li key={point} className="flex items-center gap-2.5 text-sm text-ink-700 dark:text-ink-200">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-500/15 text-accent-700 dark:text-accent-400">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-6">
                <button type="button" onClick={feature.action} className={cx(secondaryButtonClass, 'group/button rounded-xl px-4 py-2.5 text-sm')}>
                  {feature.button} <ArrowRight className="h-4 w-4 transition group-hover/button:translate-x-0.5" />
                </button>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

const previewBoxClass = 'rounded-2xl border border-ink-200 bg-ink-50 p-4 dark:border-ink-800 dark:bg-ink-950/60';

/** An example conversation, to show what Chat looks like. Not real messages. */
function ChatPreview() {
  return (
    <div aria-hidden="true" className={previewBoxClass}>
      <p className="eyebrow text-ink-400 dark:text-ink-500">Example · Gardener needed</p>
      <div className="mt-3 space-y-2 text-sm">
        <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-ink-700 shadow-sm dark:bg-ink-800 dark:text-ink-200">
          Hi, I can trim the hedges this Saturday morning.
        </p>
        <p className="ml-auto flex w-fit max-w-[85%] items-center gap-2 rounded-2xl rounded-br-md bg-accent-500/15 px-3.5 py-2 font-semibold text-accent-800 dark:text-accent-300">
          <HandCoins className="h-4 w-4 shrink-0" /> Offer: £40
        </p>
        <p className="mx-auto flex w-fit items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-600 shadow-sm dark:bg-ink-800 dark:text-ink-300">
          <Check className="h-3.5 w-3.5 text-accent-600 dark:text-accent-400" strokeWidth={3} /> Offer accepted. The price is agreed.
        </p>
      </div>
    </div>
  );
}

/** An example conversation about a Marketplace item, to show what Chat looks like. Not real messages. */
function MarketChatPreview() {
  return (
    <div aria-hidden="true" className={previewBoxClass}>
      <p className="eyebrow text-ink-400 dark:text-ink-500">Example · Work van for sale</p>
      <div className="mt-3 space-y-2 text-sm">
        <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-ink-700 shadow-sm dark:bg-ink-800 dark:text-ink-200">
          Hi, is the van still for sale? Could I see it on Saturday?
        </p>
        <p className="ml-auto flex w-fit max-w-[85%] items-center gap-2 rounded-2xl rounded-br-md bg-accent-500/15 px-3.5 py-2 font-semibold text-accent-800 dark:text-accent-300">
          <HandCoins className="h-4 w-4 shrink-0" /> Offer: £4,500
        </p>
        <p className="mx-auto flex w-fit items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink-600 shadow-sm dark:bg-ink-800 dark:text-ink-300">
          <Check className="h-3.5 w-3.5 text-accent-600 dark:text-accent-400" strokeWidth={3} /> Offer accepted. The price is agreed.
        </p>
      </div>
    </div>
  );
}

/** An example Community post, to show what the Community looks like. Not a real post. */
function CommunityPreview() {
  return (
    <div aria-hidden="true" className={previewBoxClass}>
      <p className="eyebrow text-ink-400 dark:text-ink-500">Example post</p>
      <div className="mt-3 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-500 text-sm font-bold text-ink-950">J</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink-900 dark:text-white">A JobDrop member</p>
          <p className="mt-1 text-sm text-ink-700 dark:text-ink-200">Patio finished today. Before and after! Tip: always check the fall for drainage.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <span className="flex h-14 items-center justify-center rounded-xl bg-ink-200 text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:bg-ink-800 dark:text-ink-400">
              Before
            </span>
            <span className="flex h-14 items-center justify-center rounded-xl bg-accent-500/20 text-[11px] font-semibold uppercase tracking-wide text-accent-800 dark:text-accent-300">
              After
            </span>
          </div>
          <div className="mt-3 flex items-center gap-4 text-xs font-semibold text-ink-500 dark:text-ink-400">
            <span className="inline-flex items-center gap-1.5">
              <Heart className="h-4 w-4" /> Like
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle className="h-4 w-4" /> Comment
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Trades gallery

const TRADE_INFO: Record<HomeTrade, { blurb: string; icon: LucideIcon }> = {
  Cleaner: { blurb: 'Homes, offices and end-of-tenancy cleans', icon: Sparkles },
  'Car Detailer': { blurb: 'Washes, valets and full details', icon: Car },
  Landscaper: { blurb: 'Patios, lawns and garden makeovers', icon: Trees },
  Builder: { blurb: 'Repairs, renovations and odd jobs', icon: Hammer },
  Gardener: { blurb: 'Mowing, hedges and seasonal tidy-ups', icon: Flower2 },
};

export function TradesGallery({ actions }: { actions: HomeActions }) {
  return (
    <section id="trades" className={cx(sectionClass, 'scroll-mt-20 py-20 sm:py-24')}>
      <Reveal>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading eyebrow="Browse by trade" title="Whatever the job, there is a local pro." />
          <div className="flex shrink-0 flex-wrap gap-2">
            <button type="button" onClick={actions.findWorker} className={cx(secondaryButtonClass, 'rounded-xl px-4 py-2.5 text-sm')}>
              <UserSearch className="h-4 w-4" /> Find a worker
            </button>
            <button type="button" onClick={actions.openBoard} className={cx(secondaryButtonClass, 'rounded-xl px-4 py-2.5 text-sm')}>
              <Search className="h-4 w-4" /> See all quick jobs
            </button>
          </div>
        </div>
      </Reveal>

      <div className="mt-10 grid auto-rows-[13rem] grid-cols-2 gap-4 md:grid-cols-4">
        {HOME_TRADES.map((trade, index) => {
          const info = TRADE_INFO[trade];
          return (
            <Reveal key={trade} delay={index * 80} className={cx(index === 0 && 'col-span-2 row-span-2')}>
              <button
                type="button"
                onClick={() => actions.openTrade(trade)}
                className="group relative block h-full w-full overflow-hidden rounded-3xl text-left shadow-sm ring-1 ring-ink-200 transition hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 dark:ring-ink-800"
              >
                <Photo photo={TRADE_PHOTOS[trade]} fallbackIcon={info.icon} className="absolute inset-0 h-full w-full transition duration-700 group-hover:scale-110" />
                <span className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/20 to-transparent transition group-hover:from-ink-950/90" />
                <span className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                  <span className="flex items-center gap-2">
                    <info.icon className="h-4 w-4 text-accent-300" />
                    <span className={cx('font-display font-semibold text-white', index === 0 ? 'text-3xl' : 'text-xl')}>{trade}</span>
                  </span>
                  <span className={cx('mt-1 block text-sm text-white/75', index !== 0 && 'hidden sm:block')}>{info.blurb}</span>
                  <span className="mt-2 inline-flex translate-y-1 items-center gap-1 text-xs font-semibold text-accent-300 opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                    See quick jobs <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </span>
              </button>
            </Reveal>
          );
        })}
      </div>

      <Reveal>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-semibold text-ink-600 dark:text-ink-300">More trades:</span>
          {TRADES.filter((trade) => !(HOME_TRADES as readonly Trade[]).includes(trade)).map((trade) => (
            <button
              key={trade}
              type="button"
              onClick={() => actions.openTrade(trade)}
              className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-white px-3 py-1.5 text-sm font-medium text-ink-700 transition hover:border-accent-500 hover:text-accent-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-200 dark:hover:border-accent-400 dark:hover:text-accent-300"
            >
              <span aria-hidden="true">{TRADE_STYLES[trade].icon}</span>
              {trade}
            </button>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

// Purpose and sign-up

export function JoinSection({ actions }: { actions: HomeActions }) {
  const { signedIn } = useAuth();
  // While Quick Jobs is hidden (Admin Control → Site sections), the first path is about hiring only;
  // a hidden Job Adverts (with Quick Jobs) takes the first two paths, and a hidden Marketplace the third.
  const { isPublic } = useSiteSections();
  const quick = isPublic('quick');
  const work = quick || isPublic('jobs');

  const allPaths = [
    quick
      ? {
          icon: HandHelping,
          title: 'I need help or I am hiring',
          text: 'Post quick jobs for local pros and advertise roles at your business.',
          button: signedIn ? 'Post a quick job' : 'Join as a Customer / Employer',
          action: actions.getHelp,
        }
      : {
          icon: BriefcaseBusiness,
          title: 'I am hiring',
          text: 'Advertise roles at your business and receive applications from local people.',
          button: signedIn ? 'Advertise a job' : 'Join as a Customer / Employer',
          action: actions.hire,
        },
    {
      icon: UserRound,
      title: 'I am looking for work',
      text: quick
        ? 'Find quick jobs near you, apply for local roles and show when you are free.'
        : 'Apply for local roles and show employers your work on your profile.',
      button: signedIn ? 'Browse jobs' : 'Join as a Worker / Job seeker',
      action: signedIn ? (isPublic('jobs') ? actions.findWork : actions.openBoard) : actions.joinAsWorker,
    },
    {
      icon: Tag,
      title: 'I want to buy or sell work gear',
      text: 'List vans, tractors, tools and workwear on the Marketplace, or find what you need.',
      button: signedIn ? 'Sell an item' : 'Join free and start selling',
      action: actions.sell,
    },
  ];
  const paths = allPaths.filter((_, index) => (index < 2 ? work : isPublic('market')));

  return (
    <section id="join" className={cx(sectionClass, 'scroll-mt-20 pb-20 sm:pb-24')}>
      <Reveal>
        <div className="relative overflow-hidden rounded-[2rem] bg-ink-950 px-6 py-14 text-white shadow-2xl sm:px-12 sm:py-20">
          <Photo photo={PHOTOS.community} fallbackIcon={Store} className="absolute inset-0 h-full w-full opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-br from-ink-950 via-ink-950/90 to-accent-950/80" />
          <div aria-hidden="true" className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent-500/25 blur-3xl" />

          <div className="relative grid gap-12 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div>
              <p className="eyebrow text-accent-300">Our purpose</p>
              <p className="mt-4 font-display text-3xl font-medium leading-tight sm:text-4xl lg:text-[2.75rem]">
                Good work should be easy to find, for the person who needs a hand <span className="italic text-accent-300">and</span> for the person
                ready to give one.
              </p>
            </div>
            <div className="grid gap-4">
              {paths.map((path) => (
                <div key={path.title} className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur transition hover:border-accent-400/50 hover:bg-white/10">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-500 text-ink-950">
                      <path.icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="font-bold">{path.title}</h3>
                      <p className="mt-1 text-sm text-white/70">{path.text}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={path.action}
                    className="group mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent-500 px-4 py-2.5 text-sm font-semibold text-ink-950 transition hover:bg-accent-400"
                  >
                    {path.button} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
