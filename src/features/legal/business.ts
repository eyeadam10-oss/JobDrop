// Who runs JobDrop. Shown in the Terms and Conditions (Contact Us) and in the Privacy Policy.
// UK law (the Consumer Contracts and E-Commerce Regulations) requires a website that takes
// payments to show who the business is and a postal address where it can be reached.
// A PO box is not enough.

export const BUSINESS = {
  /** The name customers know. */
  tradingName: 'JobDrop',
  /** The legal name: for a sole trader, "Full Name trading as JobDrop"; for a company, its registered name. Empty until set. */
  legalName: '',
  /** The full postal address, on one line. Empty until set. */
  address: '',
  email: 'jobdrop.work@gmail.com',
  website: 'jobdrop.work',
  /** Registered for VAT? If so, add the VAT number and make sure prices include VAT. */
  vatRegistered: false,
  vatNumber: '',
  /** The ICO data protection fee registration number, once paid. Empty until set. */
  icoNumber: '',
} as const;

/** The name to show as the business, until a legal name has been added. */
export const businessName = () => BUSINESS.legalName || BUSINESS.tradingName;

/** One sentence about VAT, for the Terms and the Shop. */
export const VAT_SENTENCE = BUSINESS.vatRegistered
  ? `Prices include VAT. Our VAT number is ${BUSINESS.vatNumber}.`
  : 'JobDrop is not registered for VAT, so no VAT is added to our prices.';
