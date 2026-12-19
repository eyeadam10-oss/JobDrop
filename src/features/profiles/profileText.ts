import { TRADE_STYLES, TRADES } from '@/constants';
import type { MemberProfile, Trade } from '@/types';

/** True for a trade from JobDrop's list (profiles keep trades as plain text). */
export const isTrade = (value: string): value is Trade => (TRADES as string[]).includes(value);

/** The trade's emoji, or a toolbox for one not on the list. */
export const tradeIcon = (trade: string) => (isTrade(trade) ? TRADE_STYLES[trade].icon : '🧰');

/** The trade's badge colours, or plain grey for one not on the list. */
export const tradeBadgeClass = (trade: string) =>
  isTrade(trade) ? TRADE_STYLES[trade].badge : 'bg-ink-100 text-ink-700 ring-ink-200 dark:bg-ink-800 dark:text-ink-300 dark:ring-ink-700';

/** The name a profile goes by: the business name for a business, otherwise the member's name. */
export const displayName = (profile: MemberProfile) => (profile.isBusiness && profile.businessName ? profile.businessName : profile.name);

/** "Maria" from "Maria Lopez". */
export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** What kind of member this is, as shown on their profile. */
export function roleText(profile: MemberProfile): string {
  if (profile.role === 'staff') return 'JobDrop team';
  if (profile.role === 'worker') return 'Worker / Job seeker';
  return profile.isBusiness ? 'Business / Employer' : 'Customer';
}

/** "Travels up to 10 miles", or '' if the worker didn't say. */
export function travelText(miles: number | null): string {
  if (miles === null) return '';
  if (miles === 0) return 'Works locally only';
  return `Travels up to ${miles} ${miles === 1 ? 'mile' : 'miles'}`;
}

/** "On JobDrop since March 2026". */
export const memberSinceText = (isoTime: string) =>
  `On JobDrop since ${new Date(isoTime).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`;

/** "3 quick jobs agreed on JobDrop". */
export const jobsAgreedText = (jobs: number) => `${jobs} quick ${jobs === 1 ? 'job' : 'jobs'} agreed on JobDrop`;

/** Choices for "How far will you travel?"; null means not saying. */
export const TRAVEL_CHOICES: (number | null)[] = [null, 0, 2, 5, 10, 15, 20, 30, 50, 100];

/** Lengths the database allows (supabase/013_member_profiles.sql). */
export const PROFILE_LIMITS = { headline: 80, about: 1500, area: 60, businessName: 80 } as const;

export const FIND_WORKERS_DESCRIPTION =
  'Local workers who show their JobDrop profile. See their trades, area and photos of their work, then message them or post a quick job.';

export const PROFILE_RULES_TITLE = 'Profile rules';

export const PROFILE_RULES = [
  'Logged-in members can see your profile. Workers and businesses can also tick "Show my profile to everyone": then anyone can see it, even without an account. Untick it at any time.',
  "Don't put phone numbers, email addresses or links in your profile. People message you through JobDrop Chat; share your number there when you're ready.",
  'Use your real name and business name, and only show photos you took or may use. Leave out faces, house numbers and number plates unless you have permission.',
  'Only offer work you are qualified to do. Some work needs registration by law, for example gas work needs Gas Safe registration.',
  'Keep it honest: no made-up qualifications, reviews or prices. The JobDrop team can hide profiles that break these rules.',
];
