// The visit counter: one visit per browser session, as a daily total and under the kind of
// place it came from (see supabase/022_visit_sources.sql). Robots and the JobDrop team's own
// phones and computers are not counted, so the numbers show real visitors.

import { STORAGE_KEYS } from '@/constants';
import { NOT_SET_UP_CODES } from '@/lib/db';
import { supabase } from '@/lib/supabase';

export type VisitSource = 'search' | 'facebook' | 'instagram' | 'tiktok' | 'other' | 'direct';

/** In the order Admin Control lists them. */
export const VISIT_SOURCES: { id: VisitSource; label: string; hint?: string }[] = [
  { id: 'search', label: 'Google or another search engine' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'other', label: 'Another website' },
  { id: 'direct', label: 'Direct', hint: 'typed the address, a bookmark, or a link in an app like WhatsApp' },
];

/** Opening any JobDrop page with this in the address marks that browser as a team device. */
export const TEAM_DEVICE_PARAM = 'team-device';

// Search engines' own sites only (not e.g. mail.google.com, which is an email link).
const SEARCH_ENGINE_HOST =
  /^(www\.)?(google\.[a-z.]+|bing\.com|duckduckgo\.com|ecosia\.org|baidu\.com|startpage\.com|qwant\.com|yandex\.[a-z.]+)$|(^|\.)search\.(yahoo|brave)\.com$/;

// Crawlers, link previews and automatic test browsers. "\bbot\b" catches other "…bot" names
// without matching phone models like CUBOT.
const ROBOT_AGENT =
  /googlebot|google-inspectiontool|adsbot|mediapartners|bingbot|yandexbot|duckduckbot|baiduspider|applebot|ahrefsbot|semrushbot|mj12bot|petalbot|bytespider|gptbot|claudebot|ccbot|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|telegrambot|headlesschrome|lighthouse|crawler|spider|\bbot\b/i;

export function isRobot(): boolean {
  return navigator.webdriver === true || ROBOT_AGENT.test(navigator.userAgent);
}

export function isTeamDevice(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEYS.teamDevice) === '1';
  } catch {
    return false;
  }
}

/** Marks this browser as the team's: its visits stop being counted, even when logged out. */
export function markTeamDevice(): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.teamDevice, '1');
  } catch {
    // No local storage: nothing to remember it in.
  }
}

let teamLinkUsed = false;

/**
 * If this page was opened with the team-device link, marks the browser and tidies the address.
 * Runs before the visit is counted, so that visit isn't counted either.
 */
export function takeTeamDeviceLink(): void {
  const params = new URLSearchParams(window.location.search);
  if (!params.has(TEAM_DEVICE_PARAM)) return;
  markTeamDevice();
  teamLinkUsed = true;
  params.delete(TEAM_DEVICE_PARAM);
  const query = params.toString();
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
}

/** True when this page was opened with the team-device link, so the page can confirm it. */
export const wasTeamDeviceLinkUsed = () => teamLinkUsed;

function sourceFromCampaign(params: URLSearchParams): VisitSource | null {
  const tag = (params.get('utm_source') ?? '').toLowerCase();
  if (/google|bing|duckduckgo|yahoo|ecosia/.test(tag)) return 'search';
  if (/instagram|^ig$/.test(tag)) return 'instagram';
  if (/facebook|^fb$/.test(tag)) return 'facebook';
  if (/tiktok/.test(tag)) return 'tiktok';
  return null;
}

/** The kind of place this visit came from. Only the kind is sent, never the address. */
export function visitSource(): VisitSource {
  const params = new URLSearchParams(window.location.search);
  const referrer = document.referrer.toLowerCase();

  // Links opened inside these apps' own browsers, which name the app but often send no website.
  const agent = navigator.userAgent;
  if (/Instagram/i.test(agent)) return 'instagram';
  if (/FBAN|FBAV|FB_IAB|FBIOS/.test(agent)) return 'facebook';
  if (/musical_ly|BytedanceWebview|TikTok/i.test(agent)) return 'tiktok';

  // Apps on Android give their app name instead of a website.
  if (referrer.startsWith('android-app://')) {
    if (referrer.includes('googlequicksearchbox')) return 'search';
    if (referrer.includes('com.instagram')) return 'instagram';
    if (referrer.includes('com.facebook')) return 'facebook';
    if (referrer.includes('musically') || referrer.includes('tiktok')) return 'tiktok';
    return 'other';
  }

  let host = '';
  try {
    host = referrer ? new URL(referrer).hostname.replace(/\.$/, '') : '';
  } catch {
    host = '';
  }
  const isOrEndsWith = (domain: string) => host === domain || host.endsWith(`.${domain}`);

  if (host && !isOrEndsWith(window.location.hostname) && !isOrEndsWith('jobdrop.work')) {
    if (SEARCH_ENGINE_HOST.test(host)) return 'search';
    if (isOrEndsWith('instagram.com')) return 'instagram';
    if (isOrEndsWith('facebook.com') || isOrEndsWith('fb.com') || isOrEndsWith('fb.me') || isOrEndsWith('messenger.com')) return 'facebook';
    if (isOrEndsWith('tiktok.com')) return 'tiktok';
    return sourceFromCampaign(params) ?? 'other';
  }

  // No website given (or our own): tags that sites add to their links can still say where it came from.
  const tagged = sourceFromCampaign(params);
  if (tagged) return tagged;
  if (params.has('fbclid')) return 'facebook'; // Facebook adds this to links it sends people to.
  if (params.has('gclid')) return 'search';
  if (params.has('ttclid')) return 'tiktok';
  return 'direct';
}

/** Counts this visit once per browser session, unless it comes from a robot or a team device. */
export function recordVisitOnce(): void {
  if (isRobot() || isTeamDevice()) return;
  try {
    if (window.sessionStorage.getItem(STORAGE_KEYS.visitRecorded)) return;
    window.sessionStorage.setItem(STORAGE_KEYS.visitRecorded, '1');
  } catch {
    return; // No session storage: skip rather than count the same person on every page load.
  }
  // The request only runs once it is awaited or .then()'d. Failures are ignored: a missed visit is harmless.
  supabase.rpc('record_visit_from', { p_source: visitSource() }).then(
    ({ error }) => {
      // Until supabase/022_visit_sources.sql is run, count it the old way.
      if (error && NOT_SET_UP_CODES.has(error.code)) {
        supabase.rpc('record_visit').then(
          () => undefined,
          () => undefined,
        );
      }
    },
    () => undefined,
  );
}
