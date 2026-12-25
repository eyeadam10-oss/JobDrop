// Parts of the site the JobDrop team can hide until there are customers for them
// (supabase/020_site_sections.sql). A hidden part is left out of the menu, the front page and
// the sitemap for everyone except the team, who still see and use it (marked "Hidden" in the menu).
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { NOT_SET_UP_CODES } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { Page } from '@/types';

export type SiteSection = 'quick' | 'build';

/** The switches in Admin Control → Staff → Site sections. */
export const SITE_SECTIONS: { id: SiteSection; name: string; includes: string }[] = [
  {
    id: 'quick',
    name: 'Quick Jobs and Find a worker',
    includes: 'The Quick Jobs dashboard, Post a Quick Job, My Quick Jobs and Find a worker, with their parts of the front page.',
  },
  {
    id: 'build',
    name: 'JobDrop Build',
    includes: 'What we build, Ready-made products and Message the team, with the JobDrop Build card on the front page.',
  },
];

/**
 * The pages that close for visitors while their part is hidden. Pages someone is sent to by a link
 * of their own (My Quick Jobs from an email, My purchases and a personal price from JobDrop Build)
 * stay open, so nobody loses a quick job or a product they already have; they leave the menu with the rest.
 */
const SECTION_PAGES: Record<SiteSection, readonly Page[]> = {
  quick: ['local-board', 'local-post', 'workers'],
  build: ['build', 'build-ready', 'build-contact'],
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
  /** Admin only: shows a part to everyone, or hides it again. Throws a message to show if it fails. */
  setVisible: (section: SiteSection, visible: boolean) => Promise<void>;
}

const CACHE_KEY = 'jobdrop.site-sections';
const ALL_SHOWN: Record<SiteSection, SiteSectionState> = { quick: { visible: true, updatedAt: null }, build: { visible: true, updatedAt: null } };
/** Until the switches are read (first visit only), both parts stay hidden, so a hidden part never flashes up. */
const ALL_HIDDEN: Record<SiteSection, SiteSectionState> = { quick: { visible: false, updatedAt: null }, build: { visible: false, updatedAt: null } };

function readCache(): Record<SiteSection, SiteSectionState> | null {
  try {
    const saved = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? 'null') as Partial<Record<SiteSection, boolean>> | null;
    if (!saved || typeof saved !== 'object') return null;
    return { quick: { visible: saved.quick === true, updatedAt: null }, build: { visible: saved.build === true, updatedAt: null } };
  } catch {
    return null;
  }
}

function writeCache(sections: Record<SiteSection, SiteSectionState>): void {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ quick: sections.quick.visible, build: sections.build.visible }));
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
  const [sections, setSections] = useState<Record<SiteSection, SiteSectionState>>(() => readCache() ?? ALL_HIDDEN);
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
          // Any other failure keeps the saved copy (or keeps both parts hidden) until the next visit.
        } else {
          // A part without a row is shown, as the table's default says.
          const next: Record<SiteSection, SiteSectionState> = { ...ALL_SHOWN };
          for (const row of (data ?? []) as SiteSectionRow[]) {
            if (row.id === 'quick' || row.id === 'build') next[row.id] = { visible: row.visible, updatedAt: row.updated_at };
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
    const { error } = await supabase.rpc('set_site_section', { p_section: section, p_visible: visible });
    if (error) {
      if (NOT_SET_UP_CODES.has(error.code)) throw new Error('The switches are not set up yet: run supabase/020_site_sections.sql in Supabase first.');
      throw new Error(error.message);
    }
    setSections((current) => {
      const next = { ...current, [section]: { visible, updatedAt: new Date().toISOString() } };
      writeCache(next);
      return next;
    });
  }, []);

  const isPublic = useCallback((section: SiteSection) => sections[section].visible, [sections]);

  return { isPublic, sections, loaded, notSetUp, setVisible };
}

export const SiteSectionsContext = createContext<SiteSectionsApi>({
  isPublic: () => true,
  sections: ALL_SHOWN,
  loaded: true,
  notSetUp: false,
  setVisible: async () => undefined,
});

/** The site's on/off switches, from App.tsx. */
export const useSiteSections = () => useContext(SiteSectionsContext);
