import { useState, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  FileText,
  LifeBuoy,
  MailCheck,
  Monitor,
  Smartphone,
  UserPlus,
  UserRound,
  UsersRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { MEMBER_MIN_PASSWORD } from '@/auth/codeHelpers';
import { canViewPage } from '@/auth/permissions';
import { HOME_ITEM, menuFor } from '@/components/layout/menu';
import { Reveal } from '@/components/ui/Reveal';
import { primaryButtonClass } from '@/components/ui/styles';
import { ROLE_LABELS } from '@/constants';
import { BUSINESS } from '@/features/legal/business';
import { useSiteSections, type SiteSection } from '@/features/sections/siteSections';
import { POSTING_FEES } from '@/lib/listing';
import { cx } from '@/lib/utils';
import type { Page } from '@/types';
import { SectionHeading, sectionClass, type HomeActions } from './homeUi';

type MemberRole = 'customer' | 'worker';

const ROLES: { id: MemberRole; icon: LucideIcon; wants: string; short: string }[] = [
  { id: 'customer', icon: BriefcaseBusiness, wants: 'You want to hire people', short: 'employers' },
  { id: 'worker', icon: UserRound, wants: 'You want to find work', short: 'job seekers' },
];

const SIGN_UP_STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: UserPlus, title: 'Press Join free', text: 'It’s at the top of this page. Already have an account? Press Log in instead.' },
  {
    icon: UsersRound,
    title: 'Choose your account type',
    text: 'Customer / Employer if you want to hire people, Worker / Job seeker if you want to find work. See the difference below.',
  },
  {
    icon: FileText,
    title: 'Fill in your details',
    text: `Your full name, email, phone number and a password of at least ${MEMBER_MIN_PASSWORD} characters. Tick the box for the Terms and Conditions, then press Create account.`,
  },
  { icon: MailCheck, title: 'Check your email', text: 'Type the code we email you and press Verify email. Nothing there? Look in your junk or spam folder.' },
  {
    icon: UserRound,
    title: 'Finish your profile',
    text: 'Open Communication, then My profile. Only your area must be filled in (and your business name, if you hire for a business).',
  },
];

/** What each account type can do. A line tied to a part of the site the team has hidden is left out with it. */
const CAN_DO: { text: string; customer: boolean; worker: boolean; section?: SiteSection }[] = [
  { text: `Advertise a job (${POSTING_FEES.advert.price} ${POSTING_FEES.advert.duration})`, customer: true, worker: false },
  { text: 'See who applied to your adverts and open their CVs', customer: true, worker: false },
  { text: 'Post quick jobs for free', customer: true, worker: false, section: 'quick' },
  { text: 'Show your business name, logo and photos on your profile', customer: true, worker: false },
  { text: 'Apply for jobs, with a CV or cover letter if the employer asks', customer: false, worker: true },
  { text: 'Pick up quick jobs', customer: false, worker: true, section: 'quick' },
  { text: 'Show your trades, working days and photos of your work', customer: false, worker: true },
  { text: `Buy and sell work gear (${POSTING_FEES.listing.price} to list an item, no commission)`, customer: true, worker: true },
  { text: 'Buy from the JobDrop Shop', customer: true, worker: true },
  { text: 'Use Chat, the Community and group chats', customer: true, worker: true },
];

type PageNote = { text: string; quiet?: boolean };

/** Notes beside pages that both account types see but use differently. */
const SHARED_PAGE_NOTES: Record<MemberRole, Partial<Record<Page, PageNote>>> = {
  customer: { 'jobs-dashboard': { text: 'Look only, no Apply button', quiet: true }, 'local-board': { text: 'Look only', quiet: true } },
  worker: { 'jobs-dashboard': { text: 'You can apply for jobs' }, 'local-board': { text: 'You can pick up jobs' } },
};

const asRole = (role: MemberRole) => ({ role, isAdmin: false });

/** Front page: how to create an account, which account type to pick, and what each one sees. */
export function QuickGuide({ actions }: { actions: HomeActions }) {
  const { signedIn } = useAuth();
  const { isPublic } = useSiteSections();
  const [active, setActive] = useState<MemberRole>('customer');
  const role = ROLES.find((option) => option.id === active) ?? ROLES[0];
  const other = ROLES.find((option) => option.id !== active) ?? ROLES[1];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    setActive(other.id);
    document.getElementById(`guide-tab-${other.id}`)?.focus();
  };

  const abilities = CAN_DO.filter((line) => !line.section || isPublic(line.section));
  const can = abilities.filter((line) => line[role.id]);
  const cannot = abilities.filter((line) => !line[role.id]);

  // The real menu for this account type, as the site would draw it.
  const menu = menuFor(asRole(role.id), isPublic);
  const noteFor = (page: Page): PageNote | undefined => {
    if (!canViewPage(page, asRole(other.id), isPublic)) return { text: `Only ${role.short} see this` };
    return SHARED_PAGE_NOTES[role.id][page];
  };

  return (
    <section id="guide" className="scroll-mt-20 border-y border-ink-200 bg-white/50 py-20 dark:border-ink-800 dark:bg-ink-900/30 sm:py-24">
      <div className={sectionClass}>
        <Reveal>
          <SectionHeading
            center
            eyebrow="Quick guide"
            title="Get started in a few minutes."
            text="How to create your free account, which account type to choose, and what you will see once you are in."
          />
        </Reveal>

        {/* 1. Creating an account */}
        <h3 className="mt-12 text-center text-lg font-bold text-ink-900 dark:text-white">Create your account</h3>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {SIGN_UP_STEPS.map((step, index) => (
            <li
              key={step.title}
              className={cx(
                'rounded-3xl border border-ink-200 bg-white p-5 shadow-sm dark:border-ink-800 dark:bg-ink-900',
                index === SIGN_UP_STEPS.length - 1 && 'sm:col-span-2 lg:col-span-1',
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-accent-700 dark:text-accent-400">0{index + 1}</span>
                <step.icon className="h-5 w-5 text-accent-700 dark:text-accent-400" aria-hidden="true" />
              </div>
              <p className="mt-3 font-bold text-ink-900 dark:text-white">{step.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-600 dark:text-ink-300">{step.text}</p>
            </li>
          ))}
        </ol>

        {/* 2. Which account type, and what each one sees */}
        <h3 className="mt-16 text-center text-lg font-bold text-ink-900 dark:text-white">Which account should I choose?</h3>
        <p className="mx-auto mt-2 max-w-2xl text-center text-sm leading-relaxed text-ink-600 dark:text-ink-300">
          Only buying or selling? Either one works. Choose carefully: you can&apos;t change your account type yourself later.
        </p>

        <div
          role="tablist"
          aria-label="Account type"
          onKeyDown={onKeyDown}
          className="mx-auto mt-6 flex w-fit flex-wrap justify-center gap-1 rounded-2xl border border-ink-200 bg-white p-1.5 shadow-sm dark:border-ink-800 dark:bg-ink-900"
        >
          {ROLES.map((option) => (
            <button
              key={option.id}
              id={`guide-tab-${option.id}`}
              type="button"
              role="tab"
              aria-selected={active === option.id}
              aria-controls="guide-panel"
              tabIndex={active === option.id ? 0 : -1}
              onClick={() => setActive(option.id)}
              className={cx(
                'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition',
                active === option.id
                  ? 'bg-accent-700 text-white shadow-sm dark:bg-accent-500 dark:text-ink-950'
                  : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-white',
              )}
            >
              <option.icon className="h-4 w-4" aria-hidden="true" />
              {ROLE_LABELS[option.id]}
            </button>
          ))}
        </div>

        <div id="guide-panel" role="tabpanel" aria-labelledby={`guide-tab-${active}`} className="mt-8 grid gap-6 lg:grid-cols-2">
          <div key={`can-${active}`} className="animate-fade-up rounded-3xl border lg:sticky lg:top-24 lg:self-start border-ink-200 bg-white p-6 shadow-sm dark:border-ink-800 dark:bg-ink-900">
            <p className="eyebrow text-accent-700 dark:text-accent-400">{role.wants}</p>
            <p className="mt-2 text-lg font-bold text-ink-900 dark:text-white">With a {ROLE_LABELS[role.id]} account you can</p>
            <ul className="mt-4 space-y-2.5">
              {can.map((line) => (
                <li key={line.text} className="flex items-start gap-2.5 text-sm text-ink-700 dark:text-ink-200">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  {line.text}
                </li>
              ))}
            </ul>
            {cannot.length > 0 && (
              <>
                <p className="mt-6 text-sm font-semibold text-ink-500 dark:text-ink-400">Only with a {ROLE_LABELS[other.id]} account</p>
                <ul className="mt-2.5 space-y-2.5">
                  {cannot.map((line) => (
                    <li key={line.text} className="flex items-start gap-2.5 text-sm text-ink-500 dark:text-ink-400">
                      <X className="mt-0.5 h-4 w-4 shrink-0 text-ink-400 dark:text-ink-500" aria-hidden="true" />
                      {line.text}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <button type="button" onClick={() => actions.join(role.id)} className={cx(primaryButtonClass, 'group mt-7 rounded-xl px-5 py-3 text-sm')}>
              {signedIn ? 'Finish my profile' : `Create a ${ROLE_LABELS[role.id]} account`}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
            </button>
          </div>

          <div key={`menu-${active}`} className="animate-fade-up rounded-3xl border border-ink-200 bg-white p-6 shadow-sm dark:border-ink-800 dark:bg-ink-900">
            <p className="eyebrow text-accent-700 dark:text-accent-400">Your menu</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-600 dark:text-ink-300">
              What you will see in the menu once you log in. On the website, press a section name to open it.
            </p>
            <div className="mt-4 rounded-2xl border border-ink-200 bg-ink-50 p-3 dark:border-ink-700 dark:bg-ink-950/60">
              <MenuRow label={HOME_ITEM.label} icon={HOME_ITEM.icon} />
              {menu.groups.map((group) => (
                <div key={group.id} className="mt-2">
                  <MenuRow label={group.title} icon={group.icon} />
                  <ul className="ml-6 border-l border-ink-200 pl-2 dark:border-ink-700">
                    {group.items.map((item) => {
                      const note = noteFor(item.page);
                      const highlight = note !== undefined && !note.quiet;
                      return (
                        <li
                          key={item.page}
                          className={cx(
                            'my-0.5 flex flex-wrap items-center justify-between gap-x-3 rounded-lg px-2.5 py-1.5',
                            highlight && 'bg-accent-500/10 ring-1 ring-accent-500/50',
                          )}
                        >
                          <span>
                            <span className={cx('block text-sm font-semibold', highlight ? 'text-accent-800 dark:text-accent-300' : 'text-ink-800 dark:text-ink-100')}>
                              {item.label}
                            </span>
                            <span className="block text-xs text-ink-500 dark:text-ink-400">{item.hint}</span>
                          </span>
                          {note && (
                            <span className={cx('text-xs', highlight ? 'font-bold text-accent-800 dark:text-accent-300' : 'font-semibold text-ink-500 dark:text-ink-400')}>
                              {note.text}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
              {menu.systemItems.map((item) => (
                <div key={item.page} className="mt-2">
                  <MenuRow label={item.label} icon={item.icon} />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Getting around */}
        <h3 className="mt-16 text-center text-lg font-bold text-ink-900 dark:text-white">Find your way around</h3>
        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          <Tip icon={Monitor} title="On a computer" text="The menu is down the left side of every page. Press a section, like Marketplace, to see its pages." />
          <Tip icon={Smartphone} title="On a phone" text="Press the menu button (three lines) at the top of the screen, then choose a page." />
          <Tip icon={LifeBuoy} title="Stuck?" text={`Press Feedback in the corner of any page, or email ${BUSINESS.email}. We will help.`} />
        </ul>
      </div>
    </section>
  );
}

function MenuRow({ label, icon: Icon }: { label: string; icon: LucideIcon }) {
  return (
    <p className="flex items-center gap-2 px-2.5 py-1.5 text-sm font-bold text-ink-900 dark:text-white">
      <Icon className="h-4 w-4 text-ink-500 dark:text-ink-400" aria-hidden="true" />
      {label}
    </p>
  );
}

function Tip({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <li className="flex gap-3 rounded-3xl border border-ink-200 bg-white p-5 shadow-sm dark:border-ink-800 dark:bg-ink-900">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-500/10 text-accent-700 dark:text-accent-400" aria-hidden="true">
        <Icon className="h-5 w-5" />
      </span>
      <span>
        <span className="block font-bold text-ink-900 dark:text-white">{title}</span>
        <span className="mt-1 block text-sm leading-relaxed text-ink-600 dark:text-ink-300">{text}</span>
      </span>
    </li>
  );
}
