import { ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass } from '@/components/ui/styles';
import { cx } from '@/lib/utils';
import { PRIVACY_LAST_UPDATED, PRIVACY_SECTIONS } from './privacy';
import TermsDocument from './TermsDocument';

/** The Privacy Policy page, at /privacy. Open to everyone. */
export default function PrivacyPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Legal"
        eyebrowIcon={<ShieldCheck className="h-5 w-5" />}
        title="Privacy Policy"
        description={`How JobDrop collects, uses and protects your personal data. Last updated: ${PRIVACY_LAST_UPDATED} · Applies to: United Kingdom`}
      />
      <div className={cx(cardClass, 'p-5 sm:p-8')}>
        <TermsDocument idPrefix="privacy-page" sections={PRIVACY_SECTIONS} />
      </div>
    </div>
  );
}
