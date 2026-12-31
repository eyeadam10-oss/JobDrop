import type { LucideIcon } from 'lucide-react';
import { canViewPage } from '@/auth/permissions';
import { HOME_ITEM, menuFor } from '@/components/layout/menu';
import { usePostingFees } from '@/features/fees/postingFees';
import { useSiteSections } from '@/features/sections/siteSections';
import { cx } from '@/lib/utils';
import type { Page } from '@/types';
import { asRole, otherRole, ROLE_SHORT_NAMES, SHARED_PAGE_NOTES, type MemberRole, type PageNote } from './guideData';

/**
 * A drawing of the menu an account type sees once logged in, built from the real menu (components/layout/menu.ts),
 * with every section open. Pages only this account type sees are highlighted.
 */
export function RoleMenu({ role }: { role: MemberRole }) {
  const { isPublic } = useSiteSections();
  const menu = menuFor(asRole(role), isPublic, usePostingFees().fee('listing').price);

  const noteFor = (page: Page): PageNote | undefined => {
    if (!canViewPage(page, asRole(otherRole(role)), isPublic)) return { text: `Only ${ROLE_SHORT_NAMES[role]} see this` };
    return SHARED_PAGE_NOTES[role][page];
  };

  return (
    <div className="rounded-2xl border border-ink-200 bg-ink-50 p-3 dark:border-ink-700 dark:bg-ink-950/60">
      <MenuRow label={HOME_ITEM.label} icon={HOME_ITEM.icon} />
      {menu.groups.map((group) => (
        <div key={group.id} className="mt-2">
          <MenuRow label={group.title} icon={group.icon} />
          <ul className="ml-6 border-l border-ink-200 pl-2 dark:border-ink-700">
            {group.items.map((item) => {
              const note = noteFor(item.page);
              const highlight = note !== undefined && !note.quiet;
              return (
                <li
                  key={item.page}
                  className={cx(
                    'my-0.5 flex flex-wrap items-center justify-between gap-x-3 rounded-lg px-2.5 py-1.5',
                    highlight && 'bg-accent-500/10 ring-1 ring-accent-500/50',
                  )}
                >
                  <span>
                    <span className={cx('block text-sm font-semibold', highlight ? 'text-accent-800 dark:text-accent-300' : 'text-ink-800 dark:text-ink-100')}>
                      {item.label}
                    </span>
                    <span className="block text-xs text-ink-500 dark:text-ink-400">{item.hint}</span>
                  </span>
                  {note && (
                    <span className={cx('text-xs', highlight ? 'font-bold text-accent-800 dark:text-accent-300' : 'font-semibold text-ink-500 dark:text-ink-400')}>
                      {note.text}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {menu.systemItems.map((item) => (
        <div key={item.page} className="mt-2">
          <MenuRow label={item.label} icon={item.icon} />
        </div>
      ))}
    </div>
  );
}

function MenuRow({ label, icon: Icon }: { label: string; icon: LucideIcon }) {
  return (
    <p className="flex items-center gap-2 px-2.5 py-1.5 text-sm font-bold text-ink-900 dark:text-white">
      <Icon className="h-4 w-4 text-ink-500 dark:text-ink-400" aria-hidden="true" />
      {label}
    </p>
  );
}
