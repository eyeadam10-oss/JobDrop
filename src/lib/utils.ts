/** Joins class names, skipping empty values. */
export function cx(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/** A random id. crypto.randomUUID only exists on https and localhost, hence the fallback. */
export function randomId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** A readable message from anything that was thrown. */
export function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Something went wrong. Please try again.';
}

/** `plural(1, 'advert')` → "1 advert", `plural(3, 'advert')` → "3 adverts". */
export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

/** ["a", "b", "c"] → "a, b or c". */
export function joinWithOr(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;
}

/** "a, b and c" */
export function joinWithAnd(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export function scrollToTop(): void {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
}

export function scrollToId(id: string): void {
  document.getElementById(id)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
}

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

const fullNumber = new Intl.NumberFormat('en-GB');
const compactNumber = new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 });

/** 1284 → "1,284"; 12_900 → "12.9K". In full under 10,000, compact above. */
export function formatCount(value: number): string {
  return Math.abs(value) < 10_000 ? fullNumber.format(Math.round(value)) : compactNumber.format(value);
}

/** 50 → "£50", 49.5 → "£49.50". */
export function formatPrice(amount: number): string {
  const whole = Number.isInteger(amount);
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(amount);
}

/**
 * Reads a price typed into a form: "" → null, "45" or "£45.50" → a number.
 * Returns NaN when the text is not a usable price.
 */
export function parsePrice(text: string): number | null {
  const cleaned = text.replace(/[£,\s]/g, '');
  if (!cleaned) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return Number.NaN;
  return Number(cleaned);
}

/** "2026-12-17" → "17 Dec". */
export function formatDay(isoDay: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }): string {
  const date = new Date(`${isoDay.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? isoDay : date.toLocaleDateString('en-GB', options);
}

/** A timestamp as "5 min ago", "3 h ago", "2 days ago" or a date. */
export function timeAgo(isoTime: string): string {
  const minutes = Math.round((Date.now() - new Date(isoTime).getTime()) / 60_000);
  if (!Number.isFinite(minutes)) return '';
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDay(isoTime);
}
