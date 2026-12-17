import { useState } from 'react';
import { Flag, Trash2, X } from 'lucide-react';
import { REMOVAL_REASONS } from '@/constants';
import { cx } from '@/lib/utils';

export function ReportButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
    >
      <Flag className="h-3.5 w-3.5" /> Report
    </button>
  );
}

/** "Remove" button that turns into a red "Cancel" while the confirmation panel is open. */
export function RemoveToggleButton({ confirming, onClick, label }: { confirming: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={confirming ? 'Cancel removal' : label}
      aria-expanded={confirming}
      className={cx(
        'inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
        confirming
          ? 'bg-red-600 text-white hover:bg-red-700'
          : 'bg-white text-red-600 ring-1 ring-red-200 hover:bg-red-50 dark:bg-slate-800 dark:text-red-400 dark:ring-red-500/30 dark:hover:bg-red-500/10',
      )}
    >
      {confirming ? <X className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
      {confirming ? 'Cancel' : 'Remove'}
    </button>
  );
}

/**
 * Inline confirmation for removing a post. The reason choice is part of the
 * confirmation step only and is not stored.
 */
export function RemoveConfirmPanel({ question, onConfirm, onCancel }: { question: string; onConfirm: () => void; onCancel: () => void }) {
  const [reason, setReason] = useState(REMOVAL_REASONS[0]);

  return (
    <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-500/30 dark:bg-red-500/10">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-red-700 dark:text-red-300">
        <Flag className="h-4 w-4" /> {question}
      </p>
      <p className="mt-1 text-xs text-red-600/90 dark:text-red-300/80">Pick a reason (optional) and confirm. This cannot be undone.</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {REMOVAL_REASONS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setReason(option)}
            aria-pressed={reason === option}
            className={cx(
              'rounded-full px-3 py-1 text-xs font-medium ring-1 transition',
              reason === option
                ? 'bg-red-600 text-white ring-red-600'
                : 'bg-white text-red-700 ring-red-200 hover:bg-red-100 dark:bg-slate-900 dark:text-red-300 dark:ring-red-500/40 dark:hover:bg-red-500/15',
            )}
          >
            {option}
          </button>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onConfirm} className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-bold text-white transition hover:bg-red-700">
          Confirm Remove
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-600 dark:hover:bg-slate-800"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
