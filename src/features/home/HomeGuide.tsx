import { useState, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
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
import { Reveal } from '@/components/ui/Reveal';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { ROLE_LABELS } from '@/constants';
import { CAN_DO, GUIDE_ROLES, type MemberRole } from '@/features/guide/guideData';
import { RoleMenu } from '@/features/guide/RoleMenu';
import { BUSINESS } from '@/features/legal/business';
import { useSiteSections } from '@/features/sections/siteSections';
import { cx } from '@/lib/utils';
import { SectionHeading, sectionClass, type HomeActions } from './homeUi';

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

/** Front page: how to create an account, which account type to pick, and what each one sees. */
export function QuickGuide({ actions }: { actions: HomeActions }) {
  const { signedIn } = useAuth();
  const { isPublic } = useSiteSections();
  const [active, setActive] = useState<MemberRole>('customer');
  const role = GUIDE_ROLES.find((option) => option.id === active) ?? GUIDE_ROLES[0];
  const other = GUIDE_ROLES.find((option) => option.id !== active) ?? GUIDE_ROLES[1];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    setActive(other.id);
    document.getElementById(`guide-tab-${other.id}`)?.focus();
  };

  const abilities = CAN_DO.filter((line) => !line.section || isPublic(line.section));
  const can = abilities.filter((line) => line[role.id]);
  const cannot = abilities.filter((line) => !line[role.id]);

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
          {GUIDE_ROLES.map((option) => (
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
            <div className="mt-4">
              <RoleMenu role={active} />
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

        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-ink-600 dark:text-ink-300">Every step with pictures, plus help if something goes wrong.</p>
          <button type="button" onClick={actions.openGuide} className={cx(secondaryButtonClass, 'group rounded-xl px-5 py-3 text-sm')}>
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Read the full guide
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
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
