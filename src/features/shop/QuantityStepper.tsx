import { Minus, Plus } from 'lucide-react';
import { cx } from '@/lib/utils';

interface Props {
  value: number;
  /** The most that can be chosen (at least 1). */
  max: number;
  onChange: (value: number) => void;
  /** What is being counted, for screen readers, e.g. the product's name. */
  label: string;
  size?: 'sm' | 'md';
}

/** − 2 + : choose how many of something, between 1 and max. */
export function QuantityStepper({ value, max, onChange, label, size = 'md' }: Props) {
  const top = Math.max(1, max);
  const button = cx(
    'flex items-center justify-center text-ink-600 transition hover:bg-ink-100 hover:text-ink-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-white',
    size === 'sm' ? 'h-8 w-8' : 'h-10 w-10',
  );

  return (
    <div className="inline-flex items-center overflow-hidden rounded-xl border border-ink-300 bg-white dark:border-ink-700 dark:bg-ink-900" role="group" aria-label={`How many: ${label}`}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="One fewer" className={button}>
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={top}
        value={value}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onChange(Math.min(top, Math.max(1, Math.round(next))));
        }}
        aria-label={`Number of ${label}`}
        className={cx(
          'border-x border-ink-200 bg-transparent text-center font-semibold text-ink-900 [appearance:textfield] focus:outline-none dark:border-ink-700 dark:text-white [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
          size === 'sm' ? 'h-8 w-10 text-sm' : 'h-10 w-12',
        )}
      />
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= top} aria-label="One more" className={button}>
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
