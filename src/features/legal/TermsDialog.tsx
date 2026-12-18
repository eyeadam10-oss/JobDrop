import { useEffect } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { TERMS_PATH } from '@/constants';
import { cx } from '@/lib/utils';
import { TERMS_APPLIES_TO, TERMS_LAST_UPDATED, TERMS_VERSION } from './terms';
import TermsDocument from './TermsDocument';

/** The Terms and Conditions in a window above the sign-up form, so nothing typed there is lost. */
export default function TermsDialog({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Terms and Conditions"
    >
      <div className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:bg-ink-900 sm:rounded-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-ink-200 px-5 py-4 dark:border-ink-800 sm:px-7">
          <div>
            <p className="eyebrow text-accent-700 dark:text-accent-400">JobDrop</p>
            <h2 className="mt-1 text-lg font-bold text-ink-900 dark:text-white">Terms and Conditions</h2>
            <p className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">
              Last updated: {TERMS_LAST_UPDATED} · Version: {TERMS_VERSION} · Applies to: {TERMS_APPLIES_TO}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-7">
          <TermsDocument idPrefix="terms-dialog" />
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-ink-200 px-5 py-4 dark:border-ink-800 sm:flex-row sm:justify-between sm:px-7">
          <a href={TERMS_PATH} target="_blank" rel="noreferrer" className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm')}>
            <ExternalLink className="h-4 w-4" /> Open in a new tab
          </a>
          <button type="button" onClick={onClose} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
            Back to sign up
          </button>
        </div>
      </div>
    </div>
  );
}
