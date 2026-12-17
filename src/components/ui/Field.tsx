import type { ReactNode } from 'react';
import { cx } from '@/lib/utils';

interface FieldProps {
  label: string;
  icon?: ReactNode;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  /**
   * Use for a group of buttons such as pills. A <label> around buttons would
   * forward clicks on the label text to the first button.
   */
  group?: boolean;
  children: ReactNode;
}

/** A form field: label, control and an optional inline error. */
export function Field({ label, icon, required, hint, error, className, group = false, children }: FieldProps) {
  const content = (
    <>
      <span className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200">
        {icon}
        {label}
        {required && <span className="text-red-500">*</span>}
        {hint && <span className="font-normal text-slate-400">({hint})</span>}
      </span>
      {children}
      {error && <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
    </>
  );

  return group ? (
    <div role="group" aria-label={label} className={cx('block', className)}>
      {content}
    </div>
  ) : (
    <label className={cx('block', className)}>{content}</label>
  );
}

/** An error message for the form as a whole. */
export function FormError({ message, className }: { message: string; className?: string }) {
  if (!message) return null;
  return <p className={cx('text-sm font-medium text-red-600 dark:text-red-400', className)}>{message}</p>;
}
