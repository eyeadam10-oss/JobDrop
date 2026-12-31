import { useEffect, useState, type ReactNode } from 'react';
import { BookOpen, Check, LogIn, Printer, ShieldAlert, UserPlus, X } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { MEMBER_MIN_PASSWORD } from '@/auth/codeHelpers';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { MAX_PROFILE_TRADES, ROLE_LABELS } from '@/constants';
import { usePostingFees } from '@/features/fees/postingFees';
import { BUSINESS } from '@/features/legal/business';
import { MAX_PROFILE_PHOTOS } from '@/features/profiles/profilePhotos';
import { useSiteSections } from '@/features/sections/siteSections';
import { POSTING_FEES } from '@/lib/listing';
import { cx, scrollToId } from '@/lib/utils';
import { canDo, type MemberRole } from './guideData';
import { RoleMenu } from './RoleMenu';

// The full "How to use JobDrop" guide, at /guide. It follows the team's PDF guide, part by part. The pictures are
// screenshots from that guide (public/guide/), with red numbered boxes that match the numbered steps beside them.

interface GuideImage {
  src: string;
  width: number;
  height: number;
  alt: string;
}

const IMAGES = {
  frontPage: {
    src: '/guide/front-page.webp',
    width: 1600,
    height: 1200,
    alt: 'The JobDrop front page. Join free (1) and Log in (2) are at the top right; Find work (3) and Browse the Market (4) are under the search box.',
  },
  accountType: {
    src: '/guide/account-type.webp',
    width: 866,
    height: 700,
    alt: 'The two account types on the sign-up form: Customer / Employer (1) and Worker / Job seeker (2).',
  },
  createAccount: {
    src: '/guide/create-account.webp',
    width: 866,
    height: 1414,
    alt: 'The sign-up form: account type (1), full name (2), email (3), phone number (4), password (5), the Terms and Conditions box (6) and the Create account button (7).',
  },
  logIn: {
    src: '/guide/log-in.webp',
    width: 896,
    height: 906,
    alt: 'The log in form: email (1), password (2) and the Log in button (3).',
  },
  forgotPassword: {
    src: '/guide/forgot-password.webp',
    width: 896,
    height: 1064,
    alt: 'The Forgot password form: email (1) and the Email me a code button (2).',
  },
  computer: {
    src: '/guide/computer.webp',
    width: 1600,
    height: 1200,
    alt: 'The menu down the left side on a computer: Home (1), Job Adverts (2), Marketplace (3), JobDrop Shop (4), and Log in or Create account (5).',
  },
  phone: {
    src: '/guide/phone.webp',
    width: 1537,
    height: 1600,
    alt: 'JobDrop on a phone: the menu button at the top (1) and the list of pages it opens (2).',
  },
  market: {
    src: '/guide/market.webp',
    width: 1600,
    height: 1200,
    alt: 'The Marketplace: the types of item (1) and the search and sort boxes (2).',
  },
  shop: {
    src: '/guide/shop.webp',
    width: 1200,
    height: 900,
    alt: 'The JobDrop Shop: the types of product (1) and the Basket (2).',
  },
} satisfies Record<string, GuideImage>;

const SECTIONS = [
  { id: 'guide-start', title: 'Start on the front page' },
  { id: 'guide-account-type', title: 'Choose your account type' },
  { id: 'guide-create', title: 'Create your account' },
  { id: 'guide-log-in', title: 'Log in next time' },
  { id: 'guide-menus', title: 'What you see after you log in' },
  { id: 'guide-around', title: 'Find your way around' },
  { id: 'guide-profile', title: 'Set up your profile' },
  { id: 'guide-help', title: 'If something goes wrong' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

/** The full guide page. Open to everyone. */
export default function GuidePage() {
  const { signedIn, openAuth } = useAuth();
  const { isPublic } = useSiteSections();
  // A part the team has hidden (Admin Control → Site sections) is left out of the guide with it.
  const quick = isPublic('quick');
  const jobs = isPublic('jobs');
  // What posting costs now, as the team set it (Admin Control → Payments → Posting fees).
  const fees = usePostingFees();
  const advertPrice = fees.fee('advert').price;
  const listingPrice = fees.fee('listing').price;
  const advertFree = fees.fee('advert').free;
  const listingFree = fees.fee('listing').free;
  const [preparingPrint, setPreparingPrint] = useState(false);
  usePrintInLightColours();

  // Pictures load as they scroll into view; load them all first, so none is missing from the printout.
  const printGuide = async () => {
    setPreparingPrint(true);
    const pictures = Array.from(document.querySelectorAll<HTMLImageElement>('[data-guide-picture]'));
    pictures.forEach((picture) => {
      picture.loading = 'eager';
    });
    await Promise.all(pictures.map((picture) => picture.decode().catch(() => undefined)));
    setPreparingPrint(false);
    window.print();
  };

  const abilities = canDo({ advert: advertPrice, listing: listingPrice }).filter((line) => !line.section || isPublic(line.section));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quick guide"
        eyebrowIcon={<BookOpen className="h-5 w-5" />}
        title="How to use JobDrop"
        description="JobDrop is free to join. Follow the red numbers in each picture."
        actions={
          <button
            type="button"
            onClick={() => void printGuide()}
            disabled={preparingPrint}
            className={cx(secondaryButtonClass, 'shrink-0 rounded-xl px-4 py-2.5 text-sm disabled:opacity-60 print:hidden')}
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            {preparingPrint ? 'Getting the pictures…' : 'Print or save as PDF'}
          </button>
        }
      />

      <nav aria-label="On this page" className={cx(cardClass, 'p-5 sm:p-6 print:hidden')}>
        <p className="eyebrow text-ink-500 dark:text-ink-400">On this page</p>
        <ol className="mt-3 grid gap-x-6 gap-y-1 sm:grid-flow-col sm:grid-cols-2 sm:grid-rows-4">
          {SECTIONS.map((section, index) => (
            <li key={section.id}>
              <button
                type="button"
                onClick={() => scrollToId(section.id)}
                className="flex w-full items-baseline gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium text-ink-700 transition hover:bg-ink-100 hover:text-ink-900 dark:text-ink-200 dark:hover:bg-ink-800 dark:hover:text-white"
              >
                <span className="w-4 shrink-0 font-mono text-xs text-accent-700 dark:text-accent-400">{index < SECTIONS.length - 1 ? index + 1 : ''}</span>
                {section.title}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <Section id="guide-start" number={1}>
        <p className={textClass}>
          Go to <Name>jobdrop.work</Name>.
        </p>
        <Picture image={IMAGES.frontPage} />
        <Steps
          columns
          items={[
            <>
              <Name>Join free</Name>: create an account
            </>,
            <>
              <Name>Log in</Name>: if you already have one
            </>,
            <>
              <Name>Find work</Name>: see jobs
            </>,
            <>
              <Name>Browse the Market</Name>: see items for sale
            </>,
          ]}
        />
      </Section>

      <Section id="guide-account-type" number={2}>
        <PictureBeside image={IMAGES.accountType}>
          <Steps
            items={[
              <>
                <Name>{ROLE_LABELS.customer}</Name>: you want to hire people
              </>,
              <>
                <Name>{ROLE_LABELS.worker}</Name>: you want to find work
              </>,
            ]}
          />
          <Note tone="warning">Only buying or selling? Pick either one. Choose carefully, because you cannot change it yourself later.</Note>
        </PictureBeside>
        <GuideTable
          caption="What each account type can do"
          headers={['What you can do', ROLE_LABELS.customer, ROLE_LABELS.worker]}
          rows={abilities.map((line) => ({
            key: line.text,
            cells: [line.text, <YesNo key="customer" yes={line.customer} />, <YesNo key="worker" yes={line.worker} />],
          }))}
        />
      </Section>

      <Section id="guide-create" number={3}>
        <PictureBeside image={IMAGES.createAccount}>
          <Steps
            items={[
              'Pick your account type',
              'Type your full name',
              'Type your email',
              'Type your phone number',
              `Choose a password with at least ${MEMBER_MIN_PASSWORD} characters`,
              <>
                Read the <Name>Terms and Conditions</Name>, then tick the box
              </>,
              <>
                Press <Name>Create account</Name>
              </>,
            ]}
          />
          <Note>
            If you see <Name>Check your email</Name>, type the code from the email and press <Name>Verify email</Name>. Nothing there? Look in
            your junk or spam folder.
          </Note>
        </PictureBeside>
      </Section>

      <Section id="guide-log-in" number={4}>
        <PictureBeside image={IMAGES.logIn}>
          <Steps
            items={[
              'Type your email',
              'Type your password',
              <>
                Press <Name>Log in</Name>
              </>,
            ]}
          />
        </PictureBeside>
        <SubHeading>Forgot your password?</SubHeading>
        <PictureBeside image={IMAGES.forgotPassword}>
          <p className={textClass}>
            Press <Name>Forgot password?</Name> on the log in form.
          </p>
          <Steps
            items={[
              'Type your email',
              <>
                Press <Name>Email me a code</Name>, then enter the code and your new password
              </>,
            ]}
          />
        </PictureBeside>
      </Section>

      <Section
        id="guide-menus"
        number={5}
        intro="The highlighted pages are different for each account. Everything else is the same. This is a drawing of the menu with every section open; on the website, press a section name to open it."
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <RoleColumn role="customer">
            <Bullets
              items={[
                ...(jobs
                  ? [
                      <>
                        <Name>Advertise a Job</Name>: write your advert and {advertFree ? 'publish it for free' : `pay ${advertPrice}`}. It stays live{' '}
                        {POSTING_FEES.advert.duration}.
                      </>,
                      <>
                        <Name>My Adverts</Name>: see who applied, open their CVs and edit your advert for free.
                      </>,
                      <>
                        <Name>Dashboard</Name> (under Job Adverts): look at live job adverts. You will not see an Apply Now button.
                      </>,
                    ]
                  : []),
                ...(quick
                  ? [
                      <>
                        <Name>Post a Quick Job</Name>: get help from local pros, for free.
                      </>,
                    ]
                  : []),
                <>
                  <Name>My profile</Name>: add your business name, logo and photos if you hire for a business.
                </>,
              ]}
            />
          </RoleColumn>
          <RoleColumn role="worker">
            <Bullets
              items={[
                ...(jobs
                  ? [
                      <>
                        <Name>Dashboard</Name> (under Job Adverts): open a job and press <Name>Apply Now</Name>. Add a CV or cover letter if the employer
                        asks for one.
                      </>,
                    ]
                  : []),
                ...(quick
                  ? [
                      <>
                        <Name>Dashboard</Name> (under Quick Jobs): find quick jobs to pick up.
                      </>,
                    ]
                  : []),
                <>
                  <Name>My profile</Name>: show your trades, working days and photos of your work.
                </>,
                ...(jobs
                  ? [
                      <>
                        You will not see <Name>Advertise a Job</Name> or <Name>My Adverts</Name>.
                      </>,
                    ]
                  : []),
              ]}
            />
          </RoleColumn>
        </div>
      </Section>

      <Section id="guide-around" number={6}>
        <SubHeading first>On a computer</SubHeading>
        <Picture image={IMAGES.computer} />
        <Steps
          columns
          items={[
            <>
              <Name>Home</Name>: back to the front page
            </>,
            <>
              <Name>Job Adverts</Name>: find a job, or advertise one
            </>,
            <>
              <Name>Marketplace</Name>: buy and sell work gear
            </>,
            <>
              <Name>JobDrop Shop</Name>: buy from JobDrop itself
            </>,
            <>
              <Name>Log in</Name> or <Name>Create account</Name>
            </>,
          ]}
        />
        <Note>
          After you log in, the menu also shows <Name>Chat</Name>, <Name>Community</Name>, <Name>My profile</Name> and <Name>Settings</Name>.
        </Note>

        <SubHeading>On a phone</SubHeading>
        <PictureBeside image={IMAGES.phone}>
          <Steps
            items={[
              'Press the menu button (three lines) at the top of the screen',
              'Choose a page',
            ]}
          />
        </PictureBeside>

        {isPublic('market') && (
          <>
        <SubHeading>Marketplace</SubHeading>
        <Picture image={IMAGES.market} />
        <Steps columns items={['Pick a type of item', 'Search or sort the list']} />
        <Note>
          To sell, log in and open <Name>Marketplace</Name>, then <Name>Sell an item</Name>.{' '}
          {listingFree ? 'Listing an item is free right now' : `It costs ${listingPrice} to list an item`}, with no commission when it sells.
        </Note>
          </>
        )}

        {isPublic('shop') && (
          <>
        <SubHeading>JobDrop Shop</SubHeading>
        <Picture image={IMAGES.shop} />
        <Steps
          columns
          items={[
            'Pick a type of product',
            <>
              Open your <Name>Basket</Name> to pay by card
            </>,
          ]}
        />
          </>
        )}
      </Section>

      <Section id="guide-profile" number={7}>
        <p className={textClass}>
          Log in, open the menu and press <Name>Communication</Name>, then <Name>My profile</Name>. Only the boxes marked with a red star{' '}
          <span className="font-bold text-red-600 dark:text-red-400">*</span> must be filled in.
        </p>
        <GuideTable
          caption={`What to add with a ${ROLE_LABELS.worker} account`}
          headers={[ROLE_LABELS.worker, 'What to add']}
          rows={[
            ['Your area', <MustFill key="m">Your town, such as “Bicester, OX26”.</MustFill>],
            ['Profile photo', 'A clear photo of your face'],
            ['Headline', 'One line about you'],
            [`Your trades (up to ${MAX_PROFILE_TRADES})`, quick ? `Up to ${MAX_PROFILE_TRADES}. You need at least one to appear on Find a worker.` : `Up to ${MAX_PROFILE_TRADES}`],
            ['How far will you travel?', 'Pick a distance'],
            ['Days you usually work', 'Press each day'],
            ['About me', 'What you do and what you are good at'],
            ['Photos of your work', `Up to ${MAX_PROFILE_PHOTOS}, your own work only`],
            [
              'Show my profile to everyone',
              `Tick to let people without an account see it${quick ? ' and list you on Find a worker' : ''}. Needs at least one trade.`,
            ],
          ].map(([name, text]) => ({ key: String(name), cells: [name, text] }))}
        />
        <GuideTable
          caption={`What to add with a ${ROLE_LABELS.customer} account`}
          headers={[ROLE_LABELS.customer, 'What to add']}
          rows={[
            ['Your area, or Where is the business?', <MustFill key="m">The town or area.</MustFill>],
            ['I’m hiring for a business', 'Tick if you are'],
            ['Business name', <MustFill key="m">Only if you ticked the box above.</MustFill>],
            ['Profile photo, or Logo', 'A photo of you, or your business logo'],
            ['What does your business do?', 'Only for a business: one line about it'],
            ['About me, or About the business', 'A few words'],
            ['Photos', `Only for a business: up to ${MAX_PROFILE_PHOTOS} photos of your premises, your team at work or what you make`],
            ['Show my profile to everyone', 'Only for a business. Tick to let people without an account see it, for example people reading your job adverts.'],
          ].map(([name, text]) => ({ key: String(name), cells: [name, text] }))}
        />
        <p className={textClass}>
          Press <Name>Save profile</Name>, then <Name>See my profile</Name> to check it.
        </p>
        <Note tone="warning" icon>
          <Name>Stay safe:</Name> do not put your phone number, email address or links in your profile. People message you through JobDrop Chat.
        </Note>
      </Section>

      <Section id="guide-help">
        <GuideTable
          caption="Problems and what to do"
          headers={['Problem', 'What to do']}
          rows={[
            ['The code has not arrived', 'Check your junk or spam folder, then ask for a new code. Only the newest code works.'],
            [
              'I forgot my password',
              <span key="t">
                Press <Name>Log in</Name>, then <Name>Forgot password?</Name> Enter your email, press <Name>Email me a code</Name>, then type the code and
                your new password.
              </span>,
            ],
            [
              'It says my email already has an account',
              <span key="t">
                Press <Name>Log in</Name> instead of creating a new account.
              </span>,
            ],
            [
              'I cannot see a page in the menu',
              <span key="t">
                Log in first. Some pages, such as <Name>Advertise a Job</Name>, only show for {ROLE_LABELS.customer} accounts.
              </span>,
            ],
            ['My photo will not upload', 'Use a JPG, PNG or WebP photo.'],
            [
              'Something else',
              <span key="t">
                Press <Name>Feedback</Name> in the corner, or email{' '}
                <a href={`mailto:${BUSINESS.email}`} className="font-semibold text-accent-700 underline underline-offset-2 dark:text-accent-400">
                  {BUSINESS.email}
                </a>
                .
              </span>,
            ],
          ].map(([problem, answer]) => ({ key: String(problem), cells: [problem, answer] }))}
        />
      </Section>

      {!signedIn && (
        <section className={cx(cardClass, 'flex flex-col items-center gap-4 p-6 text-center sm:p-8 print:hidden')}>
          <p className="font-display text-xl font-semibold text-ink-900 dark:text-white">Ready to start? It’s free.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => openAuth('signup')} className={cx(primaryButtonClass, 'rounded-xl px-5 py-3 text-sm')}>
              <UserPlus className="h-4 w-4" aria-hidden="true" /> Join free
            </button>
            <button type="button" onClick={() => openAuth('login')} className={cx(secondaryButtonClass, 'rounded-xl px-5 py-3 text-sm')}>
              <LogIn className="h-4 w-4" aria-hidden="true" /> Log in
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * Dark colours print badly (most browsers leave out backgrounds, so light text lands on white paper),
 * so while this page is open a printout always uses the light colours, then the chosen ones come back.
 */
function usePrintInLightColours() {
  useEffect(() => {
    const root = document.documentElement;
    let wasDark = false;
    let colourScheme = '';
    const beforePrint = () => {
      wasDark = root.classList.contains('dark');
      colourScheme = root.style.colorScheme;
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    };
    const afterPrint = () => {
      if (wasDark) root.classList.add('dark');
      root.style.colorScheme = colourScheme;
    };
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    return () => {
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
    };
  }, []);
}

const textClass = 'text-sm leading-relaxed text-ink-700 dark:text-ink-200';

function Section({ id, number, intro, children }: { id: SectionId; number?: number; intro?: string; children: ReactNode }) {
  const title = SECTIONS.find((section) => section.id === id)?.title ?? '';
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cx(cardClass, 'scroll-mt-20 p-5 sm:p-8 lg:scroll-mt-6 print:border-0 print:shadow-none')}>
      <h2 id={`${id}-title`} className="font-display text-2xl font-semibold tracking-tight text-ink-900 dark:text-white">
        {number !== undefined && <span className="text-accent-700 dark:text-accent-400">{number}. </span>}
        {title}
      </h2>
      {intro && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-600 dark:text-ink-300">{intro}</p>}
      <div className="mt-6 space-y-6">{children}</div>
    </section>
  );
}

function SubHeading({ children, first = false }: { children: ReactNode; first?: boolean }) {
  return <h3 className={cx('text-lg font-bold text-ink-900 dark:text-white', !first && 'border-t border-ink-200 pt-6 dark:border-ink-800')}>{children}</h3>;
}

/** The name of a button, box or page, as it appears on the website. */
function Name({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-ink-900 dark:text-white">{children}</strong>;
}

function Picture({ image, narrow = false }: { image: GuideImage; narrow?: boolean }) {
  return (
    <figure
      className={cx(
        'overflow-hidden rounded-xl border border-ink-200 bg-ink-100 dark:border-ink-700 dark:bg-ink-950 print:break-inside-avoid',
        narrow && 'mx-auto w-full max-w-sm',
      )}
    >
      <img
        data-guide-picture
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        loading="lazy"
        decoding="async"
        className="block h-auto w-full"
      />
    </figure>
  );
}

/** A tall picture (a form, a phone) with its steps beside it on wider screens. */
function PictureBeside({ image, children }: { image: GuideImage; children: ReactNode }) {
  return (
    <div className="grid items-start gap-6 md:grid-cols-2">
      <Picture image={image} narrow />
      <div className="space-y-5">{children}</div>
    </div>
  );
}

/** A red number, like the ones in the pictures. */
function NumberBadge({ n }: { n: number }) {
  return (
    <span
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white ring-2 ring-white dark:ring-ink-900 print:ring-0"
      aria-hidden="true"
    >
      {n}
    </span>
  );
}

function Steps({ items, columns = false }: { items: ReactNode[]; columns?: boolean }) {
  return (
    <ol className={cx('grid gap-2.5', columns && 'sm:grid-cols-2')}>
      {items.map((item, index) => (
        <li key={index} className={cx('flex items-start gap-3', textClass)}>
          <NumberBadge n={index + 1} />
          <span className="pt-0.5">{item}</span>
        </li>
      ))}
    </ol>
  );
}

function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item, index) => (
        <li key={index} className={cx('flex items-start gap-2.5', textClass)}>
          <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-600 dark:bg-accent-400" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Note({ children, tone = 'info', icon = false }: { children: ReactNode; tone?: 'info' | 'warning'; icon?: boolean }) {
  return (
    <p
      className={cx(
        'flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-relaxed print:break-inside-avoid',
        tone === 'warning'
          ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100'
          : 'border-accent-500/30 bg-accent-500/10 text-ink-800 dark:text-ink-100',
      )}
    >
      {icon && <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
      <span>{children}</span>
    </p>
  );
}

function RoleColumn({ role, children }: { role: MemberRole; children: ReactNode }) {
  return (
    <div className="space-y-4 print:break-inside-avoid">
      <h3 className="text-lg font-bold text-ink-900 dark:text-white">{ROLE_LABELS[role]}</h3>
      <RoleMenu role={role} />
      {children}
    </div>
  );
}

function YesNo({ yes }: { yes: boolean }) {
  return yes ? (
    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
      <Check className="h-4 w-4" aria-hidden="true" /> Yes
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-ink-500 dark:text-ink-400">
      <X className="h-4 w-4" aria-hidden="true" /> No
    </span>
  );
}

function MustFill({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="font-semibold text-red-700 dark:text-red-400">Must fill in.</span> {children}
    </>
  );
}

function GuideTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: { key: string; cells: ReactNode[] }[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-ink-200 dark:border-ink-700">
      <table className="w-full border-collapse text-left text-[13px] sm:text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-ink-50 dark:bg-ink-800/60">
          <tr>
            {headers.map((header, index) => (
              <th key={header} scope="col" className={cx('px-3 py-3 font-semibold sm:px-4 text-ink-900 dark:text-white', index === 0 && headers.length === 2 && 'w-2/5')}>
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-t border-ink-200 align-top dark:border-ink-700 print:break-inside-avoid">
              {row.cells.map((cell, index) =>
                index === 0 ? (
                  <th key={index} scope="row" className="px-3 py-3 font-semibold sm:px-4 text-ink-900 dark:text-white">
                    {cell}
                  </th>
                ) : (
                  <td key={index} className="px-3 py-3 leading-relaxed sm:px-4 text-ink-700 dark:text-ink-200">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
