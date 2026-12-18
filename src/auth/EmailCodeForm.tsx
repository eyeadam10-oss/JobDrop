import { useEffect, useState, type FormEvent } from 'react';
import { MailCheck, RotateCw, ShieldCheck } from 'lucide-react';
import { FormError } from '@/components/ui/Field';
import { inputClass, primaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import { useAuth } from './authContext';

/** Supabase sends 6 to 10 digits, depending on the project's "Email OTP Length" setting. */
const MIN_DIGITS = 6;
const MAX_DIGITS = 10;
/** Supabase refuses a new code for the same email within about a minute. */
const RESEND_WAIT_SECONDS = 60;

interface Props {
  email: string;
  /** True straight after sign-up, when a code is already on its way. */
  justSent: boolean;
  /** Shown above the code box; a default explains where the code is. */
  message?: string;
  onVerified: () => void;
  onBack: () => void;
  backLabel: string;
}

/** "Check your email": enter the verification code from the sign-up email. */
export default function EmailCodeForm({ email, justSent, message, onVerified, onBack, backLabel }: Props) {
  const { verifyEmailCode, resendEmailCode } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [sending, setSending] = useState(false);
  const [waitSeconds, setWaitSeconds] = useState(justSent ? RESEND_WAIT_SECONDS : 0);

  useEffect(() => {
    if (waitSeconds <= 0) return;
    const timer = window.setTimeout(() => setWaitSeconds((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [waitSeconds]);

  const digits = code.replace(/\D/g, '');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (digits.length < MIN_DIGITS) return setError('Enter the code from the email. It has at least 6 digits.');
    setVerifying(true);
    setError('');
    setNotice('');
    try {
      await verifyEmailCode(email, digits);
      onVerified();
    } catch (caught) {
      setError(errorMessage(caught));
      setVerifying(false);
    }
  };

  const sendNewCode = async () => {
    setSending(true);
    setError('');
    setNotice('');
    try {
      await resendEmailCode(email);
      setCode('');
      setNotice('A new code is on its way. Only the newest code works.');
      setWaitSeconds(RESEND_WAIT_SECONDS);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-500/15 text-accent-700 ring-1 ring-accent-500/30 dark:text-accent-400">
          <MailCheck className="h-6 w-6" />
        </span>
        <h3 className="mt-4 text-lg font-bold text-ink-900 dark:text-white">Check your email</h3>
        <p className="mt-1 text-sm leading-relaxed text-ink-600 dark:text-ink-300">
          {message ?? 'We sent a verification code to'} <span className="font-semibold text-ink-900 dark:text-white">{email}</span>. Enter it below to finish.
        </p>
      </div>

      <input
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/[^\d\s-]/g, '').slice(0, MAX_DIGITS + 4))}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        placeholder="123456"
        aria-label="Verification code"
        className={cx(inputClass, 'py-3 text-center font-mono text-2xl tracking-[0.4em] placeholder:tracking-[0.4em]')}
      />

      {notice && <p className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">{notice}</p>}
      <FormError message={error} />

      <button type="submit" disabled={verifying} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
        <ShieldCheck className="h-4 w-4" /> {verifying ? 'Checking…' : 'Verify email'}
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <button
          type="button"
          onClick={sendNewCode}
          disabled={sending || waitSeconds > 0}
          className="inline-flex items-center gap-1.5 font-semibold text-accent-700 hover:underline disabled:cursor-not-allowed disabled:text-ink-400 disabled:no-underline dark:text-accent-400 dark:disabled:text-ink-500"
        >
          <RotateCw className={cx('h-3.5 w-3.5', sending && 'animate-spin')} />
          {sending ? 'Sending…' : waitSeconds > 0 ? `Send a new code in ${waitSeconds}s` : 'Send a new code'}
        </button>
        <button type="button" onClick={onBack} className="font-medium text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-white">
          {backLabel}
        </button>
      </div>

      <p className="text-center text-xs text-ink-500 dark:text-ink-400">Can't find it? Check your spam or junk folder. Codes stop working after a while, so send a new one if it has expired.</p>
    </form>
  );
}
