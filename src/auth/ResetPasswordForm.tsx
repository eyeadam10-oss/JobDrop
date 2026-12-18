import { useState, type FormEvent } from 'react';
import { KeyRound, Send } from 'lucide-react';
import { Field, FormError } from '@/components/ui/Field';
import { inputClass, primaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import { useAuth } from './authContext';
import { MIN_CODE_DIGITS, useCooldown } from './codeHelpers';
import { CodeFooter, CodeInput, SendNewCodeButton } from './codeParts';

interface Props {
  /** Pre-filled from the login form. */
  initialEmail: string;
  /** 6 for members, 10 for staff. */
  minPassword: number;
  emailLabel: string;
  /** Called once the new password is saved; the person is logged in by then. */
  onDone: () => void;
  onBack: () => void;
}

/** "Forgot password?": email a code, then enter it with a new password. */
export default function ResetPasswordForm({ initialEmail, minPassword, emailLabel, onDone, onBack }: Props) {
  const { sendPasswordResetCode, resetPassword } = useAuth();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const cooldown = useCooldown(0);

  const sendCode = async () => {
    setSending(true);
    setError('');
    setNotice('');
    try {
      await sendPasswordResetCode(email.trim());
      setStep('code');
      setCode('');
      cooldown.start();
      return true;
    } catch (caught) {
      setError(errorMessage(caught));
      return false;
    } finally {
      setSending(false);
    }
  };

  const submitEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter the email address you log in with.');
    await sendCode();
  };

  const resend = async () => {
    if (await sendCode()) setNotice('A new code is on its way. Only the newest code works.');
  };

  const submitNewPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (code.replace(/\D/g, '').length < MIN_CODE_DIGITS) return setError('Enter the code from the email. It has at least 6 digits.');
    if (password.length < minPassword) return setError(`Use a password of at least ${minPassword} characters.`);
    if (password !== confirm) return setError('The two passwords do not match.');
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await resetPassword(email.trim(), code, password);
      onDone();
    } catch (caught) {
      setError(errorMessage(caught));
      setSaving(false);
    }
  };

  const heading = (
    <div className="text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-500/15 text-accent-700 ring-1 ring-accent-500/30 dark:text-accent-400">
        <KeyRound className="h-6 w-6" />
      </span>
      <h3 className="mt-4 text-lg font-bold text-ink-900 dark:text-white">Reset your password</h3>
      <p className="mt-1 text-sm leading-relaxed text-ink-600 dark:text-ink-300">
        {step === 'email' ? (
          'Enter your email and we will send you a code. You need that code to choose a new password.'
        ) : (
          <>
            If <span className="font-semibold text-ink-900 dark:text-white">{email.trim()}</span> has a JobDrop account, we've sent it an email with a code. You can't
            change your password without it. Enter the code below with your new password.
          </>
        )}
      </p>
    </div>
  );

  if (step === 'email') {
    return (
      <form onSubmit={submitEmail} noValidate className="space-y-5">
        {heading}
        <Field label={emailLabel}>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" autoFocus className={inputClass} />
        </Field>
        <FormError message={error} />
        <button type="submit" disabled={sending} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
          <Send className="h-4 w-4" /> {sending ? 'Sending…' : 'Email me a code'}
        </button>
        <div className="text-center text-sm">
          <button type="button" onClick={onBack} className="font-medium text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-white">
            Back to log in
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submitNewPassword} noValidate className="space-y-5">
      {heading}
      <CodeInput value={code} onChange={setCode} autoFocus />
      <Field label="New password" hint={`at least ${minPassword} characters`}>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" className={inputClass} />
      </Field>
      <Field label="New password again">
        <input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" className={inputClass} />
      </Field>

      {notice && <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">{notice}</p>}
      <FormError message={error} />

      <button type="submit" disabled={saving} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
        <KeyRound className="h-4 w-4" /> {saving ? 'Saving…' : 'Save new password'}
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <SendNewCodeButton sending={sending} waitSeconds={cooldown.seconds} onClick={resend} />
        <button
          type="button"
          onClick={() => {
            setStep('email');
            setError('');
            setNotice('');
          }}
          className="font-medium text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-white"
        >
          Use a different email
        </button>
      </div>

      <CodeFooter />
      <p className="text-center text-xs text-ink-500 dark:text-ink-400">
        If the email has a "Reset password" link instead of a code, click the link. It brings you back here to choose a new password.
      </p>
    </form>
  );
}
