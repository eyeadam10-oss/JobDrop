import { useState } from 'react';
import { CalendarPlus, EyeOff, Globe2, ToggleLeft } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { SITE_SECTIONS, useSiteSections, type SiteSection } from '@/features/sections/siteSections';
import { cx, errorMessage, timeAgo } from '@/lib/utils';
import { EmptyHub } from './AdminHubs';

/** Admin Control → Staff → Site sections: show each part of the site to everyone, or keep it for the team only (e.g. while it is being fixed). */
export function SiteSectionsHub() {
  const api = useSiteSections();
  const [busy, setBusy] = useState<SiteSection | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  if (api.notSetUp) {
    return <EmptyHub icon={ToggleLeft} text="The switches aren't set up in the database yet, so everything is shown. Run supabase/020_site_sections.sql in Supabase." />;
  }
  if (!api.loaded) return <p className="text-sm text-ink-500 dark:text-ink-400">Loading the switches…</p>;

  const change = async (section: SiteSection, visible: boolean) => {
    setBusy(section);
    setError('');
    setDone('');
    try {
      const extended = await api.setVisible(section, visible);
      if (section === 'jobs' && visible) {
        setDone(
          extended === 0
            ? 'Job Adverts is shown again. No paid adverts were live while it was hidden, so no end dates changed.'
            : `Job Adverts is shown again. ${extended === 1 ? '1 paid advert gets' : `${extended} paid adverts get`} the hidden time added to its end date.`,
        );
      }
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-ink-600 dark:text-ink-300">
        Hide a part while you fix something in it, then show it again. A hidden part leaves the menu, the front page and Google for everyone
        else. You and the rest of the team still see it in the menu, marked <span className="font-semibold">Hidden</span>, and can use it as
        normal. Nothing posted there is deleted, and people can still open what they posted or bought from the links in their emails. Visitors
        see a change the next time they open JobDrop. My profile and Settings always stay open.
      </p>
      <FormError message={error} />
      {done && (
        <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100">
          <CalendarPlus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {done}
        </p>
      )}
      <ul className="space-y-3">
        {SITE_SECTIONS.map((section) => {
          const state = api.sections[section.id];
          const shown = state.visible;
          const labelId = `site-section-${section.id}`;
          return (
            <li
              key={section.id}
              className={cx(
                'flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:p-5',
                shown ? 'border-emerald-200 dark:border-emerald-500/30' : 'border-ink-200 bg-ink-50 dark:border-ink-700 dark:bg-ink-950/40',
              )}
            >
              <div className="min-w-0 flex-1">
                <p id={labelId} className="flex items-center gap-2 font-bold text-ink-900 dark:text-white">
                  {shown ? (
                    <Globe2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <EyeOff className="h-4 w-4 text-ink-400" aria-hidden="true" />
                  )}
                  {section.name}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-ink-400">{section.includes}</p>
                {section.note && <p className="mt-1 text-sm leading-relaxed text-ink-500 dark:text-ink-400">{section.note}</p>}
                <p className={cx('mt-2 text-xs font-semibold', shown ? 'text-emerald-700 dark:text-emerald-400' : 'text-ink-500 dark:text-ink-400')}>
                  {shown ? 'Shown to everyone' : 'Hidden: only the JobDrop team sees it'}
                  {state.updatedAt && ` · changed ${timeAgo(state.updatedAt)}`}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={shown}
                aria-labelledby={labelId}
                disabled={busy !== null}
                onClick={() => void change(section.id, !shown)}
                className="flex shrink-0 items-center gap-3 self-start rounded-full text-sm font-semibold text-ink-700 disabled:opacity-60 sm:self-center dark:text-ink-200"
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    'relative inline-flex h-7 w-12 items-center rounded-full transition',
                    shown ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-ink-300 dark:bg-ink-600',
                  )}
                >
                  <span className={cx('inline-block h-5 w-5 rounded-full bg-white shadow transition', shown ? 'translate-x-6' : 'translate-x-1')} />
                </span>
                <span className="w-24 text-left">{busy === section.id ? 'Saving…' : shown ? 'Shown' : 'Hidden'}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
