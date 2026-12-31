import { usePostingFees } from '@/features/fees/postingFees';
import { cx } from '@/lib/utils';
import { TERMS_SECTIONS, type TermsBlock, type TermsItem, type TermsPart, type TermsSection } from './terms';

interface Props {
  /** Makes the section ids unique when the terms appear twice on screen (page and sign-up window). */
  idPrefix: string;
  /** Which document to show: the Terms and Conditions unless another is given (e.g. the Privacy Policy). */
  sections?: TermsSection[];
  className?: string;
}

/** A legal document (the Terms and Conditions by default) with a clickable list of contents. */
export default function TermsDocument({ idPrefix, sections = TERMS_SECTIONS, className }: Props) {
  const sectionId = (number: string) => `${idPrefix}-${number.replace('.', '-')}`;
  const jumpTo = (number: string) => document.getElementById(sectionId(number))?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className={cx('space-y-10', className)}>
      <nav aria-label="Contents" className="rounded-xl bg-ink-50 p-4 dark:bg-ink-800/60 sm:p-5">
        <p className="eyebrow text-ink-500 dark:text-ink-400">Contents</p>
        <ol className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {sections.map((section) => (
            <li key={section.number}>
              <button
                type="button"
                onClick={() => jumpTo(section.number)}
                className="text-left text-sm text-ink-700 transition hover:text-accent-700 dark:text-ink-300 dark:hover:text-accent-400"
              >
                <span className="mr-1.5 font-semibold tabular-nums text-accent-700 dark:text-accent-400">{section.number}.</span>
                {section.title}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {sections.map((section) => (
        <section key={section.number} id={sectionId(section.number)} className="scroll-mt-4 space-y-4">
          <h2 className="font-display text-xl font-semibold text-ink-900 dark:text-white sm:text-2xl">
            {section.number}. {section.title}
          </h2>
          <Blocks blocks={section.blocks} />
          {section.parts?.map((part) => <Part key={part.number} part={part} id={sectionId(part.number)} />)}
        </section>
      ))}
    </div>
  );
}

function Part({ part, id }: { part: TermsPart; id: string }) {
  return (
    <div id={id} className="scroll-mt-4 space-y-3 pt-2">
      <h3 className="text-base font-bold text-ink-900 dark:text-white">
        <span className="mr-2 tabular-nums text-accent-700 dark:text-accent-400">{part.number}</span>
        {part.title}
      </h3>
      <Blocks blocks={part.blocks} />
    </div>
  );
}

/**
 * Puts the normal posting fees, as the team set them in Admin Control → Payments → Posting fees, where
 * the Terms say {advert} and {listing}.
 */
function usePriceFiller(): (text: string) => string {
  const fees = usePostingFees();
  const prices = { advert: fees.fee('advert').regularPrice, listing: fees.fee('listing').regularPrice };
  return (text) => text.replace(/\{(advert|listing)\}/g, (_match, kind: 'advert' | 'listing') => prices[kind]);
}

function Blocks({ blocks }: { blocks: TermsBlock[] }) {
  const fill = usePriceFiller();
  return (
    <>
      {blocks.map((block, index) =>
        block.kind === 'p' ? (
          <p key={index} className="text-sm leading-relaxed text-ink-700 dark:text-ink-300">
            {fill(block.text)}
          </p>
        ) : block.kind === 'table' ? (
          <div key={index} className="overflow-x-auto rounded-xl border border-ink-200 dark:border-ink-700">
            <table className="w-full min-w-[28rem] text-left text-sm">
              <thead className="bg-ink-50 dark:bg-ink-800/60">
                <tr>
                  {block.headers.map((header) => (
                    <th key={header} scope="col" className="px-4 py-2.5 font-semibold text-ink-900 dark:text-white">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-200 dark:divide-ink-700">
                {block.rows.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, cellIndex) =>
                      cellIndex === 0 ? (
                        <th key={cellIndex} scope="row" className="px-4 py-2.5 font-semibold text-ink-900 dark:text-white">
                          {cell}
                        </th>
                      ) : (
                        <td key={cellIndex} className="px-4 py-2.5 text-ink-700 dark:text-ink-300">
                          {fill(cell)}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul key={index} className="space-y-1.5 pl-1">
            {block.items.map((item) => (
              <li key={typeof item === 'string' ? item : item.label} className="flex gap-3 text-sm leading-relaxed text-ink-700 dark:text-ink-300">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-600 dark:bg-accent-400" />
                <Item item={item} />
              </li>
            ))}
          </ul>
        ),
      )}
    </>
  );
}

function Item({ item }: { item: TermsItem }) {
  if (typeof item === 'string') return <span>{item}</span>;
  return (
    <span>
      <strong className="font-semibold text-ink-900 dark:text-white">{item.label}:</strong>{' '}
      {item.href ? (
        <a href={item.href} className="font-medium text-accent-700 underline-offset-2 hover:underline dark:text-accent-400">
          {item.text}
        </a>
      ) : (
        item.text
      )}
    </span>
  );
}
