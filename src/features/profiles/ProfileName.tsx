import type { ReactNode } from 'react';
import { cx } from '@/lib/utils';
import { useProfileLinks } from './profileContext';

interface Props {
  userId: string | null | undefined;
  /** What to show; the person's name unless given. */
  children: ReactNode;
  className?: string;
}

/** A name that opens the person's profile, or plain text if the visitor can't see their profile. */
export function ProfileName({ userId, children, className }: Props) {
  const { profileOf, open } = useProfileLinks();
  const profile = profileOf(userId);
  if (!profile || !userId) return <span className={className}>{children}</span>;
  return (
    <button
      type="button"
      onClick={(event) => {
        // Names sit inside clickable cards, e.g. a quick job: open the profile only.
        event.stopPropagation();
        open(userId);
      }}
      title={`See ${profile.name}'s profile`}
      className={cx('rounded-sm text-left underline decoration-ink-300 underline-offset-2 transition hover:text-accent-700 hover:decoration-accent-500 dark:decoration-ink-600 dark:hover:text-accent-400', className)}
    >
      {children}
    </button>
  );
}
