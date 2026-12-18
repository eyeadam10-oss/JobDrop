import { ScrollText } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass } from '@/components/ui/styles';
import { cx } from '@/lib/utils';
import { TERMS_APPLIES_TO, TERMS_LAST_UPDATED, TERMS_VERSION } from './terms';
import TermsDocument from './TermsDocument';

/** The Terms and Conditions page, at /terms. Open to everyone. */
export default function TermsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Legal"
        eyebrowIcon={<ScrollText className="h-5 w-5" />}
        title="Terms and Conditions"
        description={`Last updated: ${TERMS_LAST_UPDATED} · Version: ${TERMS_VERSION} · Applies to: ${TERMS_APPLIES_TO}`}
      />
      <div className={cx(cardClass, 'p-5 sm:p-8')}>
        <TermsDocument idPrefix="terms-page" />
      </div>
    </div>
  );
}
