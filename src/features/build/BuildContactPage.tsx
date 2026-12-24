import { useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Hammer, Loader2, Send, X } from 'lucide-react';
import { CheckOption } from '@/components/ui/CheckOption';
import { Field, FormError } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { cardClass, inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { useAuth } from '@/auth/authContext';
import { cx } from '@/lib/utils';
import type { BuildNeed, BuildProduct, BuildRequestForm } from '@/types';
import { BUILD_EMAIL, BUILD_FORM_LIMITS as LIMITS, BUILD_NEEDS, submitBuildRequest } from './buildOptions';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = Partial<Record<'name' | 'email' | 'message', string>>;

interface Props {
  onBack: () => void;
  onOpenPrivacy: () => void;
  /** The ready-made product they want changes to, if they came from one. */
  product?: BuildProduct | null;
  onClearProduct?: () => void;
}

/** JobDrop Build: the form to message the team. Anyone can send it, logged in or not. */
export default function BuildContactPage({ onBack, onOpenPrivacy, product = null, onClearProduct }: Props) {
  const { profile } = useAuth();
  const blankForm = (): BuildRequestForm => ({
    name: profile?.fullName ?? '',
    business: '',
    email: profile?.email ?? '',
    phone: profile?.phone ?? '',
    website: '',
    needs: product ? [product.category] : [],
    message: '',
    productId: product?.id ?? null,
  });
  const [form, setForm] = useState<BuildRequestForm>(blankForm);
  // A box people never see. Robots that fill in every box fill this one in too.
  const [trap, setTrap] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState('');
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const set = <K extends keyof BuildRequestForm>(key: K, value: BuildRequestForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (key in errors) setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const toggleNeed = (need: BuildNeed, on: boolean) =>
    set('needs', on ? [...form.needs, need] : form.needs.filter((item) => item !== need));

  const check = (): Errors => {
    const found: Errors = {};
    if (!form.name.trim()) found.name = 'Please tell us your name.';
    if (!form.email.trim()) found.email = 'Please give an email address so we can reply.';
    else if (!EMAIL_PATTERN.test(form.email.trim())) found.email = 'This should look like name@example.com.';
    if (form.message.trim().length < LIMITS.messageMin) found.message = 'Please tell us a little about what you need (at least 10 characters).';
    return found;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    const found = check();
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length > 0) return;
    setSending(true);
    try {
      await submitBuildRequest(form, trap);
      setSentTo(form.name.trim().split(/\s+/)[0] ?? '');
      window.scrollTo({ top: 0 });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Your message could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const header = (
    <PageHeader
      eyebrow="JobDrop Build"
      eyebrowIcon={<Hammer />}
      title="Message the team"
      description="Tell us about your business and what you would like built. We will get in touch to ask for any details we need, then send you a free quote."
    />
  );

  if (sentTo !== null) {
    return (
      <div className="space-y-6">
        {header}
        <div className={cx(cardClass, 'p-6 sm:p-8')} role="status">
          <p className="flex items-center gap-2 font-display text-2xl font-semibold text-ink-900 dark:text-white">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" /> Thank you{sentTo ? `, ${sentTo}` : ''}
          </p>
          <p className="mt-3 leading-relaxed text-ink-700 dark:text-ink-300">
            Your message is with the JobDrop team. We will get in touch by email or phone to ask about your business and what you need,
            and then send you a free quote.
          </p>
          <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">
            Anything to add? Email us at{' '}
            <a href={`mailto:${BUILD_EMAIL}`} className="font-semibold text-accent-700 hover:underline dark:text-accent-400">
              {BUILD_EMAIL}
            </a>
            .
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" onClick={onBack} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm')}>
              <ArrowLeft className="h-4 w-4" /> Back to JobDrop Build
            </button>
            <button
              type="button"
              onClick={() => {
                setForm(blankForm());
                setSentTo(null);
              }}
              className={cx(secondaryButtonClass, 'px-4 py-2.5 text-sm')}
            >
              Send another message
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {header}

      <form onSubmit={handleSubmit} noValidate className={cx(cardClass, 'relative space-y-6 p-5 sm:p-7')}>
        {product && form.productId === product.id && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-accent-300 bg-accent-50 p-3 dark:border-accent-500/40 dark:bg-accent-500/10">
            <p className="text-sm text-ink-700 dark:text-ink-200">
              About our ready-made product <strong className="font-semibold text-ink-900 dark:text-white">{product.title}</strong>. Tell us what you would like
              changed, added or taken off, and we will send you a price for your business.
            </p>
            <button
              type="button"
              onClick={() => {
                set('productId', null);
                onClearProduct?.();
              }}
              aria-label="Not about this product"
              className="rounded-md p-1 text-ink-500 hover:bg-white/60 dark:text-ink-400 dark:hover:bg-ink-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Your name" required error={errors.name}>
            <input
              value={form.name}
              onChange={(event) => set('name', event.target.value)}
              maxLength={LIMITS.name}
              autoComplete="name"
              className={inputClass}
            />
          </Field>
          <Field label="Business name" hint="if you have one">
            <input
              value={form.business}
              onChange={(event) => set('business', event.target.value)}
              maxLength={LIMITS.business}
              autoComplete="organization"
              className={inputClass}
            />
          </Field>
          <Field label="Email" required error={errors.email}>
            <input
              type="email"
              value={form.email}
              onChange={(event) => set('email', event.target.value)}
              maxLength={LIMITS.email}
              autoComplete="email"
              inputMode="email"
              className={inputClass}
            />
          </Field>
          <Field label="Phone" hint="optional">
            <input
              type="tel"
              value={form.phone}
              onChange={(event) => set('phone', event.target.value)}
              maxLength={LIMITS.phone}
              autoComplete="tel"
              className={inputClass}
            />
          </Field>
          <Field label="Your website now" hint="if you have one" className="sm:col-span-2">
            <input
              value={form.website}
              onChange={(event) => set('website', event.target.value)}
              maxLength={LIMITS.website}
              autoComplete="url"
              placeholder="e.g. www.yourbusiness.co.uk or a Facebook page"
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="What would you like?" hint="tick any that fit" group>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {BUILD_NEEDS.map((need) => (
              <CheckOption
                key={need.id}
                checked={form.needs.includes(need.id)}
                onChange={(on) => toggleNeed(need.id, on)}
                label={need.label}
                icon={<need.icon className="h-4 w-4 text-accent-700 dark:text-accent-400" />}
              />
            ))}
          </div>
        </Field>

        <Field label="Your message" required error={errors.message}>
          <textarea
            value={form.message}
            onChange={(event) => set('message', event.target.value)}
            maxLength={LIMITS.message}
            rows={7}
            placeholder="What does your business do? What would you like the website or tool to do, and who will use it? Is there a date you need it by?"
            className={cx(inputClass, 'resize-y')}
          />
          <span className="mt-1 block text-right text-xs text-ink-400">
            {form.message.length} / {LIMITS.message}
          </span>
        </Field>

        {/* Hidden from people (and from screen readers); only robots fill it in. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label>
            Fax number
            <input tabIndex={-1} autoComplete="off" value={trap} onChange={(event) => setTrap(event.target.value)} name="company_fax" />
          </label>
        </div>

        <p className="text-xs leading-relaxed text-ink-500 dark:text-ink-400">
          We use these details only to reply to you about your request and to send you a quote. See our{' '}
          <button type="button" onClick={onOpenPrivacy} className="font-semibold text-accent-700 hover:underline dark:text-accent-400">
            Privacy Policy
          </button>
          .
        </p>

        <FormError message={formError} />

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={sending} className={cx(primaryButtonClass, 'px-5 py-3 text-sm disabled:opacity-60')}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {sending ? 'Sending…' : 'Send to the JobDrop team'}
          </button>
          <button type="button" onClick={onBack} className={cx(secondaryButtonClass, 'px-4 py-3 text-sm')}>
            Back
          </button>
        </div>
      </form>
    </div>
  );
}
