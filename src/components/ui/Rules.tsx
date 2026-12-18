import type { ReactNode } from 'react';
import { ChevronDown, ScrollText } from 'lucide-react';
import { cx } from '@/lib/utils';

/** A numbered list of rules. */
export function RulesList({ rules, className }: { rules: string[]; className?: string }) {
  return (
    <ol className={cx('space-y-2.5', className)}>
      {rules.map((rule, index) => (
        <li key={rule} className="flex gap-3 text-sm leading-relaxed text-ink-700 dark:text-ink-300">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-500/15 text-[11px] font-bold text-accent-700 dark:text-accent-400">
            {index + 1}
          </span>
          <span>{rule}</span>
        </li>
      ))}
    </ol>
  );
}

interface RulesCardProps {
  title: string;
  /** Short line under the title, e.g. who the rules are for. */
  subtitle?: string;
  rules: string[];
  defaultOpen?: boolean;
}

/** Rules in a card that opens and closes when its header is clicked. */
export function RulesCard({ title, subtitle, rules, defaultOpen = false }: RulesCardProps) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-2xl border border-ink-200 bg-white shadow-sm transition-colors dark:border-ink-800 dark:bg-ink-900"
    >
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl px-5 py-4 transition hover:bg-ink-50 dark:hover:bg-ink-800/60 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-500/15 text-accent-700 dark:text-accent-400">
          <ScrollText className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-ink-900 dark:text-white">{title}</span>
          <span className="block text-xs text-ink-500 dark:text-ink-400">
            {subtitle ?? `${rules.length} rules`}
            <span className="group-open:hidden"> · tap to read</span>
          </span>
        </span>
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-400 transition-transform duration-200 group-open:rotate-180 dark:text-ink-500" />
      </summary>
      <div className="border-t border-ink-100 px-5 py-5 dark:border-ink-800 sm:px-6">
        <RulesList rules={rules} />
      </div>
    </details>
  );
}

/** Rules in a fixed-height box that scrolls, for use inside dialogs and side panels. */
export function RulesBox({ title, rules }: { title: string; rules: string[] }) {
  return (
    <section aria-label={title} className="rounded-xl border border-ink-200 dark:border-ink-700">
      <h3 className="flex items-center gap-2 border-b border-ink-200 px-4 py-3 text-sm font-bold text-ink-900 dark:border-ink-700 dark:text-white">
        <ScrollText className="h-4 w-4 text-accent-700 dark:text-accent-400" /> {title}
        <span className="ml-auto text-xs font-normal text-ink-500 dark:text-ink-400">Scroll to read all {rules.length}</span>
      </h3>
      <div className="max-h-52 overflow-y-auto px-4 py-3" tabIndex={0} aria-label={`${title}, scrollable`}>
        <RulesList rules={rules} />
      </div>
    </section>
  );
}

interface AgreeCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  children: ReactNode;
}

/** The "I have read and agree" box people must tick before they continue. */
export function AgreeCheckbox({ checked, onChange, error, children }: AgreeCheckboxProps) {
  return (
    <div>
      <label
        className={cx(
          'flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm font-medium transition',
          checked
            ? 'border-accent-500 bg-accent-50 text-ink-900 dark:border-accent-400 dark:bg-accent-500/10 dark:text-white'
            : error
              ? 'border-red-400 bg-red-50 text-ink-800 dark:border-red-500/60 dark:bg-red-500/10 dark:text-ink-200'
              : 'border-ink-200 bg-ink-50 text-ink-800 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-200',
        )}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={error ? true : undefined}
          className="mt-0.5 h-4 w-4 shrink-0 accent-accent-600"
        />
        <span>{children}</span>
      </label>
      {error && !checked && <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
