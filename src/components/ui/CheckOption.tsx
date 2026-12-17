import type { ReactNode } from 'react';
import { cx } from '@/lib/utils';

interface CheckOptionProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  icon?: ReactNode;
}

/** A checkbox in a bordered tile that is highlighted when checked. */
export function CheckOption({ checked, onChange, label, description, icon }: CheckOptionProps) {
  return (
    <label
      className={cx(
        'flex cursor-pointer gap-3 rounded-xl border p-3 transition',
        description ? 'items-start' : 'items-center',
        checked
          ? 'border-accent-500 bg-accent-50 dark:border-accent-400 dark:bg-accent-500/10'
          : 'border-ink-200 bg-ink-50 dark:border-ink-700 dark:bg-ink-800',
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className={cx('h-4 w-4 accent-accent-600', description && 'mt-0.5')}
      />
      <span>
        <span className="flex items-center gap-2 text-sm font-semibold text-ink-900 dark:text-white">
          {icon}
          {label}
        </span>
        {description && <span className="mt-0.5 block text-xs text-ink-500 dark:text-ink-400">{description}</span>}
      </span>
    </label>
  );
}
