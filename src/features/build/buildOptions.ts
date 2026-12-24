// JobDrop Build: websites and tools JobDrop makes for businesses. Anyone can send the team a
// message about what they need (worker/index.ts, POST /api/build-request); the team replies
// with questions and then a free quote.
import {
  CalendarClock,
  CalendarDays,
  FileSpreadsheet,
  Globe,
  Package,
  ShoppingCart,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { BuildNeed, BuildRequestForm, BuildStatus } from '@/types';

export const BUILD_DESCRIPTION =
  'Websites, tools and spreadsheets made for your business: HR, rotas, stock, bookings and more. Tell us what you need and we will come back to you with questions and a free quote.';

export const READY_MADE_DESCRIPTION =
  'Tools and spreadsheets we have already built. Buy one as it is, or tell us what to change and we will give you a price for your business.';

/** Where JobDrop Build messages also go, for anyone who would rather email. */
export const BUILD_EMAIL = 'jobdrop.work@gmail.com';

/** The things a business can ask for. Keep in step with NEED_LABELS in worker/buildEmail.ts and the database check. */
export const BUILD_NEEDS: { id: BuildNeed; label: string; description: string; icon: LucideIcon }[] = [
  {
    id: 'website',
    label: 'A website',
    description: 'A website for your business that works on phones, with your services, photos and a way for customers to contact you.',
    icon: Globe,
  },
  {
    id: 'hr',
    label: 'HR tool',
    description: 'Keep staff details, holidays, sickness and documents in one place, with logins for your team.',
    icon: Users,
  },
  {
    id: 'rota',
    label: 'Rota management',
    description: 'Plan shifts, share the rota with your staff and see who is working when.',
    icon: CalendarDays,
  },
  {
    id: 'inventory',
    label: 'Inventory / stock management',
    description: 'Know what you have in stock, where it is and when to order more.',
    icon: Package,
  },
  {
    id: 'booking',
    label: 'Bookings and appointments',
    description: 'Let customers book a time with you online, and keep your diary in one place.',
    icon: CalendarClock,
  },
  {
    id: 'shop',
    label: 'Online shop',
    description: 'Sell your products online and take card payments.',
    icon: ShoppingCart,
  },
  {
    id: 'spreadsheet',
    label: 'Spreadsheets',
    description: 'Spreadsheets set up for your business: price lists, job costing, timesheets, stock sheets and more.',
    icon: FileSpreadsheet,
  },
  {
    id: 'other',
    label: 'Something else',
    description: 'Any other tool your business needs. Tell us what it should do.',
    icon: Sparkles,
  },
];

export const BUILD_NEED_LABELS = Object.fromEntries(BUILD_NEEDS.map((need) => [need.id, need.label])) as Record<BuildNeed, string>;

/** Where a request is up to, for Admin Control. */
export const BUILD_STATUSES: { id: BuildStatus; label: string; className: string }[] = [
  { id: 'new', label: 'New', className: 'bg-accent-100 text-accent-800 dark:bg-accent-500/15 dark:text-accent-300' },
  { id: 'contacted', label: 'Contacted', className: 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300' },
  { id: 'quoted', label: 'Quote sent', className: 'bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300' },
  { id: 'in_progress', label: 'Building', className: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
  { id: 'done', label: 'Done', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' },
  { id: 'declined', label: 'Declined', className: 'bg-ink-100 text-ink-600 dark:bg-ink-800 dark:text-ink-300' },
];

export const BUILD_FORM_LIMITS = { name: 80, business: 120, email: 254, phone: 40, website: 200, messageMin: 10, message: 4000 };

/**
 * Sends a message to the JobDrop Build team. If the sender is logged in, their login goes with it
 * so the team can see it came from a JobDrop account. `trap` is a box people never see (see the form).
 */
export async function submitBuildRequest(form: BuildRequestForm, trap: string): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  let response: Response;
  try {
    response = await fetch('/api/build-request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ ...form, productId: form.productId ?? null, company_fax: trap }),
    });
  } catch {
    throw new Error('JobDrop could not be reached. Check your internet connection and try again.');
  }
  const result = (await response.json().catch(() => null)) as { status?: string; error?: string } | null;
  if (!response.ok || result?.status !== 'sent') {
    throw new Error(result?.error || `Your message could not be sent right now. Please try again in a minute, or email ${BUILD_EMAIL}.`);
  }
}
