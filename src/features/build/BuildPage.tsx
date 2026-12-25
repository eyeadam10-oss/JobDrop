import {
  ArrowRight,
  BadgeCheck,
  Bell,
  CreditCard,
  Hammer,
  LayoutDashboard,
  LifeBuoy,
  Mail,
  MessagesSquare,
  PackageCheck,
  Search,
  ShoppingBag,
  UserCheck,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { cx } from '@/lib/utils';
import type { Page } from '@/types';
import { BUILD_DESCRIPTION, BUILD_EMAIL, BUILD_NEEDS } from './buildOptions';

/** Working parts of JobDrop itself, as examples of what the team can build. */
const BUILT_BY_JOBDROP: { title: string; text: string; icon: LucideIcon; page?: Page; pageLabel?: string }[] = [
  {
    title: 'Online shop with stock and orders',
    text: 'Products with photos and stock levels, a basket, delivery or collection, and order tracking.',
    icon: ShoppingBag,
    page: 'shop',
    pageLabel: 'See the JobDrop Shop',
  },
  {
    title: 'Secure card payments',
    text: 'Customers pay by card through Stripe, as they do for job adverts and Marketplace items here.',
    icon: CreditCard,
  },
  {
    title: 'Accounts and logins',
    text: 'Sign-up and login with an email code, and different roles: customers, workers, employers and staff.',
    icon: UserCheck,
  },
  {
    title: 'Messages and group chats',
    text: 'Private messages and live group chats, like JobDrop Chat and the Community.',
    icon: MessagesSquare,
  },
  {
    title: 'A staff dashboard',
    text: 'One place for your team to manage everything, with staff roles: like the admin area that runs JobDrop.',
    icon: LayoutDashboard,
  },
  {
    title: 'Email notifications',
    text: 'Automatic emails for new messages, applications and reminders, sent from your own address.',
    icon: Bell,
  },
  {
    title: 'Listings, profiles and search',
    text: 'Job adverts, a marketplace and profiles with photos, with search and filters.',
    icon: Search,
    page: 'workers',
    pageLabel: 'See Find a worker',
  },
  {
    title: 'Found on Google',
    text: 'Pages set up so Google can find them and show them properly in search results.',
    icon: BadgeCheck,
  },
];

const STEPS: { title: string; text: string }[] = [
  { title: 'Send us a message', text: 'Tell us about your business and what you need. You do not need a JobDrop account.' },
  { title: 'We get in touch', text: 'The team contacts you to ask for more details, so we understand exactly what you want.' },
  { title: 'You get a free quote', text: 'We send you a quote with what is included, how long it will take and how long free support lasts.' },
  { title: 'We build it and set it up', text: 'We build it for your business and set it up. You check it before it goes live.' },
  { title: 'Training for you and your staff', text: 'We show you and your team how to use it, so everyone is confident from day one.' },
];

interface Props {
  onContact: () => void;
  onNavigate: (page: Page) => void;
  /** Whether the visitor may open a page (a part of the site may be hidden, see siteSections.ts). */
  canOpen: (page: Page) => boolean;
}

/** JobDrop Build: what the team can make for a business, and how to ask for it. */
export default function BuildPage({ onContact, onNavigate, canOpen }: Props) {
  const contactButton = (
    <button type="button" onClick={onContact} className={cx(primaryButtonClass, 'whitespace-nowrap px-4 py-2.5 text-sm')}>
      <Mail className="h-4 w-4" /> Message the team
    </button>
  );

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="JobDrop Build"
        eyebrowIcon={<Hammer />}
        title="Websites, tools and spreadsheets for your business"
        description={BUILD_DESCRIPTION}
        actions={contactButton}
      />

      <section aria-labelledby="build-what">
        <h2 id="build-what" className="font-display text-2xl font-semibold text-ink-900 dark:text-white">
          What we can build
        </h2>
        <p className="mt-1.5 text-sm text-ink-600 dark:text-ink-400">
          Each one is made for your business, the way you work. Pick one, or put several together in one system.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BUILD_NEEDS.map((need) => (
            <article key={need.id} className={cx(cardClass, 'flex gap-3 p-5')}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-500/15 text-accent-700 dark:text-accent-400">
                <need.icon className="h-5 w-5" />
              </span>
              <span>
                <h3 className="font-semibold text-ink-900 dark:text-white">{need.label}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-600 dark:text-ink-400">{need.description}</p>
              </span>
            </article>
          ))}
        </div>
      </section>

      <section className="flex flex-col items-start gap-4 rounded-2xl border border-accent-300 bg-accent-50 p-6 dark:border-accent-500/40 dark:bg-accent-500/10 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-500 text-ink-950">
            <PackageCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-xl font-semibold text-ink-900 dark:text-white">Already built and ready to use</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-700 dark:text-ink-300">
              Tools and spreadsheets we have already made, with the price shown: buy one by card today. Need it changed for your business? Ask
              us, and we can set a personal price just for you.
            </p>
          </div>
        </div>
        <button type="button" onClick={() => onNavigate('build-ready')} className={cx(primaryButtonClass, 'whitespace-nowrap px-4 py-2.5 text-sm')}>
          See ready-made products <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      <section aria-labelledby="build-ours">
        <h2 id="build-ours" className="font-display text-2xl font-semibold text-ink-900 dark:text-white">
          Built by JobDrop
        </h2>
        <p className="mt-1.5 text-sm text-ink-600 dark:text-ink-400">
          Our team built this website. Every part below is working on JobDrop today, and we can build the same for your business.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {BUILT_BY_JOBDROP.map((item) => (
            <article key={item.title} className={cx(cardClass, 'flex gap-3 p-5')}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-900 text-accent-400 dark:bg-ink-800">
                <item.icon className="h-5 w-5" />
              </span>
              <span className="flex flex-col">
                <h3 className="font-semibold text-ink-900 dark:text-white">{item.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-600 dark:text-ink-400">{item.text}</p>
                {item.page && canOpen(item.page) && (
                  <button
                    type="button"
                    onClick={() => item.page && onNavigate(item.page)}
                    className="mt-2 inline-flex items-center gap-1 self-start text-sm font-semibold text-accent-700 hover:underline dark:text-accent-400"
                  >
                    {item.pageLabel} <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </span>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="build-how" className={cx(cardClass, 'p-6 sm:p-8')}>
        <h2 id="build-how" className="font-display text-2xl font-semibold text-ink-900 dark:text-white">
          How it works
        </h2>
        <p className="mt-1.5 text-sm text-ink-600 dark:text-ink-400">
          For something made just for you there are no fixed prices: every business is different, so every quote is made for you, and it is
          free.
        </p>
        <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-500 text-sm font-bold text-ink-950">
                {index + 1}
              </span>
              <span>
                <span className="block font-semibold text-ink-900 dark:text-white">{step.title}</span>
                <span className="mt-0.5 block text-sm leading-relaxed text-ink-600 dark:text-ink-400">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-accent-300 bg-accent-50 p-4 dark:border-accent-500/40 dark:bg-accent-500/10">
            <p className="flex items-center gap-2 font-semibold text-ink-900 dark:text-white">
              <LifeBuoy className="h-4 w-4 text-accent-700 dark:text-accent-400" /> Free support after it goes live
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-700 dark:text-ink-300">
              For at least 12 months, and longer for bigger projects, contact us about any problem and we will look at it at no extra
              cost. Your quote says exactly how long.
            </p>
          </div>
          <div className="rounded-xl border border-ink-200 bg-ink-50 p-4 dark:border-ink-700 dark:bg-ink-800">
            <p className="flex items-center gap-2 font-semibold text-ink-900 dark:text-white">
              <Wrench className="h-4 w-4 text-accent-700 dark:text-accent-400" /> Optional maintenance plan
            </p>
            <p className="mt-1 text-sm leading-relaxed text-ink-700 dark:text-ink-300">
              After the free support ends, you can choose a maintenance plan as a subscription, so we keep looking after it, fix any
              problems and keep it up to date. It is up to you.
            </p>
          </div>
        </div>
      </section>

      <section className="flex flex-col items-start gap-4 rounded-2xl bg-ink-900 p-6 text-white dark:bg-ink-800 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <p className="flex items-center gap-2 font-display text-2xl font-semibold">
            <Mail className="h-6 w-6 text-accent-400" /> Tell us what you need
          </p>
          <p className="mt-1.5 text-sm text-ink-300">
            Send the team a message and we will get back to you. Or email us at{' '}
            <a href={`mailto:${BUILD_EMAIL}`} className="font-semibold text-accent-400 hover:underline">
              {BUILD_EMAIL}
            </a>
            .
          </p>
        </div>
        <button type="button" onClick={onContact} className={cx(secondaryButtonClass, 'whitespace-nowrap px-5 py-3 text-sm')}>
          Message the team <ArrowRight className="h-4 w-4" />
        </button>
      </section>
    </div>
  );
}
