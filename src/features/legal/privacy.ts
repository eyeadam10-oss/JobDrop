// JobDrop's Privacy Policy, shown at /privacy. It must describe what the site really does:
// when a feature changes what is stored, who can see it or how long it is kept, update it here
// and change PRIVACY_LAST_UPDATED.

import { BUSINESS, businessName } from './business';
import { list, p, table, type TermsSection } from './terms';

export const PRIVACY_LAST_UPDATED = '31 December 2026';

const whoWeAre = [businessName(), BUSINESS.address].filter(Boolean).join(', ');

export const PRIVACY_SECTIONS: TermsSection[] = [
  {
    number: '1',
    title: 'Who We Are',
    blocks: [
      p(
        `JobDrop (${BUSINESS.website}) is run by ${whoWeAre}. We are the "controller" of your personal data: we decide how and why it is used, and we are responsible for looking after it under UK data protection law (the UK GDPR and the Data Protection Act 2018).`,
      ),
      ...(BUSINESS.icoNumber ? [p(`We are registered with the Information Commissioner's Office (ICO). Our registration number is ${BUSINESS.icoNumber}.`)] : []),
      p(`If you have a question about your data, email ${BUSINESS.email}.`),
    ],
  },
  {
    number: '2',
    title: 'What We Collect',
    blocks: [p('We only collect what we need to run JobDrop. Most of it is information you give us when you use the site.')],
    parts: [
      {
        number: '2.1',
        title: 'Your Account',
        blocks: [
          list(
            'Your name, email address and phone number.',
            'Your password. It is stored scrambled (hashed) by our login provider, so nobody at JobDrop can see it.',
            'Whether you joined as a Customer / Employer or as a Worker / Job seeker.',
            'Which version of the Terms and Conditions you accepted, and when.',
          ),
        ],
      },
      {
        number: '2.2',
        title: 'What You Post',
        blocks: [
          list(
            'Quick jobs: the trade, your area, what you need and when.',
            'Job adverts: your business name, the role, pay, hours and location.',
            'Marketplace items: the description, price, area and photos, and your phone number if you tick "Show my phone number".',
            'The days you are available, if you are a worker.',
            'Your profile: your area, "about me", a headline and a profile photo or logo. Workers can add their trades, how far they travel, the days they usually work and photos of their work; customers hiring for a business can add the business name and photos.',
            'Community posts, group chat messages, pictures, comments and likes.',
            'Reviews of JobDrop, and reports or complaints you send us.',
          ),
        ],
      },
      {
        number: '2.3',
        title: 'Job Applications',
        blocks: [p('When you apply for a job: your name, contact details, and any CV or cover letter you write or upload.')],
      },
      {
        number: '2.4',
        title: 'Chats and Offers',
        blocks: [p('The messages and price offers you send in Chat about a quick job or a Marketplace item, and the messages you send to someone from their profile.')],
      },
      {
        number: '2.5',
        title: 'Payments',
        blocks: [
          p(
            'Card payments are taken by Stripe on its own secure page. We never see or store your full card number. We keep a record of each payment: what it was for, the amount, the date and Stripe\'s reference for it. If you buy a bundle of posts, we also keep how many posts you have left and which posts you published with them.',
          ),
        ],
      },
      {
        number: '2.6',
        title: 'JobDrop Shop Orders',
        blocks: [p('Your name, email address, phone number, delivery address (for deliveries), what you ordered and where your order is up to.')],
      },
      {
        number: '2.7',
        title: 'JobDrop Build Requests and Orders',
        blocks: [
          p(
            'If you send a message from the JobDrop Build page: your name, business name, email address, phone number, current website, what you would like built and your message. If you are logged in when you send it, we also note your JobDrop account.',
          ),
          p(
            'To stop spam, we also keep a scrambled code made from your IP address, so we can limit how many messages come from one internet connection. The code cannot be turned back into your IP address, and we delete it after 30 days.',
          ),
          p(
            'If you buy a ready-made product or pay a personal price: your JobDrop account, your name, email address and phone number, what you bought, the price, where your order is up to and, for a product with a download, when you agreed that the download could start straight away. If we set a personal price for you, we keep what it is for, the price and the date it ends.',
          ),
        ],
      },
      {
        number: '2.8',
        title: 'Feedback About the Website',
        blocks: [
          p(
            'If you send feedback with the Feedback button: what kind of feedback it is, what you write and which page you were on. If you are logged in when you send it, we also note your JobDrop account. As with JobDrop Build messages, we keep a scrambled code made from your IP address for 30 days, to limit spam.',
          ),
        ],
      },
      {
        number: '2.9',
        title: 'Technical Information',
        blocks: [
          p(
            'Like every website, ours receives your IP address and basic details about your browser when you visit. Our hosting and database providers use these to deliver the site and protect it from attacks.',
          ),
          p(
            'We count visits to show a total on the front page. Each browser session is counted once, as part of a daily total, together with the kind of place the visit came from: a search engine, Facebook, Instagram, TikTok, another website, or none (for example when you type our address). We never keep the address of the page you came from, and no personal data is kept for this. We do not use analytics tools, advertising or tracking.',
          ),
        ],
      },
    ],
  },
  {
    number: '3',
    title: 'Cookies and Storage on Your Device',
    blocks: [
      p('JobDrop does not use advertising or tracking cookies. It only stores what the site needs on your device:'),
      list(
        { label: 'Login', text: 'keeps you logged in until you log out.' },
        { label: 'Preferences', text: 'your theme, colours and settings.' },
        { label: 'Basket', text: 'what is in your JobDrop Shop basket.' },
        { label: 'Visit counter', text: 'a note that this visit has been counted, removed when you close the browser.' },
      ),
      p('Because these are needed for the site to work or remember choices you made, we do not need to ask for your consent to them.'),
      p("When you pay, Stripe's payment page uses its own cookies to take the payment and prevent fraud. Stripe's privacy policy explains these."),
    ],
  },
  {
    number: '4',
    title: 'How We Use It, and Why We Are Allowed To',
    blocks: [
      p('The law only lets us use personal data when we have a lawful reason. Ours are:'),
      table(
        ['What we do', 'Our lawful reason'],
        ['Run your account and show your posts, applications, chats and orders', 'Contract: we need it to provide the service you signed up for'],
        ['Take payments for posting fees, Shop orders and JobDrop Build orders, and deliver or set up what you bought', 'Contract'],
        ['Send emails your account needs, such as verification codes and password resets', 'Contract'],
        [
          'Email you about new chat messages and offers, applications to your job adverts, and posts that are about to end',
          'Legitimate interests: letting you know when something on JobDrop needs you. You can switch each kind off in Settings → Email notifications',
        ],
        ['Keep payment and order records', 'Legal obligation: tax and accounting law'],
        [
          'Reply to a JobDrop Build request, ask you about what you need and send you a quote',
          'Steps you asked us to take before a contract and, if you go ahead, the contract itself. If you write for a business: legitimate interests, answering an enquiry',
        ],
        ['Read feedback about the website and use it to fix problems and improve JobDrop', 'Legitimate interests: making JobDrop work better for the people who use it'],
        ['Limit how many JobDrop Build messages and pieces of feedback come from one internet connection', 'Legitimate interests: preventing spam and misuse'],
        ['Check reports, remove posts that break our rules, and prevent fraud and misuse', 'Legitimate interests: keeping JobDrop safe and working'],
        ['Show your phone number on a Marketplace item', 'Consent: only if you tick the box, and you can untick it at any time'],
        ['Show your profile to logged-in members', 'Legitimate interests: letting the people you deal with on JobDrop see who you are'],
        ['Show your profile to everyone (workers and businesses only)', 'Consent: only if you tick "Show my profile to everyone", and you can untick it at any time'],
      ),
      p('We do not sell your data, use it for advertising, or make decisions about you by computer alone that have legal or similarly important effects.'),
    ],
  },
  {
    number: '5',
    title: 'Who Can See Your Information',
    blocks: [
      list(
        {
          label: 'Everyone visiting JobDrop',
          text: 'quick jobs, job adverts and Marketplace items, and the details shown on them, such as the area and a business name; and the profiles of workers and businesses who have chosen to show them to everyone (never their phone number or email address).',
        },
        { label: 'Logged-in members', text: 'your profile, Community posts and group chats, workers\' availability, and your phone number on a Marketplace item if you chose to show it.' },
        {
          label: 'The other person in a chat',
          text: 'your messages and offers. Only the two people in a chat can read it; JobDrop staff cannot. If you delete a chat, it goes from your own list only: the other person keeps their copy.',
        },
        { label: 'Employers you apply to', text: 'your application, CV and cover letter.' },
        {
          label: 'JobDrop staff',
          text: 'accounts, posts, applications, reports, feedback about the website, payments, Shop orders, and JobDrop Build requests, orders and personal prices, when needed to run and moderate the site, to answer requests and to set up what you bought.',
        },
        { label: 'The police, HMRC or a court', text: 'only when the law requires us to share information.' },
      ),
    ],
    parts: [
      {
        number: '5.1',
        title: 'Our Service Providers',
        blocks: [
          p('These companies process data for us, only on our instructions and under contracts that protect it:'),
          table(
            ['Provider', 'What they do for JobDrop'],
            ['Supabase', 'Stores our database, files (photos, CVs) and logins'],
            ['Cloudflare', 'Hosts the website and protects it from attacks'],
            ['Stripe', 'Takes card payments. Stripe also uses some payment data for its own fraud prevention and legal duties'],
            [
              'Resend',
              'Sends our emails: account emails, such as verification codes and password resets, the notification emails you can switch off in Settings, and JobDrop Build requests and orders, and website feedback, to our team',
            ],
            ['Google (Gmail)', 'Our support inbox, when you email us, and where JobDrop Build requests and orders, and website feedback, are sent'],
          ),
        ],
      },
      {
        number: '5.2',
        title: 'Data Stored Outside the UK',
        blocks: [
          p(
            'Some of these providers store or process data outside the UK, including in the European Economic Area and the United States. When they do, your data is protected by safeguards recognised under UK law, such as UK adequacy regulations, the UK International Data Transfer Addendum or the UK Extension to the EU-US Data Privacy Framework.',
          ),
        ],
      },
    ],
  },
  {
    number: '6',
    title: 'How Long We Keep It',
    blocks: [
      table(
        ['Information', 'How long we keep it'],
        ['Your account', 'Until you delete your account'],
        ['Posts, profiles, applications, Community posts, group chat messages, reviews and reports', 'Until you remove them or delete your account. Deleting your account removes them straight away'],
        ['Chats', 'Until either person in the chat deletes their account. Deleting a chat hides it from your own list; the other person keeps their copy'],
        ['CV and cover letter files', 'Until you delete your account. Once an advert or application is removed, the employer can no longer open them'],
        ['Payment records for posting fees and bundles', '6 years, for tax and accounting, even if you delete your account'],
        ['Bundle posts you have left, and which posts you published with them', 'Until you delete your account'],
        ['JobDrop Shop orders', '6 years, for tax and accounting. If you delete your account, the order is kept without the link to it'],
        ['Emails you send us', 'Up to 2 years after we have dealt with them'],
        [
          'JobDrop Build requests',
          'Up to 2 years after we last deal with the request. If it becomes a project, its records are kept for 6 years, for tax and accounting',
        ],
        ['Feedback about the website', '2 years, then it is deleted automatically. If you delete your account, it is kept without the link to it'],
        ['The scrambled connection code on a JobDrop Build request or on feedback', '30 days'],
        ['JobDrop Build orders and personal prices', '6 years, for tax and accounting. If you delete your account, the order is kept without the link to it'],
        ['Records of which notification emails we sent you', '90 days'],
        ['Technical logs kept by our providers', 'For short periods, as set by each provider'],
      ),
    ],
  },
  {
    number: '7',
    title: 'Your Rights',
    blocks: [
      p('You have the right to:'),
      list(
        'Get a copy of the personal data we hold about you.',
        'Have wrong or incomplete data corrected.',
        'Have your data deleted.',
        'Ask us to limit how we use your data, or object to how we use it.',
        'Get the data you gave us in a format you can take elsewhere.',
        'Withdraw your consent at any time, where we rely on it.',
      ),
      p(
        `You can change your name and phone number, and choose which notification emails you get, in Settings. You can delete your account (and everything in it) in Settings → Delete Account. For anything else, email ${BUSINESS.email}. It is free, and we reply within one month.`,
      ),
      p(
        "If you are unhappy with how we have used your data, please tell us first so we can put it right. You can also complain to the Information Commissioner's Office (ICO) at ico.org.uk/make-a-complaint or on 0303 123 1113.",
      ),
    ],
  },
  {
    number: '8',
    title: 'Keeping Your Data Safe',
    blocks: [
      p(
        'Everything you send to JobDrop is encrypted on its way (HTTPS). Our database only lets each person see what they are allowed to, CV files are stored privately, and passwords are stored scrambled.',
      ),
      p(
        `No system is perfectly secure. If you spot a problem, email ${BUSINESS.email}. If a data breach is likely to put your rights at risk, we will tell you and the ICO as the law requires.`,
      ),
    ],
  },
  {
    number: '9',
    title: 'Children',
    blocks: [p('JobDrop is only for people aged 18 or over. If we learn that someone under 18 has an account, we will delete it.')],
  },
  {
    number: '10',
    title: 'Changes to This Policy',
    blocks: [
      p('When we change this policy, we update the date at the top. If a change is significant, we will also tell you on the website or by email.'),
    ],
  },
  {
    number: '11',
    title: 'Contact Us',
    blocks: [
      list(
        { label: 'Business name', text: businessName() },
        ...(BUSINESS.address ? [{ label: 'Postal address', text: BUSINESS.address }] : []),
        { label: 'Email', text: BUSINESS.email, href: `mailto:${BUSINESS.email}` },
        { label: 'Website', text: BUSINESS.website, href: `https://${BUSINESS.website}` },
      ),
    ],
  },
];
