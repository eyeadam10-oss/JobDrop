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
    <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-teal-700 dark:text-teal-400">
          {eyebrowIcon}
          {eyebrow}
        </p>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{description}</p>}
      </div>
      {actions}
    </section>
  );
}
