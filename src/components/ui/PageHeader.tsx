import type { ReactNode } from 'react';

interface PageHeaderProps {
  eyebrow: string;
  eyebrowIcon?: ReactNode;
  title: string;
  description?: string;
  /** Buttons shown to the right of the title on wider screens. */
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, eyebrowIcon, title, description, actions }: PageHeaderProps) {
  return (
    <section className="flex animate-fade-up flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="eyebrow flex items-center gap-2 text-accent-700 dark:text-accent-400 [&_svg]:h-3.5 [&_svg]:w-3.5">
          {eyebrowIcon}
          {eyebrow}
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-900 dark:text-white sm:text-4xl">{title}</h1>
        {description && <p className="mt-1.5 text-sm text-ink-600 dark:text-ink-400">{description}</p>}
      </div>
      {actions}
    </section>
  );
}
