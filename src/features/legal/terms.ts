// JobDrop's Terms and Conditions, shown at /terms and from the sign-up form.
// When the wording changes, update TERMS_VERSION and TERMS_LAST_UPDATED: every new account
// {advert} and {listing} show the normal posting fees the team set in Admin Control (TermsDocument fills them in).
// records the version it accepted (see SignUpInput.termsVersion).

import { BUSINESS, businessName, VAT_SENTENCE } from './business';

export const TERMS_VERSION = '1.13';
export const TERMS_LAST_UPDATED = '31 December 2026';
export const TERMS_APPLIES_TO = 'United Kingdom';

/** A list item: plain text, or a bold label followed by its text (with an optional link). */
export type TermsItem = string | { label: string; text: string; href?: string };
export type TermsBlock =
  | { kind: 'p'; text: string }
  | { kind: 'list'; items: TermsItem[] }
  | { kind: 'table'; headers: string[]; rows: string[][] };

export interface TermsPart {
  number: string;
  title: string;
  blocks: TermsBlock[];
}

export interface TermsSection extends TermsPart {
  parts?: TermsPart[];
}

export const p = (text: string): TermsBlock => ({ kind: 'p', text });
export const list = (...items: TermsItem[]): TermsBlock => ({ kind: 'list', items });
export const table = (headers: string[], ...rows: string[][]): TermsBlock => ({ kind: 'table', headers, rows });

export const TERMS_SECTIONS: TermsSection[] = [
  {
    number: '1',
    title: 'General Terms',
    blocks: [],
    parts: [
      {
        number: '1.1',
        title: 'About JobDrop',
        blocks: [
          p('JobDrop is an online marketplace that connects people and businesses who need work done with people looking for work.'),
          p('JobDrop has five services:'),
          list(
            {
              label: 'Quick Jobs',
              text: 'short, one-off tasks that someone posts and another user picks up, such as cleaning, gardening, car washing, removals, deliveries, assembly, small repairs and many other tasks.',
            },
            {
              label: 'Job Adverts',
              text: 'vacancies posted by businesses for full-time, part-time, temporary or permanent roles, which jobseekers apply for with their CV.',
            },
            {
              label: 'Marketplace',
              text: 'a place where users buy and sell work vehicles, tools, workwear, equipment and other things used for work (see section 7).',
            },
            {
              label: 'JobDrop Shop',
              text: 'new and used work items sold by JobDrop itself (see section 8).',
            },
            {
              label: 'JobDrop Build',
              text: 'websites, business tools and spreadsheets that JobDrop builds for businesses, such as HR, rota, stock and booking systems: made on request, or ready-made to buy (see section 17).',
            },
          ),
          p(
            'By creating an account or using JobDrop, you agree to these Terms and Conditions and to our Privacy Policy. If you do not agree, you must not use JobDrop.',
          ),
        ],
      },
      {
        number: '1.2',
        title: 'Eligibility',
        blocks: [
          p('To use JobDrop, you must:'),
          list(
            'Be at least 18 years old.',
            'Provide accurate registration information.',
            'Use only your own account.',
            'Keep your login details secure.',
            'Comply with UK law.',
            'Not use JobDrop for illegal activities.',
          ),
          p('JobDrop may ask for more information to verify an account.'),
        ],
      },
      {
        number: '1.3',
        title: 'User Accounts',
        blocks: [
          p('You are responsible for your account and everything done through it.'),
          p('You must not:'),
          list(
            'Create fake accounts.',
            'Pretend to be another person or business.',
            'Give false identity information.',
            'Use another person’s account without permission.',
            'Try to access another user’s account.',
            'Use JobDrop to harass, threaten or deceive others.',
          ),
          p('JobDrop may restrict or suspend accounts that break these rules.'),
        ],
      },
      {
        number: '1.4',
        title: 'JobDrop’s Role',
        blocks: [
          p('JobDrop provides a platform where people can advertise work, find work and contact each other.'),
          p(
            'Unless a separate written agreement says otherwise, JobDrop is not the employer, employment agency, recruitment agency, contractor or customer for any job arranged through the platform. For Job Adverts, the business that posts the advert is the employer.',
          ),
          p('The person posting a job and the person taking it are responsible for agreeing the details of the work.'),
          p('JobDrop is not the buyer or seller of anything listed on the Marketplace. In the JobDrop Shop, JobDrop itself is the seller (see section 8).'),
          p('JobDrop never charges jobseekers or workers a fee to apply for a job, be considered for a job or be hired.'),
          p('JobDrop does not guarantee that:'),
          list(
            'A job will be completed or filled.',
            'A worker or applicant will be suitable for a job.',
            'A customer or employer will pay.',
            'A job listing is completely accurate.',
            'A user has particular qualifications or experience, unless JobDrop has specifically verified them.',
          ),
          p('Users should make sensible checks before agreeing to work.'),
        ],
      },
      {
        number: '1.5',
        title: 'Payments and Fees',
        blocks: [
          p(
            'Payments for Quick Jobs are arranged directly between the customer and the worker, pay for Job Adverts is agreed between the employer and the person hired, and payment for Marketplace items is agreed between the buyer and seller. JobDrop does not collect, hold or transfer these payments.',
          ),
          p('Browsing, posting and picking up Quick Jobs, applying for Job Adverts and contacting Marketplace sellers are free. What it costs to post when posting fees apply:'),
          table(
            ['What you post', 'Price', 'How long it stays live'],
            ['Quick Job', 'Free', 'Until someone picks it up, or 14 days'],
            ['Job Advert', '{advert} per advert', '30 days'],
            ['Marketplace item', '{listing} per item', 'Until it sells or you remove it'],
          ),
          p(
            'These are our normal prices. Sometimes we run a sale with a lower price for a limited time. The price you pay is the one shown before you pay, including any sale price and the day the sale ends.',
          ),
          p(
            "You can also buy a bundle: a set number of Job Adverts or Marketplace items paid for together, at the price shown when you buy it. Each time you publish a post with your bundle, or use it to keep a Job Advert up for longer, one post is taken from it. Bundle posts never run out. They belong to your account: they can't be passed to anyone else or exchanged for money, apart from the refunds in section 9.4.",
          ),
          p(
            'Free posting. From time to time we may switch off the fee for Job Adverts, Marketplace items or both. While a fee is switched off, the posting page says so, your post goes live as soon as you post it, and there is nothing to pay. To keep JobDrop free of spam, each account can then post up to 10 Job Adverts and 10 Marketplace items a day. The posting page always shows the current price before you post, and you will never be charged for a post you made while its fee was switched off. While a fee is switched off, bundles for it are not on sale and no posts are taken from a bundle you already have: they stay on your account for when the fee comes back on.',
          ),
          p(
            'We will announce on JobDrop at least 7 days before a switched-off fee comes back on. When it does, it applies only to new posts, and to keeping a post up for longer after that time. A post you made for free stays live for its full time (30 days for a Job Advert, or until it sells for a Marketplace item) at no charge.',
          ),
          p(
            `${VAT_SENTENCE} You pay by card when you post, through our payment provider, Stripe. JobDrop never sees or stores your full card details.`,
          ),
          p(
            'JobDrop takes no commission on Marketplace sales or on the price agreed for a Quick Job. For a Marketplace item, the listing fee (when one applies, or one post from a bundle) is the only charge, and the seller keeps the full price.',
          ),
          p('A Quick Job goes live as soon as you post it. To keep JobDrop free of spam, each account can post up to 10 Quick Jobs a day.'),
          p('A paid post goes live once payment is confirmed. You can edit a live post for free, but a new job or item needs a new post.'),
          p(
            'A Marketplace item has no end date: it stays on the Marketplace until you mark it as sold or remove it, with nothing more to pay. In the last 3 days before a Quick Job or Job Advert ends, you can keep it up for longer: for free for a Quick Job, or by paying the fee again (or using a post from a bundle) for a Job Advert, which is free while the Job Advert fee is switched off. The new time is added after its current end date. We may email you a reminder before a post ends; you can switch these reminders off in Settings.',
          ),
          p(
            "We will give at least 14 days' notice on JobDrop before we raise a normal price (and at least 7 days' notice before a switched-off fee comes back on, as above). Lower prices and sales can start at any time. A price change never affects a post or bundle you have already paid for.",
          ),
          p('Refunds of posting fees are covered in section 9.4.'),
          p('Things you buy in the JobDrop Shop are paid for by card when you order. Section 8 covers delivery, collection, cancelling and returns.'),
        ],
      },
      {
        number: '1.6',
        title: 'Content You Post',
        blocks: [
          p('You own the content you post on JobDrop, such as adverts, profile details, CVs, messages and reviews.'),
          p(
            'By posting it, you give JobDrop permission to store, display and share it on the platform as needed to run JobDrop. For example, we show your advert to other users and send your CV to the employers you apply to. This permission ends when you delete the content or close your account, except where we must keep it for the reasons in our Privacy Policy.',
          ),
          p('You must only post content you have the right to share. JobDrop may remove content that breaks these terms.'),
        ],
      },
      {
        number: '1.7',
        title: 'Our Liability',
        blocks: [
          p(
            'Nothing in these terms limits JobDrop’s liability for death or personal injury caused by our negligence, for fraud, or for anything else that cannot be limited by law. Nothing affects your statutory rights.',
          ),
          p('JobDrop is not responsible for the actions of users, for the quality or safety of work arranged between users, or for payments between users.'),
          p(
            'As far as the law allows, JobDrop is not liable for indirect losses or for loss of profit, income or business. Our total liability to you for any claim is limited to the fees you have paid JobDrop in the 12 months before the claim, or £100 if you have paid no fees.',
          ),
        ],
      },
      {
        number: '1.8',
        title: 'Account Closure',
        blocks: [
          p('You can close your account at any time from your account settings or by contacting us.'),
          p('JobDrop may suspend or close accounts where users:'),
          list(
            'Break these Terms and Conditions.',
            'Post fraudulent or misleading jobs.',
            'Behave abusively.',
            'Repeatedly receive credible complaints.',
            'Use JobDrop for illegal activities.',
            'Put other users at risk.',
          ),
          p('Where appropriate, JobDrop will give users the chance to explain or appeal a decision.'),
        ],
      },
      {
        number: '1.9',
        title: 'Governing Law',
        blocks: [
          p(
            'These terms are governed by the laws of England and Wales. If you live in Scotland or Northern Ireland, you can also bring a claim in your local courts.',
          ),
        ],
      },
    ],
  },
  {
    number: '2',
    title: 'Acceptable Use',
    blocks: [
      p('All users must use JobDrop responsibly. The following are not allowed:'),
      list(
        'Fraud or scams.',
        'Fake job adverts.',
        'Misleading pay offers.',
        'Harassment, bullying or threats.',
        'Discriminatory content.',
        'Illegal services.',
        'Spam and unwanted advertising.',
        'Publishing another person’s private information without permission.',
        'Uploading viruses or harmful software.',
        'Trying to damage, overload or disrupt the website.',
        'Creating fake reviews or ratings.',
        'Copying or collecting other users’ information, including CVs, for use outside JobDrop.',
      ),
      p('JobDrop may remove content, restrict accounts or report suspected illegal activity to the relevant authorities.'),
      p(
        'Community posts and group chats can be read by any logged-in member, so keep them friendly and about work. Members can start up to 3 group chats. The person who starts a group can remove messages and people from it; the JobDrop team can do so in any group.',
      ),
      p(
        'Every account has a profile, with your name, your area, a short "about me" and, if you choose, a photo. Workers can add their trades and photos of their work; customers who hire for a business can add the business name, a logo and photos. Logged-in members can see your profile, for example from a chat, a Community post or a job advert. Workers and businesses can also choose to show their profile to everyone, even people without an account; a private customer\'s profile is never shown to people who are not logged in. Only include information and photos you are happy for others to see and have the right to share. Your phone number and email address are never shown on your profile. JobDrop does not check anyone\'s identity, qualifications or insurance: ask about them before work starts. The JobDrop team can hide profiles that break these Terms.',
      ),
    ],
  },
  {
    number: '3',
    title: 'Job Posting Rules',
    blocks: [],
    parts: [
      {
        number: '3.1',
        title: 'Rules for All Adverts',
        blocks: [
          p('Anyone posting a Quick Job or a Job Advert must make sure it is genuine, accurate and lawful.'),
          p('Every advert must include:'),
          list(
            'A clear title.',
            'A description of the work.',
            'The location.',
            'The pay, stated clearly.',
            'Any qualifications, experience or licences needed.',
            'Any relevant safety requirements.',
          ),
        ],
      },
      {
        number: '3.2',
        title: 'Extra Rules for Quick Jobs',
        blocks: [
          p('Quick Jobs must also include:'),
          list('When the job needs doing.', 'Roughly how long it will take.', 'Whether tools or equipment will be provided.'),
        ],
      },
      {
        number: '3.3',
        title: 'Extra Rules for Job Adverts',
        blocks: [
          p('Job Adverts are for real employment, so UK employment law applies. Businesses posting Job Adverts must:'),
          list(
            'Only advertise real vacancies that currently exist.',
            'State the job title, location, hours, contract type (full-time, part-time, temporary or permanent) and pay.',
            'Pay at least the National Minimum Wage or National Living Wage.',
            'Not discriminate because of age, disability, gender reassignment, marriage or civil partnership, pregnancy or maternity, race, religion or belief, sex or sexual orientation, as required by the Equality Act 2010. For example, adverts must not ask for “young” or “male only” candidates.',
            'Never charge applicants any fee to apply, interview or be hired.',
            'Check that anyone they hire has the right to work in the UK.',
            'Use applicants’ CVs and details only for the vacancy they applied for, and not share them, sell them or keep them longer than needed.',
            'Close or remove the advert once the job is filled.',
          ),
        ],
      },
      {
        number: '3.4',
        title: 'Adverts That Are Not Allowed',
        blocks: [
          p('Users must not advertise:'),
          list(
            'Illegal activities.',
            'Fraudulent opportunities.',
            'Pyramid schemes or multi-level marketing.',
            'Jobs that require workers to pay any upfront fee.',
            'Commission-only roles presented as paid work.',
            'Misleading income claims.',
            'Discriminatory jobs.',
            'Dangerous work that breaks safety rules.',
            'Work that needs a qualification or licence the worker cannot lawfully provide.',
          ),
        ],
      },
      {
        number: '3.5',
        title: 'Qualifications and Licences',
        blocks: [
          p(
            'Some jobs need specific qualifications, licences, training or insurance, such as electrical work, gas work, some construction work and childcare.',
          ),
          p('The person arranging the work must make sure all legal requirements are met.'),
          p('JobDrop may remove adverts where the required qualifications or safety arrangements are not clear.'),
        ],
      },
      {
        number: '3.6',
        title: 'Advert Removal',
        blocks: [
          p('JobDrop may remove or restrict an advert if:'),
          list(
            'It contains misleading information.',
            'It appears fraudulent.',
            'It breaks these rules.',
            'It raises a safety concern.',
            'It breaks the law.',
          ),
        ],
      },
    ],
  },
  {
    number: '4',
    title: 'Worker Guidelines (Quick Jobs)',
    blocks: [
      p('Workers who pick up Quick Jobs must:'),
      list(
        'Give accurate profile information.',
        'Only accept work they are able to do.',
        'Agree the job details before starting.',
        'Arrive at the agreed time.',
        'Tell the customer about delays or cancellations as early as possible.',
        'Follow health and safety requirements.',
        'Respect customers and their property.',
        'Complete the agreed work to a reasonable standard.',
        'Report unsafe or suspicious situations.',
        'Keep other people’s personal information private.',
      ),
      p('Workers must not accept illegal work or work they are not qualified to do.'),
      p('Workers are responsible for their own tax, National Insurance, insurance and other legal obligations.'),
      p('These guidelines do not decide anyone’s legal employment status.'),
    ],
  },
  {
    number: '5',
    title: 'Applicant Guidelines (Job Adverts)',
    blocks: [
      p('People applying for Job Adverts must:'),
      list(
        'Only apply for jobs they are genuinely interested in and able to do.',
        'Make sure their CV and details are true and up to date.',
        'Read the full advert before applying.',
        'Be respectful in all messages with employers.',
        'Tell the employer as soon as possible if they cannot attend an interview.',
      ),
      p('For your safety:'),
      list(
        'Never pay anyone to apply for a job, get an interview or be hired. Report any request for money to JobDrop.',
        'Do not share bank details, passwords or ID documents until you have a formal job offer and are sure the employer is genuine.',
      ),
    ],
  },
  {
    number: '6',
    title: 'Customer and Business Rules',
    blocks: [
      p('Customers posting Quick Jobs and businesses posting Job Adverts must treat workers and applicants fairly and respectfully.'),
      p('They must:'),
      list(
        'Give accurate job descriptions.',
        'Explain the work before it is agreed.',
        'Agree the pay before work starts.',
        'Provide a safe place to work where they are legally responsible for it.',
        'Not ask for extra unpaid work.',
        'Respect the agreed working arrangements.',
        'Pay as agreed and on time.',
        'Tell workers as soon as possible if a job is cancelled.',
        'Not discriminate against anyone.',
        'Report concerns to JobDrop.',
      ),
      p('Customers and businesses must not ask for illegal work or work that creates unreasonable risks.'),
    ],
  },
  {
    number: '7',
    title: 'Marketplace',
    blocks: [],
    parts: [
      {
        number: '7.1',
        title: 'What You Can Sell',
        blocks: [
          p('The Marketplace is for buying and selling things used for work. You can list:'),
          list(
            {
              label: 'Work vehicles',
              text: 'vans, pickups, tippers, lorries, tractors, plant machinery, trailers and other vehicles used for work. Ordinary cars are not allowed.',
            },
            { label: 'Tools', text: 'hand tools, power tools and tool storage.' },
            { label: 'Workwear', text: 'work clothing, boots and safety gear (PPE).' },
            { label: 'Equipment', text: 'machinery, ladders, scaffolding, site equipment and similar items.' },
            { label: 'Other', text: 'anything else used for work, such as materials and supplies.' },
          ),
          p('Items can be new or second-hand.'),
        ],
      },
      {
        number: '7.2',
        title: 'Items That Are Not Allowed',
        blocks: [
          p('You must not list:'),
          list(
            'Ordinary cars, or anything not related to work.',
            'Stolen goods, or items you do not have the right to sell.',
            'Weapons, drugs, medicines, alcohol or tobacco.',
            'Fake, counterfeit or copied branded goods.',
            'Recalled or dangerous items, or safety equipment (PPE) that is damaged, out of date or fails UK safety standards.',
            'Gas or electrical items that are unsafe to use.',
            'Vehicles with outstanding finance that you are not allowed to sell.',
            'Anything else that is illegal to sell in the UK.',
          ),
        ],
      },
      {
        number: '7.3',
        title: 'Seller Responsibilities',
        blocks: [
          p('If you sell on the Marketplace, you must:'),
          list(
            'Own the item, or have the owner’s permission to sell it.',
            'Describe it honestly, including its condition and any faults or damage you know about.',
            'Use your own photos of the actual item.',
            'Give an honest price and not change it unfairly once a price is agreed.',
            'For vehicles: give the correct year and mileage or hours, say if it has outstanding finance or has ever been written off, and hand over the V5C logbook and keys when it is sold.',
            'Mark the item as sold, or remove it, once it is no longer for sale.',
            'Follow UK consumer law if you sell as a business.',
          ),
        ],
      },
      {
        number: '7.4',
        title: 'Buying Safely',
        blocks: [
          p('Buyers should:'),
          list(
            'See the item, and check it works, before paying.',
            'For vehicles, check the V5C logbook, MOT history and finance status, and make sure the seller’s details match the logbook.',
            'Meet in a safe public place where possible, or bring someone with you.',
            'Never pay by bank transfer before seeing the item, and never pay a deposit to someone you have not met.',
            'Never share passwords, bank login details or verification codes.',
          ),
          p('If something feels wrong, do not go ahead, and report the listing to JobDrop.'),
        ],
      },
      {
        number: '7.5',
        title: 'JobDrop’s Role in Sales',
        blocks: [
          p(
            'JobDrop is not the buyer or seller of Marketplace items and is not a party to any sale. The price, payment, collection or delivery and any returns are agreed directly between the buyer and seller.',
          ),
          p(
            'JobDrop does not inspect items, guarantee that they are as described, or hold or transfer payment for them. Any problem with an item must be resolved between the buyer and seller, or through the courts.',
          ),
          p('JobDrop may remove listings, and suspend or close accounts, that break these rules.'),
        ],
      },
    ],
  },
  {
    number: '8',
    title: 'JobDrop Shop',
    blocks: [],
    parts: [
      {
        number: '8.1',
        title: 'About the Shop',
        blocks: [
          p(
            'In the JobDrop Shop, JobDrop itself sells new and used work items, such as tools, workwear, equipment and work vehicles. Only JobDrop can list products in the Shop.',
          ),
          p(
            'We describe every product honestly, with photos of the actual item or, for new items, of the product. Used items may show signs of wear; we describe any marks, faults or wear we know about.',
          ),
          p(`Prices are in pounds sterling. ${VAT_SENTENCE}`),
        ],
      },
      {
        number: '8.2',
        title: 'Ordering and Payment',
        blocks: [
          p('You need a JobDrop account to buy from the Shop. You pay by card through our payment provider, Stripe, when you place your order. JobDrop never sees or stores your full card details.'),
          p('Your order is accepted once your payment is confirmed, and you can see it in My Orders.'),
          p(
            'If we cannot supply something you ordered (for example because of a stock error or an obvious pricing mistake), we will tell you and refund you in full for that item.',
          ),
        ],
      },
      {
        number: '8.3',
        title: 'Delivery and Collection',
        blocks: [
          p('We deliver to addresses in the United Kingdom only. The delivery price is shown on each product and in your basket before you pay.'),
          p('You pay one delivery charge per order: the highest delivery price of the items in your basket.'),
          p(
            'Unless we agree otherwise, we will deliver your order without undue delay and within 30 days of accepting it. If we cannot, we will tell you, and you can cancel for a full refund.',
          ),
          p(
            'Some products can be collected for free instead. If you choose collection, we will contact you to arrange a time and place. Some large items, such as vehicles and machinery, may be available for collection only.',
          ),
          p('The goods are your responsibility once they are delivered to you, or once you collect them.'),
        ],
      },
      {
        number: '8.4',
        title: 'Your Right to Cancel',
        blocks: [
          p(
            'If you buy as a consumer (for personal use, not for a business), you can cancel your order for any reason within 14 days of the day you receive it. This is your right under the Consumer Contracts Regulations 2013.',
          ),
          p('To cancel:'),
          list(
            'Email jobdrop.work@gmail.com with your order number, saying that you want to cancel.',
            'Send or bring the items back within 14 days of telling us. Unless the item is faulty or not as described, you pay the cost of returning it.',
            'Return the items in the condition you received them. You may handle an item as you would in a shop, but we may reduce your refund if it has been used more than that.',
          ),
          p(
            'We will refund the price you paid, including the standard delivery charge, within 14 days of receiving the items back or of receiving proof that you have sent them, whichever is sooner. Refunds go back to the card you paid with.',
          ),
          p(
            'You cannot cancel for items made or changed to your own specification, or for sealed items that are not suitable for return for health or hygiene reasons once you have unsealed them.',
          ),
        ],
      },
      {
        number: '8.5',
        title: 'Faulty or Wrong Items',
        blocks: [
          p(
            'Under the Consumer Rights Act 2015, goods must be as described, fit for purpose and of satisfactory quality, taking into account whether they are new or used.',
          ),
          list(
            'If an item is faulty, damaged or not as described, tell us within 30 days of receiving it for a full refund.',
            'After 30 days, and within 6 months, we will repair or replace it, or refund you if a repair or replacement is not possible.',
            'We pay the cost of returning faulty or wrong items.',
          ),
          p('Normal wear on a used item that we showed or described before you bought it is not a fault.'),
          p('This does not affect your statutory rights.'),
        ],
      },
      {
        number: '8.6',
        title: 'Business Buyers',
        blocks: [
          p(
            'If you buy for a business, the right to cancel in section 8.4 does not apply. We will still put right any item that is faulty or not as described.',
          ),
        ],
      },
    ],
  },
  {
    number: '9',
    title: 'Payments and Refunds',
    blocks: [],
    parts: [
      {
        number: '9.1',
        title: 'Direct Payments',
        blocks: [
          p(
            'Apart from posting fees, JobDrop does not process payments for work. Payments are arranged directly between users, who must agree the amount and method before work begins.',
          ),
        ],
      },
      {
        number: '9.2',
        title: 'Unpaid Work',
        blocks: [
          p('If a customer does not pay for completed work, the worker should first contact the customer to sort it out. The worker can also report it to JobDrop.'),
          p('JobDrop may review the report and take action against the account, but does not guarantee payment or collect debts.'),
        ],
      },
      {
        number: '9.3',
        title: 'Refunds',
        blocks: [
          p(
            'Because JobDrop does not collect payments for work, it cannot issue refunds for arrangements between users. Refunds must be agreed between the users or resolved through the payment provider or the courts.',
          ),
          p('This does not affect your statutory rights.'),
        ],
      },
      {
        number: '9.4',
        title: 'Posting Fees and Refunds',
        blocks: [
          p('We will refund a posting fee in full if:'),
          list(
            'You were charged but your post did not go live, or your bundle posts were not added to your account, because of a fault on our side.',
            'You were charged more than once for the same post or bundle.',
          ),
          p(
            'If you post as an individual rather than a business, you have a legal right to cancel within 14 days. By posting, you ask us to publish your post straight away. If you cancel within 14 days, we will refund the fee minus a fair amount for the time your post was live.',
          ),
          p(
            "If you buy a bundle as an individual, you can cancel it within 14 days of buying it. We will refund what you paid minus the posts you have already used, each counted at the bundle's price per post. After 14 days, bundle posts are not refunded, but they never run out.",
          ),
          p(
            'We do not refund fees, or give back bundle posts, for posts we remove because they break these rules. If we close your account because you broke these rules, any bundle posts left on it are lost. If you close your account yourself, ask us for any refund you are owed first: bundle posts left on a closed account cannot be used.',
          ),
          p(
            'To ask for a refund, email jobdrop.work@gmail.com. Refunds go back to the card you paid with, within 14 days of our agreeing the refund.',
          ),
          p('A post made while its fee was switched off cost nothing, so there is no fee to refund.'),
          p('This does not affect your statutory rights.'),
        ],
      },
    ],
  },
  {
    number: '10',
    title: 'Cancellations',
    blocks: [],
    parts: [
      {
        number: '10.1',
        title: 'Customer Cancellations',
        blocks: [
          p(
            'Customers should tell workers as soon as possible if a job is no longer needed. Any cancellation fee must be clearly agreed before the job is booked and must comply with the law.',
          ),
        ],
      },
      {
        number: '10.2',
        title: 'Worker Cancellations',
        blocks: [
          p(
            'Workers should tell customers as soon as possible if they cannot attend or finish a job. Repeated cancellations without a good reason may lead to account restrictions.',
          ),
        ],
      },
      {
        number: '10.3',
        title: 'Changes to Jobs',
        blocks: [
          p(
            'Any change to the work, pay, time or location must be agreed by both users. Neither user should assume extra work will be done or paid for without agreement.',
          ),
        ],
      },
    ],
  },
  {
    number: '11',
    title: 'Reviews and Ratings',
    blocks: [
      p('Reviews must:'),
      list(
        'Be honest.',
        'Be about a real job or interaction.',
        'Not contain abusive or threatening language.',
        'Not contain discriminatory comments.',
        'Not reveal private information.',
        'Not be written in exchange for payment or rewards.',
      ),
      p('Users must not post fake reviews or manipulate ratings. JobDrop may remove reviews that break these rules.'),
      p('You can report a review you believe is false or abusive. JobDrop may investigate, but cannot guarantee that every review gives a complete account.'),
    ],
  },
  {
    number: '12',
    title: 'Safety',
    blocks: [],
    parts: [
      {
        number: '12.1',
        title: 'Before Accepting a Job',
        blocks: [
          p('Workers should:'),
          list(
            'Understand the work required.',
            'Check whether special equipment is needed.',
            'Confirm the location.',
            'Ask about possible hazards.',
            'Check whether qualifications or insurance are needed.',
            'Avoid jobs that seem unsafe or suspicious.',
          ),
        ],
      },
      {
        number: '12.2',
        title: 'During Work',
        blocks: [
          p(
            'Everyone should follow health and safety requirements. Workers should stop work if there is serious and immediate danger. Customers must not pressure workers into unsafe work.',
          ),
        ],
      },
      {
        number: '12.3',
        title: 'Reporting Safety Concerns',
        blocks: [
          p('Report serious safety concerns to JobDrop. If anyone is in immediate danger, call 999 first.'),
          p('JobDrop may remove an advert or suspend an account while a safety concern is investigated.'),
        ],
      },
    ],
  },
  {
    number: '13',
    title: 'Fraud Prevention',
    blocks: [
      p('JobDrop does not allow fraud, including:'),
      list(
        'Fake job adverts.',
        'Asking for money to secure a job.',
        'Fake payment confirmations.',
        'Identity theft.',
        'Attempts to steal personal information.',
        'Suspicious links.',
        'Asking users to move money for someone else.',
        'False business identities.',
      ),
      p('Never share passwords, bank security codes or login details. Report anything suspicious as soon as possible.'),
      p('JobDrop may suspend accounts, remove adverts and report suspected crime to the police or Action Fraud.'),
    ],
  },
  {
    number: '14',
    title: 'Reporting Content',
    blocks: [
      p(
        'You can report any advert, profile, message, review or user that you think is illegal, harmful, fraudulent or breaks these rules. Use the report button where available, or email jobdrop.work@gmail.com.',
      ),
      p('When we receive a report, we will:'),
      list(
        'Review it as quickly as we can.',
        'Remove illegal content promptly once we are aware of it.',
        'Take action against the account where needed.',
        'Let you know the outcome where appropriate.',
      ),
      p('If your content is removed or your account is restricted, we will tell you why where we can, and you can appeal by contacting us.'),
    ],
  },
  {
    number: '15',
    title: 'Complaints and Disputes',
    blocks: [],
    parts: [
      {
        number: '15.1',
        title: 'Reporting a Problem',
        blocks: [
          p('You can contact JobDrop about:'),
          list(
            'Fake adverts.',
            'Unpaid work.',
            'Inappropriate behaviour.',
            'Fraud.',
            'Account problems.',
            'Misleading information.',
            'Safety concerns.',
            'How we have handled your personal information.',
          ),
        ],
      },
      {
        number: '15.2',
        title: 'How Complaints Are Handled',
        blocks: [
          p('We will review complaints based on the information available. We may:'),
          list(
            'Ask for more information.',
            'Contact the users involved.',
            'Review the relevant adverts or messages.',
            'Remove content.',
            'Restrict accounts.',
            'Take further action where appropriate.',
          ),
        ],
      },
      {
        number: '15.3',
        title: 'Disputes Between Users',
        blocks: [
          p(
            'Disputes about payment, work quality, cancellations or agreements should normally be settled directly between the users. JobDrop may help with communication but cannot guarantee a dispute will be resolved.',
          ),
          p('Users keep their right to take legal action.'),
        ],
      },
    ],
  },
  {
    number: '16',
    title: 'Account Suspension and Closure',
    blocks: [
      p('JobDrop may suspend or close accounts where users:'),
      list(
        'Commit fraud.',
        'Repeatedly break the rules.',
        'Harass or threaten other users.',
        'Post illegal adverts.',
        'Create fake accounts.',
        'Manipulate reviews.',
        'Misuse personal information, including CVs.',
        'Try to break the website’s security.',
        'Commit other serious misconduct.',
      ),
      p('Depending on what happened, JobDrop may give a warning, suspend an account temporarily or close it permanently.'),
      p('Where appropriate, users can appeal a decision.'),
      p('JobDrop may restrict an account immediately where needed to protect users, investigate suspected fraud or meet legal duties.'),
    ],
  },
  {
    number: '17',
    title: 'JobDrop Build',
    blocks: [],
    parts: [
      {
        number: '17.1',
        title: 'What JobDrop Build Is',
        blocks: [
          p(
            'JobDrop Build is a service in which JobDrop designs and builds websites, software tools and spreadsheets for businesses and individuals, such as HR tools, rota management, stock and inventory management, booking systems and online shops.',
          ),
          p(
            'You can ask us to build something just for you (sections 17.2 and 17.3), or buy a product we have already built from the Ready-made page (sections 17.4 to 17.6).',
          ),
          p(
            'Anyone can send the JobDrop team a message from the JobDrop Build page, with or without a JobDrop account. Sending a message is free and does not commit you or JobDrop to anything.',
          ),
        ],
      },
      {
        number: '17.2',
        title: 'Quotes',
        blocks: [
          list(
            'After you send a message, the JobDrop team may contact you by email or phone to ask for more details about what you need.',
            'If we can take on the project, we will send you a written quote. It says what we will build, the price and how to pay, the expected timescale, the training included and how long free support lasts.',
            'Quotes are free. A quote is valid for the time it states, or for 30 days if it does not state one.',
            'JobDrop may decline any request, and does not have to give a reason.',
          ),
        ],
      },
      {
        number: '17.3',
        title: 'The Agreement for Each Project',
        blocks: [
          p(
            'Work starts only after you accept the quote in writing; a reply by email is enough. The accepted quote, together with any written agreement we send with it, is the contract for that project. Where it says something different from these terms, the quote or agreement applies to that project.',
          ),
          p('Payments for JobDrop Build projects are made as the quote says. They are separate from the posting fees and Shop payments on the JobDrop website.'),
        ],
      },
      {
        number: '17.4',
        title: 'Ready-made Products',
        blocks: [
          list(
            'The Ready-made page lists tools and spreadsheets JobDrop has already built. Each one shows its price and what is included.',
            `Prices are in pounds sterling. ${VAT_SENTENCE}`,
            'You need a JobDrop account to buy one. You pay by card through our payment provider, Stripe, when you buy. JobDrop never sees or stores your full card details.',
            'After you pay, the JobDrop team will contact you to set up what you bought, as its "What\'s included" list says. Your purchases are listed under JobDrop Build → My purchases.',
            'If we cannot supply something you paid for (for example because of an obvious pricing mistake), we will tell you and refund you in full.',
          ),
        ],
      },
      {
        number: '17.5',
        title: 'Personal Prices',
        blocks: [
          list(
            'If you would like a ready-made product changed, something added or something taken out, or anything else you asked us about, we may set a personal price just for you. We send it to you as a private link.',
            'The link shows what the personal price includes and how long it is valid for. It is valid until the date shown, which is 30 days after we make it unless we tell you otherwise.',
            'You pay a personal price by card in the same way as a ready-made product, with your JobDrop account. JobDrop may withdraw a personal price at any time before it is paid.',
          ),
        ],
      },
      {
        number: '17.6',
        title: 'Downloads',
        blocks: [
          list(
            'Some products include a file to download, such as a spreadsheet. Once you have paid, you can download it from My purchases.',
            'Before you pay for a product with a download, we ask you to agree that the download can start straight away, and that once it starts you lose your right to cancel and get a refund for it. You cannot buy it without agreeing.',
            'This does not affect your rights if the file is faulty or not as described. Tell us and we will fix or replace it, or refund you if we cannot.',
            'The file is for use in your own business or household. You must not sell it, share it publicly or pass it on to other businesses.',
          ),
        ],
      },
      {
        number: '17.7',
        title: 'Training and Free Support',
        blocks: [
          list(
            'Each project includes training for you and your staff on how to use what we build, as set out in the quote.',
            'After it goes live, each project includes a period of free support of at least 12 months, and longer for bigger projects, as the quote says. During this period you can contact us about any fault in what we built, and we will look at it and fix it at no extra cost.',
            'New features and changes you ask for after the work is agreed are not part of free support. We will quote for them separately.',
          ),
        ],
      },
      {
        number: '17.8',
        title: 'Maintenance Plans',
        blocks: [
          p(
            'When the free support period ends, you can choose a maintenance plan: a subscription in which we keep looking after what we built, fix faults and keep it up to date. A maintenance plan is optional. Its price, what it covers and how to cancel it are agreed with you in writing before it starts.',
          ),
        ],
      },
      {
        number: '17.9',
        title: 'If You Are a Consumer',
        blocks: [
          p(
            'If you ask us to build something, or buy from JobDrop Build, for your own use rather than for a business, you have legal rights as a consumer, and nothing in these terms takes them away. This includes the right to cancel within 14 days of accepting a quote or of paying for a ready-made product or personal price. If you ask us to start work during those 14 days and then cancel, you may have to pay for the work done up to then. For a download, the right to cancel ends when the download starts, as section 17.6 explains.',
          ),
          p('To cancel or ask for a refund, email jobdrop.work@gmail.com. Refunds go back to the card you paid with, within 14 days of our agreeing the refund.'),
        ],
      },
    ],
  },
  {
    number: '18',
    title: 'Changes to These Terms',
    blocks: [
      p('JobDrop may update these terms to reflect changes to the platform, its services or the law.'),
      p(
        'We will tell users about significant changes on the website or by email before they take effect. If you keep using JobDrop after the changes take effect, you accept the updated terms. If you do not agree, you can close your account.',
      ),
    ],
  },
  {
    number: '19',
    title: 'Contact Us',
    blocks: [
      list(
        { label: 'Business name', text: businessName() },
        ...(BUSINESS.address ? [{ label: 'Postal address', text: BUSINESS.address }] : []),
        { label: 'Email', text: BUSINESS.email, href: `mailto:${BUSINESS.email}` },
        { label: 'Website', text: BUSINESS.website, href: `https://${BUSINESS.website}` },
        { label: 'VAT', text: BUSINESS.vatRegistered ? `VAT number ${BUSINESS.vatNumber}` : 'Not registered for VAT' },
        { label: 'Privacy', text: 'How we use your personal data is explained in our Privacy Policy', href: '/privacy' },
      ),
    ],
  },
];
