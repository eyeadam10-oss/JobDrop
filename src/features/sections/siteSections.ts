// Parts of the site the JobDrop team can hide: until there are customers for them, or while something
// in them is being fixed (supabase/020_site_sections.sql, 023_more_site_sections.sql). A hidden part is
// left out of the menu, the front page and the sitemap for everyone except the team, who still see and
// use it (marked "Hidden" in the menu).
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { NOT_SET_UP_CODES } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { Page } from '@/types';

export type SiteSection = 'quick' | 'jobs' | 'market' | 'shop' | 'build' | 'chat' | 'community';

/** The switches in Admin Control → Staff → Site sections, in menu order. */
export const SITE_SECTIONS: { id: SiteSection; name: string; includes: string; note?: string }[] = [
  {
    id: 'quick',
    name: 'Quick Jobs and Find a worker',
    includes: 'The Quick Jobs dashboard, Post a Quick Job, My Quick Jobs and Find a worker, with their parts of the front page.',
  },
  {
    id: 'jobs',
    name: 'Job Adverts',
    includes: 'The Job Adverts dashboard, Advertise a Job and My Adverts, with their parts of the front page.',
    note: 'Paid adverts get the hidden time back: when you show Job Adverts again, each advert that was live ends that much later.',
  },
  {
    id: 'market',
    name: 'Marketplace',
    includes: 'The Market, Sell an item and My Listings, with their parts of the front page.',
  },
  {
    id: 'shop',
    name: 'JobDrop Shop',
    includes: 'The Shop, the Basket and My Orders, with the Shop card on the front page.',
  },
  {
    id: 'build',
    name: 'JobDrop Build',
    includes: 'What we build, Ready-made products and Message the team, with the JobDrop Build card on the front page.',
  },
  {
    id: 'chat',
    name: 'Chat',
    includes: 'Chat, and the buttons that start a chat: message a seller, message a member from their profile.',
  },
  {
    id: 'community',
    name: 'Community',
    includes: 'Community posts and group chats, with their part of the front page.',
  },
];

const SECTION_IDS = SITE_SECTIONS.map((section) => section.id);
const isSiteSection = (id: string): id is SiteSection => (SECTION_IDS as string[]).includes(id);

/**
 * The pages that close for visitors while their part is hidden. Pages someone is sent to by a link
 * of their own (My Quick Jobs, My Adverts, My Listings and My Orders from an email, My purchases and a
 * personal price from JobDrop Build) stay open, so nobody loses something they posted or paid for;
 * they leave the menu with the rest.
 */
const SECTION_PAGES: Record<SiteSection, readonly Page[]> = {
  quick: ['local-board', 'local-post', 'workers'],
  jobs: ['jobs-dashboard', 'jobs-advertise'],
  market: ['market', 'market-sell'],
  shop: ['shop', 'shop-basket'],
  build: ['build', 'build-ready', 'build-contact'],
  chat: ['chat'],
  community: ['community'],
};

/** The part of the site a page closes with, if any. */
export function sectionOfPage(page: Page): SiteSection | null {
  for (const section of SITE_SECTIONS) if (SECTION_PAGES[section.id].includes(page)) return section.id;
  return null;
}

export interface SiteSectionState {
  visible: boolean;
  updatedAt: string | null;
}

export interface SiteSectionsApi {
  /** Whether a part is shown to everyone (not just the team). */
  isPublic: (section: SiteSection) => boolean;
  sections: Record<SiteSection, SiteSectionState>;
  /** False until the switches have been read once (a saved copy is used meanwhile). */
  loaded: boolean;
  /** supabase/020_site_sections.sql has not been run yet: everything is shown. */
  notSetUp: boolean;
  /**
   * Admin only: shows a part to everyone, or hides it again. Resolves to how many job adverts got the
   * hidden time back (0 for everything but showing Job Adverts again). Throws a message to show if it fails.
   */
  setVisible: (section: SiteSection, visible: boolean) => Promise<number>;
}

const CACHE_KEY = 'jobdrop.site-sections';

/** Every part with the same visibility. */
const allSections = (visible: boolean | ((section: SiteSection) => boolean)): Record<SiteSection, SiteSectionState> =>
  Object.fromEntries(SECTION_IDS.map((id) => [id, { visible: typeof visible === 'function' ? visible(id) : visible, updatedAt: null }])) as Record<
    SiteSection,
    SiteSectionState
  >;

const ALL_SHOWN = allSections(true);
/**
 * Until the switches are read (first visit only), each part is taken to be as it usually is: Quick Jobs and
 * JobDrop Build hidden, so they never flash up, and the parts that are normally open shown, so the menu
 * doesn't jump.
 */
const USUAL = allSections((id) => id !== 'quick' && id !== 'build');

function readCache(): Record<SiteSection, SiteSectionState> | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? 'null') as Partial<Record<SiteSection, boolean>> | null;
    if (!saved || typeof saved !== 'object') return null;
    // A copy saved before a part had a switch: that part is taken to be as it usually is.
    return allSections((id) => (typeof saved[id] === 'boolean' ? saved[id] : USUAL[id].visible));
  } catch {
    return null;
  }
}

function writeCache(sections: Record<SiteSection, SiteSectionState>): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(SECTION_IDS.map((id) => [id, sections[id].visible]))));
  } catch {
    // No storage: the switches are simply read again next time.
  }
}

interface SiteSectionRow {
  id: string;
  visible: boolean;
  updated_at: string;
}

/** Reads the switches once when the site opens. App.tsx shares the result through SiteSectionsContext. */
export function useSiteSectionsData(): SiteSectionsApi {
  const [sections, setSections] = useState<Record<SiteSection, SiteSectionState>>(() => readCache() ?? USUAL);
  const [loaded, setLoaded] = useState(false);
  const [notSetUp, setNotSetUp] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from('site_sections')
      .select('id, visible, updated_at')
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          if (NOT_SET_UP_CODES.has(error.code)) {
            setNotSetUp(true);
            setSections(ALL_SHOWN);
          }
          // Any other failure keeps the saved copy (or the usual state) until the next visit.
        } else {
          // A part without a row is shown, as the table's default says.
          const next: Record<SiteSection, SiteSectionState> = { ...ALL_SHOWN };
          for (const row of (data ?? []) as SiteSectionRow[]) {
            if (isSiteSection(row.id)) next[row.id] = { visible: row.visible, updatedAt: row.updated_at };
          }
          setSections(next);
          writeCache(next);
        }
        setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setVisible = useCallback(async (section: SiteSection, visible: boolean) => {
    const { data, error } = await supabase.rpc('set_site_section', { p_section: section, p_visible: visible });
    if (error) {
      if (NOT_SET_UP_CODES.has(error.code)) throw new Error('The switches are not set up yet: run supabase/020_site_sections.sql in Supabase first.');
      throw new Error(error.message);
    }
    setSections((current) => {
      const next = { ...current, [section]: { visible, updatedAt: new Date().toISOString() } };
      writeCache(next);
      return next;
    });
    return typeof data === 'number' ? data : 0;
  }, []);

  const isPublic = useCallback((section: SiteSection) => sections[section].visible, [sections]);

  return { isPublic, sections, loaded, notSetUp, setVisible };
}

export const SiteSectionsContext = createContext<SiteSectionsApi>({
  isPublic: () => true,
  sections: ALL_SHOWN,
  loaded: true,
  notSetUp: false,
  setVisible: async () => 0,
});

/** The site's on/off switches, from App.tsx. */
export const useSiteSections = () => useContext(SiteSectionsContext);
