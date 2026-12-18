import { useState, type FormEvent } from 'react';
import { CheckCircle2, KeyRound, X } from 'lucide-react';
import { Field, FormError } from '@/components/ui/Field';
import { inputClass, primaryButtonClass } from '@/components/ui/styles';
import { cx, errorMessage } from '@/lib/utils';
import { useAuth } from './authContext';
import { MEMBER_MIN_PASSWORD, STAFF_MIN_PASSWORD } from './codeHelpers';

/** Opens when someone arrives from the link in a password reset email: they choose a new password. */
export default function NewPasswordDialog() {
  const { profile, setNewPassword, finishPasswordRecovery } = useAuth();
  const minPassword = profile?.role === 'staff' ? STAFF_MIN_PASSWORD : MEMBER_MIN_PASSWORD;
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password.length < minPassword) return setError(`Use a password of at least ${minPassword} characters.`);
    if (password !== confirm) return setError('The two passwords do not match.');
    setSaving(true);
    setError('');
    try {
      await setNewPassword(password);
      setSaved(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Choose a new password"
    >
      <div className="w-full max-w-md rounded-t-2xl bg-white shadow-2xl dark:bg-ink-900 sm:rounded-2xl">
        <div className="flex items-start justify-between border-b border-ink-200 px-5 py-4 dark:border-ink-800 sm:px-6">
          <div>
            <p className="text-sm font-semibold text-accent-700 dark:text-accent-400">JobDrop account</p>
            <h2 className="mt-1 text-lg font-bold text-ink-900 dark:text-white">Choose a new password</h2>
          </div>
          <button type="button" onClick={finishPasswordRecovery} aria-label="Close" className="rounded-lg p-2 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 py-6 sm:px-6">
          {saved ? (
            <div className="space-y-5 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm leading-relaxed text-ink-600 dark:text-ink-300">Your new password is saved and you're logged in. Use it next time you log in.</p>
              <button type="button" onClick={finishPasswordRecovery} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm')}>
                Continue
              </button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              <p className="text-sm leading-relaxed text-ink-600 dark:text-ink-300">
                You opened the link from your password reset email. Choose a new password for{' '}
                <span className="font-semibold text-ink-900 dark:text-white">{profile?.email ?? 'your account'}</span>.
              </p>
              <Field label="New password" hint={`at least ${minPassword} characters`}>
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" autoFocus className={inputClass} />
              </Field>
              <Field label="New password again">
                <input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" className={inputClass} />
              </Field>
              <FormError message={error} />
              <button type="submit" disabled={saving} className={cx(primaryButtonClass, 'w-full px-5 py-3 text-sm disabled:opacity-60')}>
                <KeyRound className="h-4 w-4" /> {saving ? 'Saving…' : 'Save new password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
