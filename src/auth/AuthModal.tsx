import { lazy, Suspense, useState, type FormEvent } from 'react';
import { LogIn, UserPlus, X } from 'lucide-react';
import { Field, FormError } from '@/components/ui/Field';
import { AgreeCheckbox } from '@/components/ui/Rules';
import { inputClass, primaryButtonClass } from '@/components/ui/styles';
import { PRIVACY_PATH, ROLE_DESCRIPTIONS, ROLE_DESCRIPTIONS_WITHOUT_QUICK_JOBS, ROLE_LABELS } from '@/constants';
import { TERMS_VERSION } from '@/features/legal/termsVersion';
import { useSiteSections } from '@/features/sections/siteSections';
import { cx, errorMessage } from '@/lib/utils';
import type { Role } from '@/types';
import { useAuth, type AuthPrompt, type AuthMode } from './authContext';
import { MEMBER_MIN_PASSWORD } from './codeHelpers';
import { ForgotPasswordLink } from './codeParts';
import EmailCodeForm from './EmailCodeForm';
import ResetPasswordForm from './ResetPasswordForm';

// The full Terms load only when someone opens them.
const TermsDialog = lazy(() => import('@/features/legal/TermsDialog'));

const ROLES: Role[] = ['customer', 'worker'];

/** Log in / create account window. */
export default function AuthModal({ prompt, onClose }: { prompt: AuthPrompt; onClose: () => void }) {
  const [mode, setMode] = useState<AuthMode>(prompt.mode);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Log in' : 'Create an account'}
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white shadow-2xl dark:bg-ink-900 sm:rounded-2xl">
        <div className="flex items-start justify-between border-b border-ink-200 px-5 py-4 dark:border-ink-800 sm:px-6">
          <div>
            <p className="text-sm font-semibold text-accent-700 dark:text-accent-400">JobDrop account</p>
            <h2 className="mt-1 text-lg font-bold text-ink-900 dark:text-white">{mode === 'login' ? 'Log in' : 'Create an account'}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 py-6 sm:px-6">
          {prompt.reason && (
            <p className="mb-5 rounded-xl bg-accent-50 px-4 py-3 text-sm font-medium text-accent-800 dark:bg-accent-500/10 dark:text-accent-300">{prompt.reason}</p>
          )}

          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-ink-100 p-1 dark:bg-ink-800" role="tablist">
            {(['login', 'signup'] as const).map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={mode === option}
                onClick={() => setMode(option)}
                className={cx(
                  'rounded-lg px-3 py-2 text-sm font-semibold transition',
                  mode === option ? 'bg-white text-ink-900 shadow-sm dark:bg-ink-900 dark:text-white' : 'text-ink-600 hover:text-ink-900 dark:text-ink-400 dark:hover:text-white',
                )}
              >
                {option === 'login' ? 'Log in' : 'Create account'}
              </button>
            ))}
          </div>

          {mode === 'login' ? <LoginForm onDone={onClose} /> : <SignUpForm initialRole={prompt.role ?? null} onDone={onClose} />}
        </div>
      </div>
    </div>
  );
}

function LoginForm({ onDone }: { onDone: () => void }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [resetting, setResetting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const { needsConfirmation } = await signIn(email.trim(), password);
      if (needsConfirmation) {
        setUnverifiedEmail(email.trim());
        setSubmitting(false);
      } else {
        onDone();
      }
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  if (unverifiedEmail) {
    return (
      <EmailCodeForm
        email={unverifiedEmail}
        justSent={false}
        message="Your email isn't verified yet. Enter the code we sent to"
        onVerified={onDone}
        onBack={() => setUnverifiedEmail('')}
        backLabel="Back to log in"
      />
    );
  }

  if (resetting) {
    return <ResetPasswordForm initialEmail={email.trim()} minPassword={MEMBER_MIN_PASSWORD} emailLabel="Email" onDone={onDone} onBack={() => setResetting(false)} />;
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label="Email">
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className={inputClass} />
      </Field>
      <Field label="Password">
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" className={inputClass} />
      </Field>
      <div className="-mt-1 text-right">
        <ForgotPasswordLink onClick={() => setResetting(true)} />
      </div>
      <FormError message={error} />
      <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
        <LogIn className="h-4 w-4" /> {submitting ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  );
}

function SignUpForm({ initialRole, onDone }: { initialRole: Role | null; onDone: () => void }) {
  const { signUp } = useAuth();
  const [role, setRole] = useState<Role | null>(initialRole);
  // While Quick Jobs is hidden (Admin Control → Site sections), the account types are described without it.
  const roleDescriptions = useSiteSections().isPublic('quick') ? ROLE_DESCRIPTIONS : ROLE_DESCRIPTIONS_WITHOUT_QUICK_JOBS;
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmEmailSentTo, setConfirmEmailSentTo] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState('');
  const [showTerms, setShowTerms] = useState(false);

  const validationError = (): string => {
    if (!role) return 'Choose how you will use JobDrop.';
    if (!fullName.trim()) return 'Add your full name.';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Add a valid email address.';
    if (phone.replace(/\D/g, '').length < 7) return 'Add a phone number so people you work with can call you.';
    if (password.length < MEMBER_MIN_PASSWORD) return `Use a password of at least ${MEMBER_MIN_PASSWORD} characters.`;
    return '';
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = validationError();
    setError(message);
    setTermsError(acceptedTerms ? '' : 'Please tick the box to confirm you have read and understood the Terms and Conditions.');
    if (message || !role || !acceptedTerms) return;

    setSubmitting(true);
    try {
      const { needsConfirmation } = await signUp({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
        termsVersion: TERMS_VERSION,
      });
      if (needsConfirmation) {
        setConfirmEmailSentTo(email.trim());
        setSubmitting(false);
      } else {
        onDone();
      }
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  if (confirmEmailSentTo) {
    return (
      <EmailCodeForm
        email={confirmEmailSentTo}
        justSent
        onVerified={onDone}
        onBack={() => setConfirmEmailSentTo('')}
        backLabel="Use a different email"
      />
    );
  }

  const form = (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field group label="I want to" required>
        <div className="grid gap-2">
          {ROLES.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setRole(option)}
              aria-pressed={role === option}
              className={cx(
                'rounded-xl border p-3 text-left transition',
                role === option
                  ? 'border-accent-500 bg-accent-50 ring-1 ring-accent-500 dark:border-accent-400 dark:bg-accent-500/10 dark:ring-accent-400'
                  : 'border-ink-200 bg-white hover:border-accent-400 dark:border-ink-700 dark:bg-ink-800 dark:hover:border-accent-500',
              )}
            >
              <span className="block text-sm font-bold text-ink-900 dark:text-white">{ROLE_LABELS[option]}</span>
              <span className="mt-0.5 block text-xs text-ink-500 dark:text-ink-400">{roleDescriptions[option]}</span>
            </button>
          ))}
        </div>
      </Field>
      <Field label="Full name" required>
        <input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" placeholder="e.g. Priya Shah" className={inputClass} />
      </Field>
      <Field label="Email" required>
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" className={inputClass} />
      </Field>
      <Field label="Phone number" required>
        <input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" placeholder="e.g. 07700 900123" className={inputClass} />
      </Field>
      <Field label="Password" required hint={`at least ${MEMBER_MIN_PASSWORD} characters`}>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className={inputClass} />
      </Field>
      <AgreeCheckbox checked={acceptedTerms} onChange={setAcceptedTerms} error={termsError}>
        I have read and understood the{' '}
        <button
          type="button"
          onClick={() => setShowTerms(true)}
          className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-800 dark:text-accent-400 dark:hover:text-accent-300"
        >
          Terms and Conditions
        </button>
        .
      </AgreeCheckbox>
      <p className="-mt-1 text-xs leading-relaxed text-ink-500 dark:text-ink-400">
        Our{' '}
        <a
          href={PRIVACY_PATH}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-accent-700 underline underline-offset-2 hover:text-accent-800 dark:text-accent-400 dark:hover:text-accent-300"
        >
          Privacy Policy
        </a>{' '}
        explains how we use and protect your details.
      </p>
      <FormError message={error} />
      <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
        <UserPlus className="h-4 w-4" /> {submitting ? 'Creating account…' : 'Create account'}
      </button>
    </form>
  );

  return (
    <>
      {form}
      {showTerms && (
        <Suspense fallback={null}>
          <TermsDialog onClose={() => setShowTerms(false)} />
        </Suspense>
      )}
    </>
  );
}
