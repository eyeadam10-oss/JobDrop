import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw, X } from 'lucide-react';
import AuthModal from '@/auth/AuthModal';
import { useAuth } from '@/auth/authContext';
import { canViewPage } from '@/auth/permissions';
import { SiteSectionsContext, sectionOfPage, useSiteSectionsData, type SiteSection } from '@/features/sections/siteSections';
import AppSidebar from '@/components/layout/AppSidebar';
import { PageHeader } from '@/components/ui/PageHeader';
import { RulesCard } from '@/components/ui/Rules';
import { PageLoadBoundary, PageLoading } from '@/components/ui/PageLoader';
import { cardClass, primaryButtonClass } from '@/components/ui/styles';
import type { AdminTab } from '@/features/admin/AdminControl';
import { useBuildProducts } from '@/features/build/buildData';
import { FeedbackDialog, FeedbackFloatingButton } from '@/features/feedback/FeedbackButton';
import { FeedbackButtonContext } from '@/features/feedback/feedbackContext';
import { useGroupChats } from '@/features/community/groups/useGroupChats';
import HomePage from '@/features/home/HomePage';
import { isOnMarket, sellDescription, sellRules, SELL_RULES_TITLE } from '@/features/market/marketOptions';
import { NoCommissionNote } from '@/features/market/NoCommissionNote';
import { POSTING_DESCRIPTION, POSTING_RULES, POSTING_RULES_TITLE } from '@/features/local/quickJobRules';
import { ProfileLinksContext } from '@/features/profiles/profileContext';
import {
  BUILD_CONTACT_PATH,
  BUILD_OFFER_PATH,
  BUILD_PATH,
  BUILD_PURCHASES_PATH,
  BUILD_READY_PATH,
  GUIDE_PATH,
  JOBS_PATH,
  MARKET_PATH,
  PRIVACY_PATH,
  PROFILE_PATH,
  QUICK_JOBS_PATH,
  SHOP_PATH,
  STAFF_PATH,
  TERMS_PATH,
  WORKERS_PATH,
} from '@/constants';
import { BundleOffers, SaleTag } from '@/features/fees/FeeParts';
import { bundleLeftText, PostingFeesContext, postsText, usePostingFeesData, type PaidKind } from '@/features/fees/postingFees';
import { displayName } from '@/features/profiles/profileText';
import { useAppData } from '@/hooks/useAppData';
import { useChats } from '@/hooks/useChats';
import { useMarketplace } from '@/hooks/useMarketplace';
import { useShop } from '@/hooks/useShop';
import { useMemberProfiles } from '@/hooks/useMemberProfiles';
import { isLive, isPaid } from '@/lib/listing';
import {
  cancelShopCheckout,
  clearPaymentReturn,
  confirmBundlePayment,
  confirmPayment,
  confirmShopPayment,
  readBundleReturn,
  readPaymentReturn,
  readShopReturn,
  startCheckout,
} from '@/lib/payments';
import { cx, errorMessage, joinWithAnd } from '@/lib/utils';
import { markTeamDevice, wasTeamDeviceLinkUsed } from '@/lib/visits';
import type { BuildProduct, ListingPhoto, NewJobAdvert, NewMarketListing, NewServiceRequest, Page, PostKind, Profile, Trade } from '@/types';

// Pages load when they are first opened, so a first visit downloads only what the page it opens needs.
const AdminControl = lazy(() => import('@/features/admin/AdminControl'));
const StaffLogin = lazy(() => import('@/features/admin/StaffLogin'));
const BuildContactPage = lazy(() => import('@/features/build/BuildContactPage'));
const BuildPage = lazy(() => import('@/features/build/BuildPage'));
const MyPurchasesPage = lazy(() => import('@/features/build/MyPurchasesPage'));
const OfferPage = lazy(() => import('@/features/build/OfferPage'));
const ReadyMadePage = lazy(() => import('@/features/build/ReadyMadePage'));
const ChatPage = lazy(() => import('@/features/chat/ChatPage'));
const CommunityPage = lazy(() => import('@/features/community/CommunityPage'));
const JobAdverts = lazy(() => import('@/features/jobs/JobAdverts'));
const ListingForm = lazy(() => import('@/features/market/ListingForm'));
const MarketPage = lazy(() => import('@/features/market/MarketPage'));
const MyAdverts = lazy(() => import('@/features/myposts/MyAdverts'));
const MyListings = lazy(() => import('@/features/myposts/MyListings'));
const MyQuickJobs = lazy(() => import('@/features/myposts/MyQuickJobs'));
const PostRequestForm = lazy(() => import('@/features/local/PostRequestForm'));
const RequestsBoard = lazy(() => import('@/features/local/RequestsBoard'));
const ReportModal = lazy(() => import('@/features/report/ReportModal'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));
const BasketPage = lazy(() => import('@/features/shop/BasketPage'));
const MyOrders = lazy(() => import('@/features/shop/MyOrders'));
const ShopPage = lazy(() => import('@/features/shop/ShopPage'));
const GuidePage = lazy(() => import('@/features/guide/GuidePage'));
const PrivacyPage = lazy(() => import('@/features/legal/PrivacyPage'));
const TermsPage = lazy(() => import('@/features/legal/TermsPage'));
const MyProfile = lazy(() => import('@/features/profiles/MyProfile'));
const ProfilePage = lazy(() => import('@/features/profiles/ProfilePage'));
const FindWorkers = lazy(() => import('@/features/workers/FindWorkers'));

/** True when the site was opened at the given address, e.g. jobdrop.example/admin. */
const openedAt = (path: string) => window.location.pathname.replace(/\/+$/, '').toLowerCase() === path;

/** The id in an address like jobdrop.work/profile/<id> or /jobs/<id> that the site was opened at, or null. */
function idFromAddress(base: string): string | null {
  const match = new RegExp(`^${base}/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/?$`, 'i').exec(window.location.pathname);
  return match ? match[1].toLowerCase() : null;
}

/** The member whose profile the site was opened at (jobdrop.work/profile/<account id>), or null. */
const profileFromAddress = () => idFromAddress(PROFILE_PATH);

/** Pages with their own address, so they can be shared and found on Google (worker/seo.ts gives each its title). */
const PAGE_PATHS: Partial<Record<Page, string>> = {
  'jobs-dashboard': JOBS_PATH,
  'local-board': QUICK_JOBS_PATH,
  market: MARKET_PATH,
  shop: SHOP_PATH,
  build: BUILD_PATH,
  'build-ready': BUILD_READY_PATH,
  'build-contact': BUILD_CONTACT_PATH,
  'build-purchases': BUILD_PURCHASES_PATH,
  workers: WORKERS_PATH,
  terms: TERMS_PATH,
  privacy: PRIVACY_PATH,
  guide: GUIDE_PATH,
};

/** The browser tab's title on each page: "Job Adverts | JobDrop". */
const PAGE_TITLES: Record<Page, string> = {
  home: '',
  'jobs-dashboard': 'Job Adverts',
  'jobs-advertise': 'Advertise a Job',
  'my-adverts': 'My Adverts',
  'local-board': 'Quick Jobs',
  'local-post': 'Post a Quick Job',
  'my-quick-jobs': 'My Quick Jobs',
  workers: 'Find a worker',
  profile: 'Profile',
  'my-profile': 'My profile',
  market: 'Marketplace',
  'market-sell': 'Sell an item',
  'my-listings': 'My Listings',
  shop: 'JobDrop Shop',
  'shop-basket': 'Basket',
  'my-orders': 'My Orders',
  build: 'JobDrop Build',
  'build-contact': 'Message the JobDrop Build team',
  'build-ready': 'Ready-made business tools and spreadsheets',
  'build-offer': 'Your personal price',
  'build-purchases': 'My purchases',
  chat: 'Chat',
  community: 'Community',
  settings: 'Settings',
  admin: 'Admin Control',
  terms: 'Terms and Conditions',
  privacy: 'Privacy Policy',
  guide: 'How to use JobDrop',
};
/** The parts of JobDrop named in the footer; a part the team has hidden is left out. */
const SITE_PARTS: { name: string; section?: SiteSection }[] = [
  { name: 'Quick Jobs', section: 'quick' },
  { name: 'Job Adverts', section: 'jobs' },
  { name: 'a Marketplace for work gear', section: 'market' },
  { name: 'the JobDrop Shop', section: 'shop' },
  { name: 'JobDrop Build', section: 'build' },
];
/** The front page's title (worker/seo.ts gives Google the same): the Marketplace's while it is shown ("Free… no fees"
 *  only while listing is free), otherwise the older ones, the second while Quick Jobs is hidden too. */
const HOME_TITLE_MARKET_FREE = 'JobDrop: Drop it. Sell it. Free, local, no fees';
const HOME_TITLE_MARKET = 'JobDrop: Drop it. Sell it. Local, no commission';
const HOME_TITLE = 'JobDrop: local help and local jobs, all in one place';
const HOME_TITLE_WITHOUT_QUICK_JOBS = 'JobDrop: local jobs and work gear, all in one place';

/** The "Back to …" link on a profile, by the page it was opened from. Anything else goes back to Find a worker
 *  (or to the front page while Find a worker is hidden, see siteSections.ts). */
const PROFILE_BACK: Partial<Record<Page, string>> = {
  home: 'Back to the front page',
  workers: 'Back to Find a worker',
  chat: 'Back to Chat',
  community: 'Back to Community',
  'local-board': 'Back to Quick Jobs',
  'jobs-dashboard': 'Back to Job Adverts',
  'my-adverts': 'Back to My Adverts',
  market: 'Back to the Market',
  'my-profile': 'Back to My profile',
  admin: 'Back to Admin Control',
};

/** New accounts are sent to My profile once, if they open the site within this long of signing up. */
const NEW_ACCOUNT_MS = 30 * 60 * 1000;
/** Remembers, for this browser tab, that a new member was already sent to My profile. */
const PROFILE_PROMPTED_KEY = 'jobdrop-profile-prompted';

/** The page asked for by the address the site was opened at, or null for the plain site address. */
function pageFromAddress(): Page | null {
  if (openedAt(STAFF_PATH)) return 'admin';
  if (openedAt(TERMS_PATH)) return 'terms';
  if (openedAt(PRIVACY_PATH)) return 'privacy';
  if (openedAt(GUIDE_PATH)) return 'guide';
  if (profileFromAddress()) return 'profile';
  if (idFromAddress(JOBS_PATH)) return 'jobs-dashboard';
  if (idFromAddress(MARKET_PATH)) return 'market';
  if (idFromAddress(BUILD_READY_PATH)) return 'build-ready';
  if (idFromAddress(BUILD_OFFER_PATH)) return 'build-offer';
  const page = (Object.keys(PAGE_PATHS) as Page[]).find((key) => openedAt(PAGE_PATHS[key] as string));
  return page ?? null;
}

/** Pages the notification emails link to, with the note shown if the reader has to log in first. */
const EMAIL_LINK_PAGES: Partial<Record<Page, string>> = {
  chat: 'Log in to read your messages.',
  'my-quick-jobs': 'Log in to see your quick jobs.',
  'my-adverts': 'Log in to see your job adverts and applications.',
  'my-listings': 'Log in to see your Marketplace items.',
  settings: 'Log in to change your email choices.',
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The page (and chat) a link in a notification email asked for: /?go=chat&chat=…, /?go=my-adverts… */
function readEmailLink(): { page: Page; chat: string | null } | null {
  const params = new URLSearchParams(window.location.search);
  const go = params.get('go') as Page | null;
  if (!go || !Object.prototype.hasOwnProperty.call(EMAIL_LINK_PAGES, go)) return null;
  const chat = params.get('chat');
  return { page: go, chat: go === 'chat' && chat && UUID.test(chat) ? chat : null };
}

/** Where a member manages each kind of post, what it's called in messages, and where it goes live. */
const MY_POSTS: Record<PostKind, { page: Page; name: string; liveOn: string }> = {
  quick: { page: 'my-quick-jobs', name: 'quick job', liveOn: 'is now live' },
  advert: { page: 'my-adverts', name: 'job advert', liveOn: 'is now live' },
  listing: { page: 'my-listings', name: 'item', liveOn: 'is now on the Market, and it stays there until it sells or you remove it' },
};

type InfoMessage = { tone: 'green' | 'amber' | 'red'; message: string };

/** Where someone lands when they have not picked a page: staff in Admin Control, everyone else
 *  (logged in or not, e.g. arriving from Google) on the front page. */
function landingPage(profile: Profile | null): Page {
  return profile?.isAdmin ? 'admin' : 'home';
}

export default function App() {
  const auth = useAuth();
  const data = useAppData(auth.profile, auth.ready);
  const chats = useChats(auth.profile);
  const groups = useGroupChats(auth.profile);
  const market = useMarketplace(auth.profile, auth.ready);
  const shop = useShop(auth.profile, auth.ready);
  const members = useMemberProfiles(auth.profile, auth.ready);
  const buildProducts = useBuildProducts(auth.profile, auth.ready);
  /** Parts of the site the team has hidden (Quick Jobs, JobDrop Build): Admin Control → Site sections. */
  const sections = useSiteSectionsData();
  /** Posting fees, sales, bundles and this member's bundle posts: Admin Control → Payments → Posting fees. */
  const fees = usePostingFeesData(auth.profile?.id ?? null);

  // Once the first page is showing, the pages most people open next load quietly in the background.
  useEffect(() => {
    const load = () => {
      void import('@/features/market/MarketPage');
      void import('@/features/jobs/JobAdverts');
    };
    if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 5000 });
    else setTimeout(load, 2000);
  }, []);
  /** The job advert shown on its own (/jobs/<id>), and the Marketplace item open (/market/<id>). */
  const [advertTarget, setAdvertTarget] = useState<string | null>(() => idFromAddress(JOBS_PATH));
  const [listingTarget, setListingTarget] = useState<string | null>(() => idFromAddress(MARKET_PATH));
  /** The JobDrop Build product open (/build/ready/<id>), and the personal price opened from its link (/build/offer/<id>). */
  const [buildProductTarget, setBuildProductTarget] = useState<string | null>(() => idFromAddress(BUILD_READY_PATH));
  const [offerTarget] = useState<string | null>(() => idFromAddress(BUILD_OFFER_PATH));
  /** The ready-made product a JobDrop Build message is about ("Ask for changes"). */
  const [buildContactProduct, setBuildContactProduct] = useState<BuildProduct | null>(null);
  /** The member whose profile the profile page shows. */
  const [profileTarget, setProfileTarget] = useState<string | null>(profileFromAddress);
  /** The page a profile was opened from, for its Back link; null if it was opened from its address. */
  const [profileReturn, setProfileReturn] = useState<Page | null>(null);
  /** True once the "Finish your profile" reminder has been closed (until the page is reloaded). */
  const [profileReminderClosed, setProfileReminderClosed] = useState(false);
  /** Set when the site was opened from a link in a notification email. */
  const [emailLink] = useState(readEmailLink);
  /** Chat to open when going to the Chat page, e.g. after picking up a job. */
  const [chatTarget, setChatTarget] = useState<string | null>(() => emailLink?.chat ?? null);

  /** Set when Stripe has just sent the poster back here, after paying or cancelling. */
  const [paymentReturn] = useState(readPaymentReturn);
  /** Set when Stripe has just sent a Shop buyer back here. */
  const [shopReturn] = useState(readShopReturn);
  /** Set when Stripe has just sent a bundle buyer back here. */
  const [bundleReturn] = useState(readBundleReturn);
  /** The page asked for, or null to pick automatically (see landingPage). */
  const [requestedPage, setRequestedPage] = useState<Page | null>(() =>
    paymentReturn
      ? MY_POSTS[paymentReturn.kind].page
      : bundleReturn
        ? bundleReturn.back
        : shopReturn
          ? shopReturn.outcome === 'success'
            ? 'my-orders'
            : 'shop-basket'
          : (emailLink?.page ?? pageFromAddress()),
  );
  /** Filters handed to a board when it is opened from the front page. */
  const [boardTrade, setBoardTrade] = useState<Trade | 'All'>('All');
  const [jobSearch, setJobSearch] = useState('');
  const [marketSearch, setMarketSearch] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // The Feedback button on every page, and its form. Chat screens hide the button (feedbackContext.ts).
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackHiders, setFeedbackHiders] = useState(0);
  const changeFeedbackHiders = useCallback((change: 1 | -1) => setFeedbackHiders((count) => count + change), []);
  /** The Admin Control section to open on: the last one open (so Back from a profile returns to it), one picked
   *  by a button elsewhere (Shop products from the Shop page), or Overview after choosing Admin Control in the menu. */
  const [adminTab, setAdminTab] = useState<AdminTab | undefined>(undefined);
  /** Changes when a button elsewhere picks the Admin Control section (Shop → Add or edit products), to open it there. */
  const [adminJump, setAdminJump] = useState(0);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  /** A post to draw attention to on My Quick Jobs / My Adverts, e.g. the one just paid for. */
  const [myPostHighlight, setMyPostHighlight] = useState<string | null>(null);
  /** Payment news (paid, cancelled, couldn't start) or the team-device link's confirmation, shown above the page. */
  const [info, setInfo] = useState<InfoMessage | null>(() =>
    wasTeamDeviceLinkUsed()
      ? { tone: 'green', message: "This phone or browser is now marked as a JobDrop team device, so JobDrop won't count its visits." }
      : null,
  );
  /** Name to pre-fill in the report form; null while the form is closed. */
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  /** Error from a button action (remove, change status…), shown above the page. */
  const [notice, setNotice] = useState('');

  const automaticPage = landingPage(auth.profile);

  // A browser the JobDrop team has logged in on is never counted as a visit again, even when logged out.
  const isTeam = auth.profile?.isAdmin === true;
  useEffect(() => {
    if (isTeam) markTeamDevice();
  }, [isTeam]);

  // Decide the first page once the saved login has been checked, then keep it, so logging in
  // from the front page (e.g. to leave a review) does not jump somewhere else.
  useEffect(() => {
    if (auth.ready && requestedPage === null) setRequestedPage(landingPage(auth.profile));
  }, [auth.ready, auth.profile, requestedPage]);

  const wanted = requestedPage ?? automaticPage;
  /** Admin Control was asked for by someone without staff access: show the staff login instead. */
  const staffGate = wanted === 'admin' && !auth.profile?.isAdmin;
  /** Whether this visitor may open a page: logged in or not, their role, and the parts of the site the team has hidden. */
  const canOpen = (target: Page) => canViewPage(target, auth.profile, sections.isPublic);
  // A page the visitor may not open (e.g. after logging out, or a hidden part of the site) falls back to the automatic one.
  const page = canOpen(wanted) ? wanted : automaticPage;
  /** A hidden part of the site was asked for: wait for the switches (and, for the team, the login) before deciding. */
  const wantedSection = sectionOfPage(wanted);
  const sectionPending = wantedSection !== null && !sections.isPublic(wantedSection) && (!sections.loaded || !auth.ready);
  const atStaffAddress = staffGate || page === 'admin';

  // Keep the address bar in step, so pages can be shared and found on Google: /admin for the staff pages,
  // /profile/<id>, /jobs/<id> and /market/<id> for one profile, advert or item, PAGE_PATHS for the main pages
  // (/jobs, /quick-jobs, /market, /shop, /build, /workers, /terms, /privacy), the plain site address otherwise.
  const address = atStaffAddress
    ? STAFF_PATH
    : page === 'profile' && profileTarget
      ? `${PROFILE_PATH}/${profileTarget}`
      : page === 'jobs-dashboard' && advertTarget
        ? `${JOBS_PATH}/${advertTarget}`
        : page === 'market' && listingTarget
          ? `${MARKET_PATH}/${listingTarget}`
          : page === 'build-ready' && buildProductTarget
            ? `${BUILD_READY_PATH}/${buildProductTarget}`
            : page === 'build-offer' && offerTarget
              ? `${BUILD_OFFER_PATH}/${offerTarget}`
              : (PAGE_PATHS[page] ?? '/');
  useEffect(() => {
    if (sectionPending) return; // Keep the address until it is known whether that page can be shown.
    if (window.location.pathname !== address) window.history.replaceState(null, '', address + window.location.search);
  }, [address, sectionPending]);

  const navigate = (next: Page) => {
    setRequestedPage(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0 });
  };

  const openTrade = (trade: Trade) => {
    setBoardTrade(trade);
    navigate('local-board');
  };

  const searchJobs = (query: string) => {
    setAdvertTarget(null);
    setJobSearch(query);
    navigate('jobs-dashboard');
  };

  const searchMarket = (query: string) => {
    setListingTarget(null);
    setMarketSearch(query);
    navigate('market');
  };

  // Opening a page from the menu starts without the front page's filters or a chosen chat.
  const navigateFromMenu = (next: Page) => {
    setBoardTrade('All');
    setJobSearch('');
    setMarketSearch('');
    setChatTarget(null);
    setAdminTab(undefined);
    setAdvertTarget(null);
    setListingTarget(null);
    setBuildProductTarget(null);
    setBuildContactProduct(null);
    navigate(next);
  };

  /** Shows one job advert on its own page (/jobs/<id>). */
  const openAdvert = (id: string | null) => {
    setAdvertTarget(id);
    navigate('jobs-dashboard');
  };

  /** JobDrop Build → Ready-made → "Add or edit products" (JobDrop team): Admin Control on that section. */
  const manageBuildProducts = () => {
    setAdminTab('build-products');
    setAdminJump((count) => count + 1);
    navigate('admin');
  };

  /** "Ask for changes" on a ready-made product: the JobDrop Build message form, about that product. */
  const askAboutProduct = (productId: string) => {
    setBuildContactProduct(buildProducts.products.find((product) => product.id === productId) ?? null);
    navigate('build-contact');
  };

  /** Shop → "Add or edit products" (JobDrop team): Admin Control on the Shop products tab. */
  const manageShop = () => {
    setAdminTab('shop-products');
    setAdminJump((count) => count + 1);
    navigate('admin');
  };

  const openChat = (conversationId: string) => {
    // While the team has Chat hidden (Admin Control → Site sections) the conversation is kept for later.
    if (!canOpen('chat')) {
      setInfo({ tone: 'green', message: "Sent. Chat is closed for a short while: you'll find this conversation there when it's back." });
      return;
    }
    setChatTarget(conversationId);
    navigate('chat');
  };

  const pickUpJob = async (requestId: string, amount: number | null, note: string) => {
    const conversationId = await chats.pickUpJob(requestId, amount, note);
    void data.refreshRequest(requestId);
    openChat(conversationId);
  };

  const contactSeller = async (listingId: string, note: string) => {
    openChat(await chats.contactSeller(listingId, note));
  };

  /** Opens someone's profile; its Back link returns to this page (a profile opened from another profile keeps the first page). */
  const openProfile = (memberId: string) => {
    if (page !== 'profile') setProfileReturn(page);
    setProfileTarget(memberId);
    navigate('profile');
  };

  const profileBack = profileReturn && PROFILE_BACK[profileReturn] ? profileReturn : canOpen('workers') ? 'workers' : 'home';
  const closeProfile = () => (profileBack === 'workers' ? navigateFromMenu('workers') : navigate(profileBack));

  const messageMember = async (memberId: string, note: string) => {
    openChat(await chats.contactMember(memberId, note));
  };

  const { myProfile } = members;
  /** A logged-in member whose profile has no area yet: remind them to finish it. */
  const profileUnfinished = auth.signedIn && !auth.profile?.isAdmin && members.loaded && myProfile !== null && myProfile.completedAt === null;

  // Someone who has just created their account lands on My profile once, to finish it, unless
  // they are in the middle of something (paying, posting, a link from an email).
  const profilePrompted = useRef(false);
  useEffect(() => {
    if (profilePrompted.current || !profileUnfinished || !myProfile) return;
    profilePrompted.current = true;
    const isNew = Date.now() - new Date(myProfile.memberSince).getTime() < NEW_ACCOUNT_MS;
    const busy = paymentReturn || shopReturn || bundleReturn || emailLink || (page !== 'home' && page !== automaticPage);
    if (!isNew || busy || sessionStorage.getItem(PROFILE_PROMPTED_KEY) === myProfile.userId) return;
    sessionStorage.setItem(PROFILE_PROMPTED_KEY, myProfile.userId);
    setRequestedPage('my-profile');
    window.scrollTo({ top: 0 });
  }, [profileUnfinished, myProfile, paymentReturn, shopReturn, bundleReturn, emailLink, page, automaticPage]);

  // When one of my chats changes status (picked up, agreed, withdrawn…), its quick job's status
  // may have changed too, so reload that job for the Quick Jobs dashboard.
  const { refreshRequest } = data;
  /** Each chat's status when the list last changed; null until the first list has loaded. */
  const chatStatuses = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    if (!chats.loaded) {
      chatStatuses.current = null;
      return;
    }
    const previous = chatStatuses.current;
    if (previous) {
      for (const conversation of chats.conversations) {
        if (conversation.requestId && previous.get(conversation.id) !== conversation.status) void refreshRequest(conversation.requestId);
      }
    }
    chatStatuses.current = new Map(chats.conversations.map((conversation) => [conversation.id, conversation.status]));
  }, [chats.loaded, chats.conversations, refreshRequest]);

  const runAction = (action: Promise<unknown>) => {
    setNotice('');
    action.catch((error: unknown) => setNotice(errorMessage(error)));
  };

  const openReport = (targetName = '') => setReportTarget(targetName);

  const signOutTo = (next: Page) => {
    setRequestedPage(next);
    setInfo(null);
    runAction(auth.signOut());
  };
  const signOut = () => signOutTo('home');

  // Opened from a notification email: tidy the address bar and, if this browser isn't
  // logged in, ask them to log in; the page they wanted opens once they have.
  const { openAuth } = auth;
  const emailLinkHandled = useRef(false);
  useEffect(() => {
    if (!emailLink || emailLinkHandled.current || !auth.ready) return;
    emailLinkHandled.current = true;
    clearPaymentReturn();
    if (!auth.signedIn) openAuth('login', EMAIL_LINK_PAGES[emailLink.page]);
  }, [emailLink, auth.ready, auth.signedIn, openAuth]);

  // Back from Stripe: publish the post if it was paid for (the server checks with Stripe),
  // then show it on its My… page. Handled once, even if React runs this effect twice.
  const { reload } = data;
  const { reload: reloadMarket } = market;
  const paymentHandled = useRef(false);
  useEffect(() => {
    if (!paymentReturn || paymentHandled.current) return;
    paymentHandled.current = true;
    clearPaymentReturn();
    const { name, liveOn } = MY_POSTS[paymentReturn.kind];

    if (paymentReturn.outcome === 'cancelled') {
      setInfo({ tone: 'amber', message: `Payment cancelled, so nothing was charged. Your ${name} is saved below: you can pay whenever you're ready.` });
      return;
    }

    setInfo({ tone: 'amber', message: 'Checking your payment…' });
    confirmPayment(paymentReturn.sessionId)
      .then((result) => {
        setMyPostHighlight(result.postId);
        if (result.status === 'published' || result.status === 'already_recorded') {
          setInfo({ tone: 'green', message: `Payment received, thank you! Your ${name} ${liveOn}.` });
          if (paymentReturn.kind === 'listing') reloadMarket();
          else reload();
        } else if (result.status === 'unpaid') {
          setInfo({ tone: 'amber', message: `Stripe hasn't confirmed your payment yet. Your ${name} will go live as soon as it does, usually within a few minutes.` });
        } else {
          setInfo({ tone: 'red', message: `Your payment went through, but the ${name} had already been removed. Email jobdrop.work@gmail.com and we'll refund you.` });
        }
      })
      .catch((error: unknown) => setInfo({ tone: 'red', message: errorMessage(error) }));
  }, [paymentReturn, reload, reloadMarket]);

  // Back from Stripe after paying for (or leaving) a Shop basket. Handled once.
  const { reload: reloadShop, clearBasket } = shop;
  const shopHandled = useRef(false);
  useEffect(() => {
    if (!shopReturn || shopHandled.current) return;
    shopHandled.current = true;
    clearPaymentReturn();

    const paid = (orderId: string, orderNumber: number | null) => {
      setMyPostHighlight(orderId);
      clearBasket();
      reloadShop();
      setRequestedPage('my-orders');
      setInfo({ tone: 'green', message: `Payment received, thank you! Your order${orderNumber ? ` ${orderNumber}` : ''} is confirmed.` });
    };

    if (shopReturn.outcome === 'cancelled') {
      setInfo({ tone: 'amber', message: 'Payment cancelled. Nothing was taken, and your basket is just as you left it.' });
      // Let go of the items held while paying, so others can buy them (or record it, if it was paid after all).
      cancelShopCheckout(shopReturn.orderId)
        .then((status) => {
          if (status === 'paid' || status === 'already_recorded') paid(shopReturn.orderId, null);
          else reloadShop();
        })
        .catch(() => reloadShop());
      return;
    }

    setInfo({ tone: 'amber', message: 'Checking your payment…' });
    confirmShopPayment(shopReturn.sessionId)
      .then((result) => {
        if (result.status === 'paid' || result.status === 'already_recorded') {
          paid(result.orderId, result.orderNumber);
        } else if (result.status === 'unpaid') {
          setInfo({ tone: 'amber', message: "Stripe hasn't confirmed your payment yet. Your order will appear here as soon as it does, usually within a few minutes." });
        } else {
          setInfo({ tone: 'red', message: "Your payment went through, but we couldn't find your order. Email jobdrop.work@gmail.com and we'll sort it out." });
        }
      })
      .catch((error: unknown) => setInfo({ tone: 'red', message: errorMessage(error) }));
  }, [shopReturn, reloadShop, clearBasket]);

  // Back from Stripe after buying (or not buying) a bundle of posts. Handled once.
  const { reload: reloadFees } = fees;
  const bundleHandled = useRef(false);
  useEffect(() => {
    if (!bundleReturn || bundleHandled.current) return;
    bundleHandled.current = true;
    clearPaymentReturn();

    if (bundleReturn.outcome === 'cancelled') {
      setInfo({ tone: 'amber', message: 'Payment cancelled, so nothing was charged. You can buy a bundle whenever you like.' });
      return;
    }

    setInfo({ tone: 'amber', message: 'Checking your payment…' });
    confirmBundlePayment(bundleReturn.sessionId)
      .then((result) => {
        if (result.status === 'credited' || result.status === 'already_recorded') {
          void reloadFees();
          setInfo({
            tone: 'green',
            message: `Payment received, thank you! ${postsText(result.kind, result.posts)} are now in your bundle. You have ${postsText(result.kind, result.credits)} to use whenever you like.`,
          });
        } else if (result.status === 'unpaid') {
          setInfo({ tone: 'amber', message: "Stripe hasn't confirmed your payment yet. Your bundle will appear here as soon as it does, usually within a few minutes." });
        } else {
          setInfo({ tone: 'red', message: "Your payment went through, but we couldn't find your account. Email jobdrop.work@gmail.com and we'll sort it out." });
        }
      })
      .catch((error: unknown) => setInfo({ tone: 'red', message: errorMessage(error) }));
  }, [bundleReturn, reloadFees]);

  /** Opens Stripe's payment page for a draft. If it can't, the draft is shown on its My… page with the reason. */
  const payForNewPost = async (kind: PostKind, id: string) => {
    try {
      await startCheckout(kind, id);
    } catch (error) {
      const { page: myPage, name } = MY_POSTS[kind];
      setMyPostHighlight(id);
      setInfo({ tone: 'red', message: `Your ${name} is saved as a draft, but the payment page could not be opened: ${errorMessage(error)}` });
      navigate(myPage);
    }
  };

  // Quick jobs are free: they go live as soon as they are posted.
  const postRequest = async (input: NewServiceRequest) => {
    const job = await data.addRequest(input);
    if (isLive(job)) {
      setInfo({ tone: 'green', message: 'Your quick job is live! Local workers can see it now and pick it up.' });
      showOnBoard(job.id);
    } else {
      setMyPostHighlight(job.id);
      setInfo({ tone: 'amber', message: "Your quick job is saved, but it isn't live yet. Press Publish below to put it on the dashboard." });
      navigate('my-quick-jobs');
    }
  };

  /** A post that went live straight away because its fee is switched off (supabase/024_posting_fees.sql). */
  const showFreePost = (kind: PostKind, id: string) => {
    const { page: myPage, name, liveOn } = MY_POSTS[kind];
    setMyPostHighlight(id);
    setInfo({ tone: 'green', message: `Your ${name} ${liveOn}. Posting it was free.` });
    navigate(myPage);
  };

  /**
   * Publishes one of the member's own posts with a bundle post instead of paying, then shows it on its My… page.
   * Throws a message to show if it can't (the post stays as it was).
   */
  const publishWithBundle = async (kind: PaidKind, id: string) => {
    const left = await fees.publishWithBundle(kind, id);
    const { page: myPage, name, liveOn } = MY_POSTS[kind];
    if (kind === 'listing') reloadMarket();
    else reload();
    setMyPostHighlight(id);
    setInfo({ tone: 'green', message: `Done! Your ${name} ${liveOn}. ${bundleLeftText(kind, left)}` });
    navigate(myPage);
  };

  /** A new advert or item saved as a draft: published with a bundle post if the member has one left, otherwise paid for on Stripe. */
  const publishNewPost = async (kind: PaidKind, id: string) => {
    if (fees.credits[kind] < 1) return payForNewPost(kind, id);
    try {
      await publishWithBundle(kind, id);
    } catch (error) {
      const { page: myPage, name } = MY_POSTS[kind];
      if (kind === 'listing') reloadMarket();
      else reload();
      setMyPostHighlight(id);
      setInfo({ tone: 'red', message: `Your ${name} is saved as a draft, but your bundle could not be used: ${errorMessage(error)}` });
      navigate(myPage);
    }
  };

  // While a fee is switched off, the database publishes the post straight away; otherwise it is a draft until paid.
  const postAdvert = async (input: NewJobAdvert) => {
    const advert = await data.addAdvert(input);
    if (isLive(advert)) showFreePost('advert', advert.id);
    else await publishNewPost('advert', advert.id);
  };

  const postListing = async (input: NewMarketListing, photos: ListingPhoto[]) => {
    const listing = await market.addListing(input, photos);
    if (isLive(listing)) showFreePost('listing', listing.id);
    else await publishNewPost('listing', listing.id);
  };

  const removeRequest = async (id: string) => {
    await data.removeRequest(id);
    setHighlightId((current) => (current === id ? null : current));
  };

  const showOnBoard = (id: string) => {
    setHighlightId(id);
    setBoardTrade('All');
    navigate('local-board');
  };

  // The dashboards, front page and menu counts show live posts only; drafts and ended posts
  // appear only on their poster's My Quick Jobs / My Adverts pages (and to admins).
  const liveRequests = data.requests.filter(isLive);
  const liveAdverts = data.adverts.filter(isLive);
  const myId = auth.profile?.id;
  const myRequests = data.requests.filter((request) => request.posterId === myId);
  const myAdverts = data.adverts.filter((advert) => advert.posterId === myId);
  const marketListings = market.listings.filter(isOnMarket);
  const myListings = market.listings.filter((listing) => listing.sellerId === myId);
  const shopProducts = shop.products.filter((product) => product.published);
  const basketCount = shop.basket.reduce((sum, line) => sum + line.quantity, 0);

  // The browser tab says where you are, with unread chats first, e.g. "(2) Job Adverts | JobDrop".
  const focusedAdvert = page === 'jobs-dashboard' && advertTarget ? liveAdverts.find((advert) => advert.id === advertTarget) : undefined;
  const openListing = page === 'market' && listingTarget ? marketListings.find((listing) => listing.id === listingTarget) : undefined;
  const shownProfile = page === 'profile' ? members.profileOf(profileTarget) : null;
  const openBuildProduct =
    page === 'build-ready' && buildProductTarget ? buildProducts.products.find((product) => product.id === buildProductTarget && product.published) : undefined;
  const pageTitle =
    page === 'home'
      ? sections.isPublic('market')
        ? !fees.loaded || fees.fee('listing').free
          ? HOME_TITLE_MARKET_FREE
          : HOME_TITLE_MARKET
        : sections.isPublic('quick')
          ? HOME_TITLE
          : HOME_TITLE_WITHOUT_QUICK_JOBS
      : focusedAdvert
        ? `${focusedAdvert.title} at ${focusedAdvert.employer} | JobDrop`
        : openListing
          ? `${openListing.title} | JobDrop Marketplace`
          : openBuildProduct
            ? `${openBuildProduct.title} | JobDrop Build`
            : shownProfile
            ? `${displayName(shownProfile)} | JobDrop`
            : `${PAGE_TITLES[page]} | JobDrop`;
  useEffect(() => {
    document.title = chats.unreadCount > 0 ? `(${chats.unreadCount}) ${pageTitle}` : pageTitle;
  }, [chats.unreadCount, pageTitle]);

  const renderPage = () => {
    if (!auth.ready || data.loading) {
      return (
        <p className="flex items-center justify-center gap-2 py-24 text-sm text-ink-500 dark:text-ink-400">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading…
        </p>
      );
    }

    if (data.loadError) {
      return (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-500/30 dark:bg-red-500/10">
          <AlertTriangle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" />
          <h1 className="mt-3 text-lg font-bold text-ink-900 dark:text-white">JobDrop couldn't load the jobs</h1>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-600 dark:text-ink-300">
            Check your internet connection and try again. If this keeps happening, the database may not be set up yet ({data.loadError}).
          </p>
          <button type="button" onClick={data.reload} className={cx(primaryButtonClass, 'mt-5 px-5 py-2.5 text-sm')}>
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
        </div>
      );
    }

    switch (page) {
      case 'local-post':
        return (
          <div className="space-y-6">
            <PageHeader eyebrow="Quick Jobs" title="Post a Quick Job" description={POSTING_DESCRIPTION} />
            <RulesCard title={POSTING_RULES_TITLE} subtitle="Please read these before you post" rules={POSTING_RULES} defaultOpen />
            <div className={cx(cardClass, 'p-5 sm:p-7')}>
              <PostRequestForm onSubmit={postRequest} />
            </div>
          </div>
        );

      case 'my-quick-jobs':
        return (
          <MyQuickJobs
            requests={myRequests}
            highlightId={myPostHighlight}
            onRenew={data.renewRequest}
            onUpdate={data.updateRequest}
            onRemove={removeRequest}
            onShowOnBoard={canOpen('local-board') ? showOnBoard : undefined}
          />
        );

      case 'my-adverts':
        return (
          <MyAdverts
            adverts={myAdverts}
            applications={data.applications}
            highlightId={myPostHighlight}
            onPay={(id) => (fees.fee('advert').free ? data.publishAdvertFree(id) : startCheckout('advert', id))}
            onUseBundle={(id) => publishWithBundle('advert', id)}
            onUpdate={data.updateAdvert}
            onRemove={data.removeAdvert}
            onViewDashboard={() => navigateFromMenu('jobs-dashboard')}
          />
        );

      case 'local-board':
        return (
          <RequestsBoard
            key={boardTrade}
            initialTrade={boardTrade}
            requests={liveRequests}
            workers={data.workers}
            conversations={chats.conversations}
            highlightId={highlightId}
            onPickUp={pickUpJob}
            onOpenChat={openChat}
            onRemoveRequest={(id) => runAction(removeRequest(id))}
            onReport={openReport}
            onAddWorker={data.addWorker}
          />
        );

      case 'jobs-dashboard':
      case 'jobs-advertise':
        return (
          <JobAdverts
            key={jobSearch}
            initialSearch={jobSearch}
            adverts={liveAdverts}
            view={page === 'jobs-dashboard' ? 'dashboard' : 'advertise'}
            onViewChange={(view) => setRequestedPage(view === 'dashboard' ? 'jobs-dashboard' : 'jobs-advertise')}
            onAddAdvert={postAdvert}
            onRemoveAdvert={(id) => runAction(data.removeAdvert(id))}
            onApply={data.addApplication}
            onReport={openReport}
            focusId={page === 'jobs-dashboard' ? advertTarget : null}
            onFocus={(id) => {
              openAdvert(id);
              if (id === null) setJobSearch('');
            }}
          />
        );

      case 'market':
        return (
          <MarketPage
            key={marketSearch}
            initialSearch={marketSearch}
            listings={marketListings}
            loaded={market.loaded}
            notSetUp={market.notSetUp}
            loadError={market.loadError}
            onContact={canOpen('chat') ? contactSeller : undefined}
            getPhone={market.getPhone}
            onRemove={market.removeListing}
            onReport={openReport}
            onManage={() => navigateFromMenu('my-listings')}
            openId={listingTarget}
            onOpen={setListingTarget}
          />
        );

      case 'market-sell':
        return (
          <div className="space-y-6">
            <PageHeader eyebrow="Marketplace" title="Sell an item" description={sellDescription(fees.fee('listing'))} />
            <SaleTag kind="listing" />
            <NoCommissionNote />
            {!market.notSetUp && <BundleOffers kind="listing" back="market-sell" />}
            <RulesCard title={SELL_RULES_TITLE} subtitle="Please read these before you list an item" rules={sellRules(fees.fee('listing').free)} defaultOpen />
            {market.notSetUp ? (
              <p className={cx(cardClass, 'p-5 text-sm text-ink-600 dark:text-ink-300')}>
                The Marketplace is not switched on yet. An admin needs to run supabase/008_marketplace.sql in Supabase.
              </p>
            ) : (
              <div className={cx(cardClass, 'p-5 sm:p-7')}>
                <ListingForm onSubmit={postListing} phone={auth.profile?.phone ?? ''} />
              </div>
            )}
          </div>
        );

      case 'my-listings':
        return (
          <MyListings
            listings={myListings}
            phone={auth.profile?.phone ?? ''}
            highlightId={myPostHighlight}
            notSetUp={market.notSetUp}
            onPay={(id) => (fees.fee('listing').free ? market.publishFree(id) : startCheckout('listing', id))}
            onUseBundle={(id) => publishWithBundle('listing', id)}
            onUpdate={market.updateListing}
            onSetSold={market.setSold}
            onRemove={market.removeListing}
            onViewMarket={() => navigateFromMenu('market')}
          />
        );

      case 'shop':
        return (
          <ShopPage
            products={shopProducts}
            basket={shop.basket}
            loaded={shop.loaded}
            notSetUp={shop.notSetUp}
            loadError={shop.loadError}
            onAdd={shop.addToBasket}
            onOpenBasket={() => navigateFromMenu('shop-basket')}
            onManage={auth.profile?.isAdmin ? manageShop : undefined}
          />
        );

      case 'shop-basket':
        return (
          <BasketPage
            products={shop.products}
            basket={shop.basket}
            loaded={shop.loaded}
            onSetQuantity={shop.setBasketQuantity}
            onRemove={shop.removeFromBasket}
            onCheckout={shop.checkout}
            onReload={shop.reload}
            onBrowse={() => navigateFromMenu('shop')}
          />
        );

      case 'my-orders':
        return (
          <MyOrders
            orders={shop.orders.filter((order) => order.userId === myId)}
            loaded={shop.loaded}
            highlightId={myPostHighlight}
            onBrowse={() => navigateFromMenu('shop')}
          />
        );

      case 'build':
        return <BuildPage onContact={() => navigateFromMenu('build-contact')} onNavigate={navigateFromMenu} canOpen={canOpen} />;

      case 'build-ready':
        return (
          <ReadyMadePage
            api={buildProducts}
            openId={buildProductTarget}
            onOpen={(id) => {
              setBuildProductTarget(id);
              window.scrollTo({ top: 0 });
            }}
            onAskChanges={askAboutProduct}
            onContact={() => navigateFromMenu('build-contact')}
            onManage={auth.profile?.isAdmin ? manageBuildProducts : undefined}
          />
        );

      case 'build-offer':
        return <OfferPage offerId={offerTarget} onContact={() => navigateFromMenu('build-contact')} />;

      case 'build-purchases':
        return <MyPurchasesPage onBrowse={() => navigateFromMenu('build-ready')} />;

      case 'build-contact':
        return (
          <BuildContactPage
            product={buildContactProduct}
            onClearProduct={() => setBuildContactProduct(null)}
            onBack={() => {
              if (buildContactProduct) {
                setBuildProductTarget(buildContactProduct.id);
                navigate('build-ready');
              } else navigateFromMenu('build');
            }}
            onOpenPrivacy={() => navigateFromMenu('privacy')}
          />
        );

      case 'chat':
        return (
          <ChatPage
            key={chatTarget ?? 'chats'}
            chats={chats}
            requests={data.requests}
            listings={market.listings}
            initialConversationId={chatTarget}
            onOpenBoard={canOpen('local-board') ? () => navigateFromMenu('local-board') : undefined}
            onOpenMarket={() => navigateFromMenu('market')}
            onReport={openReport}
            onJobChanged={(requestId) => void data.refreshRequest(requestId)}
          />
        );

      case 'workers':
        return (
          <FindWorkers
            profiles={members.profiles}
            loaded={members.loaded}
            notSetUp={members.notSetUp}
            loadError={members.loadError}
            onOpen={openProfile}
            onEditMine={() => navigateFromMenu('my-profile')}
          />
        );

      case 'profile':
        return (
          <ProfilePage
            key={profileTarget ?? 'none'}
            profile={members.profileOf(profileTarget)}
            loaded={members.loaded}
            adverts={canOpen('jobs-dashboard') ? liveAdverts.filter((advert) => advert.posterId === profileTarget) : []}
            backLabel={PROFILE_BACK[profileBack] ?? 'Back'}
            onBack={closeProfile}
            onMessage={canOpen('chat') ? messageMember : undefined}
            onEdit={() => navigateFromMenu('my-profile')}
            onPostJob={canOpen('local-post') ? () => navigateFromMenu('local-post') : undefined}
            onOpenAdvert={(advert) => openAdvert(advert.id)}
            onReport={openReport}
            onSetHidden={members.setHidden}
          />
        );

      case 'my-profile':
        return (
          <MyProfile
            profile={myProfile}
            loaded={members.loaded}
            notSetUp={members.notSetUp}
            onSave={members.saveMyProfile}
            onView={() => auth.profile && openProfile(auth.profile.id)}
          />
        );

      case 'community':
        return <CommunityPage groups={groups} onReport={openReport} />;

      case 'settings':
        return <SettingsPage onReport={() => openReport()} onSignOut={signOut} />;

      case 'admin':
        return (
          <AdminControl
            key={adminJump}
            initialTab={adminTab}
            onTabChange={setAdminTab}
            requests={data.requests.filter(isPaid)}
            adverts={data.adverts.filter(isPaid)}
            workers={data.workers}
            applications={data.applications}
            reports={data.reports}
            reviews={data.reviews}
            shop={shop}
            buildProducts={buildProducts}
            members={members}
            marketListings={market.listings}
            marketLoaded={market.loaded}
            marketNotSetUp={market.notSetUp}
            onUpdateReport={(id, status) => runAction(data.updateReportStatus(id, status))}
            onSetReviewApproved={(id, approved) => runAction(data.setReviewApproved(id, approved))}
            onRemoveReview={(id) => runAction(data.removeReview(id))}
            onRemoveRequest={(id) => runAction(data.removeRequest(id))}
            onRemoveAdvert={(id) => runAction(data.removeAdvert(id))}
            onRemoveWorker={(id) => runAction(data.removeWorker(id))}
            onRemoveListing={(id) => runAction(market.removeListing(id))}
            onReport={openReport}
          />
        );

      case 'terms':
        return <TermsPage />;

      case 'privacy':
        return <PrivacyPage />;

      case 'guide':
        return <GuidePage />;

      case 'home':
        return null; // Rendered full-width below, without the sidebar.
    }
  };

  /** The parts of JobDrop named in the footer, without those the team has hidden. */
  const footerParts = SITE_PARTS.filter((part) => !part.section || sections.isPublic(part.section)).map((part) => part.name);

  const feedback = (
    <>
      {feedbackHiders === 0 && <FeedbackFloatingButton onClick={() => setFeedbackOpen(true)} />}
      {feedbackOpen && (
        <FeedbackDialog
          page={PAGE_TITLES[page] || 'Home page'}
          onClose={() => setFeedbackOpen(false)}
          onOpenPrivacy={() => {
            setFeedbackOpen(false);
            navigateFromMenu('privacy');
          }}
        />
      )}
    </>
  );

  const modals = (
    <>
      {reportTarget !== null && (
        <Suspense fallback={null}>
          <ReportModal targetName={reportTarget} onClose={() => setReportTarget(null)} onSubmit={data.addReport} />
        </Suspense>
      )}
      {auth.authPrompt && (
        <AuthModal
          key={`${auth.authPrompt.mode}-${auth.authPrompt.reason ?? ''}-${auth.authPrompt.role ?? ''}`}
          prompt={auth.authPrompt}
          onClose={auth.closeAuth}
        />
      )}
    </>
  );

  // Returning members should not see the front page (or the staff login) flash before their page.
  if ((!auth.ready && (requestedPage === null || staffGate)) || sectionPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-50 dark:bg-ink-950">
        <Loader2 className="h-6 w-6 animate-spin text-accent-600 dark:text-accent-400" aria-label="Loading JobDrop" />
      </div>
    );
  }

  if (staffGate) {
    return (
      <>
        <Suspense fallback={<PageLoading fullScreen />}>
          <StaffLogin onLeave={() => navigateFromMenu('home')} onSignOut={() => signOutTo('admin')} />
        </Suspense>
        {modals}
      </>
    );
  }

  const profileLinks = { profileOf: members.profileOf, open: openProfile };

  if (page === 'home') {
    return (
      <SiteSectionsContext.Provider value={sections}>
      <PostingFeesContext.Provider value={fees}>
      <ProfileLinksContext.Provider value={profileLinks}>
      <div className="min-h-screen bg-ink-50 text-ink-900 antialiased dark:bg-ink-950 dark:text-ink-100">
        <HomePage
          requests={liveRequests}
          adverts={liveAdverts}
          listings={marketListings}
          loading={!auth.ready || data.loading}
          onNavigate={navigateFromMenu}
          onOpenTrade={openTrade}
          onSearchJobs={searchJobs}
          onSearchMarket={searchMarket}
        />
        {feedback}
        {modals}
      </div>
      </ProfileLinksContext.Provider>
      </PostingFeesContext.Provider>
      </SiteSectionsContext.Provider>
    );
  }

  return (
    <SiteSectionsContext.Provider value={sections}>
    <PostingFeesContext.Provider value={fees}>
    <ProfileLinksContext.Provider value={profileLinks}>
    <FeedbackButtonContext.Provider value={changeFeedbackHiders}>
    <div className="app-backdrop min-h-screen bg-ink-50 text-ink-900 antialiased transition-colors dark:bg-ink-950 dark:text-ink-100">
      <AppSidebar
        page={page}
        counts={{
          requests: liveRequests.length,
          adverts: liveAdverts.length,
          listings: marketListings.length,
          products: shopProducts.length,
          basket: basketCount,
          unread: chats.unreadCount,
          groups: groups.unreadTotal,
        }}
        mobileOpen={mobileMenuOpen}
        onNavigate={navigateFromMenu}
        onMobileToggle={() => setMobileMenuOpen((open) => !open)}
        onMobileClose={() => setMobileMenuOpen(false)}
        onSignOut={signOut}
      />

      <div className="min-w-0 lg:pl-64 print:pl-0">
        <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
          {auth.profileError && <Banner tone="amber" message={auth.profileError} />}
          {notice && <Banner tone="red" message={notice} onDismiss={() => setNotice('')} />}
          {info && <Banner tone={info.tone} message={info.message} onDismiss={() => setInfo(null)} />}
          {profileUnfinished && !profileReminderClosed && page !== 'my-profile' && (
            <Banner
              tone="amber"
              message="Finish your profile so people on JobDrop can see who they're dealing with. It only takes a minute."
              action={{ label: 'Finish my profile', onClick: () => navigateFromMenu('my-profile') }}
              onDismiss={() => setProfileReminderClosed(true)}
            />
          )}
          <PageLoadBoundary resetKey={page}>
            <Suspense fallback={<PageLoading />}>{renderPage()}</Suspense>
          </PageLoadBoundary>
        </main>
        <footer className="border-t border-ink-200 pb-20 pt-6 text-center text-xs text-ink-400 transition-colors dark:border-ink-800 dark:text-ink-500 print:hidden">
          <button type="button" onClick={() => navigateFromMenu('home')} className="hover:text-accent-700 dark:hover:text-accent-400">
            JobDrop
          </button>{' '}
          {footerParts.length > 0 && <> · {joinWithAnd(footerParts)}</>} ·{' '}
          <button type="button" onClick={() => navigateFromMenu('guide')} className="underline-offset-2 hover:text-accent-700 hover:underline dark:hover:text-accent-400">
            Quick guide
          </button>
          {' · '}
          <button type="button" onClick={() => navigateFromMenu('terms')} className="underline-offset-2 hover:text-accent-700 hover:underline dark:hover:text-accent-400">
            Terms and Conditions
          </button>
          {' · '}
          <button type="button" onClick={() => navigateFromMenu('privacy')} className="underline-offset-2 hover:text-accent-700 hover:underline dark:hover:text-accent-400">
            Privacy Policy
          </button>
          {' · '}
          <button type="button" onClick={() => setFeedbackOpen(true)} className="underline-offset-2 hover:text-accent-700 hover:underline dark:hover:text-accent-400">
            Send feedback
          </button>
        </footer>
      </div>

      {feedback}
      {modals}
    </div>
    </FeedbackButtonContext.Provider>
    </ProfileLinksContext.Provider>
    </PostingFeesContext.Provider>
    </SiteSectionsContext.Provider>
  );
}

const BANNER_TONES: Record<InfoMessage['tone'], string> = {
  red: 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300',
  amber: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
};

function Banner({ tone, message, action, onDismiss }: { tone: InfoMessage['tone']; message: string; action?: { label: string; onClick: () => void }; onDismiss?: () => void }) {
  const Icon = tone === 'green' ? CheckCircle2 : AlertTriangle;
  return (
    <div
      role={tone === 'red' ? 'alert' : 'status'}
      className={cx('mb-6 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium', BANNER_TONES[tone])}
    >
      <span className="flex items-start gap-2">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          {message}
          {action && (
            <>
              {' '}
              <button type="button" onClick={action.onClick} className="font-bold underline underline-offset-2 hover:no-underline">
                {action.label}
              </button>
            </>
          )}
        </span>
      </span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="rounded p-0.5 hover:bg-black/5 dark:hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
