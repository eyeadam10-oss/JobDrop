import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, KeyRound, LogIn, LogOut, ShieldCheck, UserPlus } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { ForgotPasswordLink } from '@/auth/codeParts';
import EmailCodeForm from '@/auth/EmailCodeForm';
import ResetPasswordForm from '@/auth/ResetPasswordForm';
import { Field, FormError } from '@/components/ui/Field';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import { ThemePicker } from '@/theme/ThemePicker';

/** Longer than the 6 characters customers need: staff accounts can see and change everything. */
const STAFF_MIN_PASSWORD = 10;

type Tab = 'login' | 'invite';

interface Props {
  onLeave: () => void;
  onSignOut: () => void;
}

/** The staff entrance to Admin Control, at /admin. Team members log in with their work email. */
export default function StaffLogin({ onLeave, onSignOut }: Props) {
  const { signedIn, profile } = useAuth();
  const [tab, setTab] = useState<Tab>('login');

  return (
    <div className="app-backdrop flex min-h-screen flex-col bg-ink-50 text-ink-900 dark:bg-ink-950 dark:text-ink-100">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <button type="button" onClick={onLeave} className="inline-flex items-center gap-2 text-sm font-semibold text-ink-600 hover:text-ink-900 dark:text-ink-300 dark:hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Back to JobDrop
        </button>
        <ThemePicker />
      </header>

      <main className="flex flex-1 items-start justify-center px-4 pb-16 pt-6 sm:pt-12">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-8 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-500/15 text-accent-700 ring-1 ring-accent-500/30 dark:text-accent-400">
              <ShieldCheck className="h-7 w-7" />
            </span>
            <p className="eyebrow mt-5 text-accent-700 dark:text-accent-400">JobDrop · Staff</p>
            <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-ink-900 dark:text-white">Admin Control</h1>
            <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">For the JobDrop team. Log in with your work email.</p>
          </div>

          <div className="rounded-3xl border border-ink-200 bg-white p-6 shadow-xl shadow-ink-900/5 dark:border-ink-800 dark:bg-ink-900 dark:shadow-black/30 sm:p-8">
            {signedIn ? (
              <NotStaff email={profile?.email ?? ''} onSignOut={onSignOut} onLeave={onLeave} />
            ) : (
              <>
                <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-ink-100 p-1 dark:bg-ink-800" role="tablist" aria-label="Staff access">
                  <TabButton active={tab === 'login'} onClick={() => setTab('login')}>
                    Log in
                  </TabButton>
                  <TabButton active={tab === 'invite'} onClick={() => setTab('invite')}>
                    I have an invite
                  </TabButton>
                </div>
                {tab === 'login' ? <StaffLoginForm /> : <StaffInviteForm onGoToLogin={() => setTab('login')} />}
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cx(
        'rounded-lg px-3 py-2 text-sm font-semibold transition',
        active ? 'bg-white text-ink-900 shadow-sm dark:bg-ink-950 dark:text-white' : 'text-ink-600 hover:text-ink-900 dark:text-ink-400 dark:hover:text-white',
      )}
    >
      {children}
    </button>
  );
}

function StaffLoginForm() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [resetting, setResetting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) return setError('Enter your work email and password.');
    setSubmitting(true);
    setError('');
    try {
      // Once the account loads, App shows Admin Control, or the "not a staff account" message.
      const { needsConfirmation } = await signIn(email.trim(), password);
      if (needsConfirmation) {
        // Staff are verified by their invite; this only happens for a member account that isn't verified yet.
        setUnverifiedEmail(email.trim());
        setSubmitting(false);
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
        message="This email isn't verified yet. Enter the code we sent to"
        onVerified={() => undefined}
        onBack={() => setUnverifiedEmail('')}
        backLabel="Back to log in"
      />
    );
  }

  if (resetting) {
    // Once the new password is saved the person is logged in, and App opens Admin Control.
    return (
      <ResetPasswordForm
        initialEmail={email.trim()}
        minPassword={STAFF_MIN_PASSWORD}
        emailLabel="Work email"
        onDone={() => undefined}
        onBack={() => setResetting(false)}
      />
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label="Work email">
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" className={inputClass} />
      </Field>
      <Field label="Password">
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" className={inputClass} />
      </Field>
      <div className="-mt-1 text-right">
        <ForgotPasswordLink onClick={() => setResetting(true)} />
      </div>
      <FormError message={error} />
      <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
        <LogIn className="h-4 w-4" /> {submitting ? 'Logging in…' : 'Log in to Admin Control'}
      </button>
    </form>
  );
}

function StaffInviteForm({ onGoToLogin }: { onGoToLogin: () => void }) {
  const { signUp, signIn } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const validate = () => {
    if (!fullName.trim()) return 'Enter your full name.';
    if (!email.trim().includes('@')) return 'Enter the work email your invite was sent for.';
    if (code.replace(/[^a-z0-9]/gi, '').length !== 16) return 'Enter the 16-character invite code, e.g. 7F3A-91C2-B04E-11D0.';
    if (password.length < STAFF_MIN_PASSWORD) return `Use a password of at least ${STAFF_MIN_PASSWORD} characters.`;
    if (password !== confirm) return 'The two passwords do not match.';
    return '';
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = validate();
    if (message) return setError(message);
    setSubmitting(true);
    setError('');
    try {
      const result = await signUp({ fullName: fullName.trim(), email: email.trim(), phone: '', password, role: 'staff', inviteCode: code });
      // The invite verifies a staff email, so the new account is normally logged in straight away
      // and App opens Admin Control. If Supabase still held back the login, log in with the password;
      // only if that is refused too does the code screen appear.
      if (result.needsConfirmation) {
        const login = await signIn(email.trim(), password);
        if (login.needsConfirmation) {
          setNeedsConfirmation(true);
          setSubmitting(false);
        }
      }
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  if (needsConfirmation) {
    return <EmailCodeForm email={email.trim()} justSent onVerified={() => undefined} onBack={onGoToLogin} backLabel="Back to log in" />;
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="rounded-xl bg-accent-50 px-4 py-3 text-xs leading-relaxed text-accent-900 dark:bg-accent-500/10 dark:text-accent-200">
        Use the work email and the one-time code from your invite, then choose your own password.
      </p>
      <Field label="Full name">
        <input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" className={inputClass} />
      </Field>
      <Field label="Work email">
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" className={inputClass} />
      </Field>
      <Field label="Invite code" icon={<KeyRound className="h-4 w-4 text-ink-400" />}>
        <input
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          autoComplete="one-time-code"
          spellCheck={false}
          className={cx(inputClass, 'font-mono tracking-wider')}
        />
      </Field>
      <Field label="Choose a password" hint={`at least ${STAFF_MIN_PASSWORD} characters`}>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className={inputClass} />
      </Field>
      <Field label="Repeat the password">
        <input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" className={inputClass} />
      </Field>
      <FormError message={error} />
      <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
        <UserPlus className="h-4 w-4" /> {submitting ? 'Creating your account…' : 'Create staff account'}
      </button>
    </form>
  );
}

/** Logged in, but with a customer or worker account rather than a staff one. */
function NotStaff({ email, onSignOut, onLeave }: { email: string; onSignOut: () => void; onLeave: () => void }) {
  return (
    <div className="space-y-5 text-center">
      <p className="text-sm leading-relaxed text-ink-600 dark:text-ink-300">
        You are logged in{email && (
          <>
            {' '}as <strong className="text-ink-900 dark:text-white">{email}</strong>
          </>
        )}
        , which is not a staff account. Log out, then log in with your work email.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <button type="button" onClick={onSignOut} className={cx(primaryButtonClass, 'px-5 py-2.5 text-sm')}>
          <LogOut className="h-4 w-4" /> Log out
        </button>
        <button type="button" onClick={onLeave} className={cx(secondaryButtonClass, 'px-5 py-2.5 text-sm')}>
          Back to JobDrop
        </button>
      </div>
    </div>
  );
}
