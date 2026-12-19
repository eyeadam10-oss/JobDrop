import { useState } from 'react';
import { cx } from '@/lib/utils';
import type { MemberProfile } from '@/types';
import { profilePhotoUrl } from './profilePhotos';
import { displayName, tradeBadgeClass, tradeIcon } from './profileText';

/** "Maria Lopez" → "ML". */
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

const SIZES = {
  md: 'h-14 w-14 text-base',
  lg: 'h-24 w-24 text-2xl sm:h-28 sm:w-28',
} as const;

/** The member's profile photo (a business's logo), or their initials if there isn't one (or it can't load). */
export function ProfilePhoto({ profile, size = 'md', className }: { profile: MemberProfile; size?: keyof typeof SIZES; className?: string }) {
  const [failed, setFailed] = useState(false);
  const name = displayName(profile);
  // Logos are often wide, so a business's picture sits in a rounded square instead of a circle.
  const base = cx('shrink-0 ring-2 ring-white dark:ring-ink-900', profile.isBusiness ? 'rounded-2xl' : 'rounded-full', SIZES[size], className);

  if (profile.photoPath && !failed) {
    return (
      <img
        src={profilePhotoUrl(profile.photoPath)}
        alt={profile.isBusiness ? `${name} logo` : `Photo of ${name}`}
        onError={() => setFailed(true)}
        className={cx(base, profile.isBusiness ? 'bg-white object-contain p-1' : 'object-cover')}
      />
    );
  }
  return (
    <span aria-hidden className={cx(base, 'inline-flex items-center justify-center bg-accent-100 font-bold text-accent-800 dark:bg-accent-500/15 dark:text-accent-300')}>
      {initials(name)}
    </span>
  );
}

/** A trade with its emoji, in its colours. */
export function TradeChip({ trade, size = 'md' }: { trade: string; size?: 'sm' | 'md' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full font-semibold ring-1',
        size === 'sm' ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs',
        tradeBadgeClass(trade),
      )}
    >
      <span aria-hidden>{tradeIcon(trade)}</span> {trade}
    </span>
  );
}
