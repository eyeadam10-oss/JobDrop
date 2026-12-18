import { RotateCw } from 'lucide-react';
import { inputClass } from '@/components/ui/styles';
import { cx } from '@/lib/utils';
import { MAX_CODE_DIGITS } from './codeHelpers';

/** The big box for a code from an email. Accepts digits, with spaces or dashes if pasted. */
export function CodeInput({ value, onChange, autoFocus = false }: { value: string; onChange: (value: string) => void; autoFocus?: boolean }) {
  return (
    <input
      value={value}
      onChange={(event) => onChange(event.target.value.replace(/[^\d\s-]/g, '').slice(0, MAX_CODE_DIGITS + 4))}
      inputMode="numeric"
      autoComplete="one-time-code"
      autoFocus={autoFocus}
      placeholder="123456"
      aria-label="Code from the email"
      className={cx(inputClass, 'py-3 text-center font-mono text-2xl tracking-[0.4em] placeholder:tracking-[0.4em]')}
    />
  );
}

/** "Send a new code", greyed out with a countdown while Supabase would refuse another. */
export function SendNewCodeButton({ sending, waitSeconds, onClick }: { sending: boolean; waitSeconds: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={sending || waitSeconds > 0}
      className="inline-flex items-center gap-1.5 font-semibold text-accent-700 hover:underline disabled:cursor-not-allowed disabled:text-ink-400 disabled:no-underline dark:text-accent-400 dark:disabled:text-ink-500"
    >
      <RotateCw className={cx('h-3.5 w-3.5', sending && 'animate-spin')} />
      {sending ? 'Sending…' : waitSeconds > 0 ? `Send a new code in ${waitSeconds}s` : 'Send a new code'}
    </button>
  );
}

/** The "Forgot password?" link under a password box. */
export function ForgotPasswordLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-sm font-semibold text-accent-700 hover:underline dark:text-accent-400">
      Forgot password?
    </button>
  );
}

/** Small print under every code form. */
export function CodeFooter() {
  return (
    <p className="text-center text-xs text-ink-500 dark:text-ink-400">
      Can't find it? Check your spam or junk folder. Codes stop working after a while, so send a new one if it has expired.
    </p>
  );
}
