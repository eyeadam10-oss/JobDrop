import { createContext, useContext } from 'react';
import type { EmailPrefs, Profile, Role } from '@/types';

export type AuthMode = 'login' | 'signup';

export interface SignUpInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: Role;
  /** Required for staff accounts: the one-time code from the invite. */
  inviteCode?: string;
  /** The version of the Terms and Conditions the person ticked to accept; saved on the account with the time. */
  termsVersion?: string;
}

export interface AuthPrompt {
  mode: AuthMode;
  /** Why the window opened, e.g. "Log in to apply for jobs." */
  reason?: string;
  /** Account type to pre-select on the sign-up form. */
  role?: Role;
}

export interface AuthContextValue {
  /** False until the saved login (and the account's profile) has been checked. */
  ready: boolean;
  signedIn: boolean;
  /** The logged-in account, or null for visitors. */
  profile: Profile | null;
  profileError: string;
  /** Resolves with needsConfirmation = true when the password is right but the email isn't verified yet. */
  signIn: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  /** Resolves with needsConfirmation = true when the person must enter the code emailed to them first. */
  signUp: (input: SignUpInput) => Promise<{ needsConfirmation: boolean }>;
  /** Checks the verification code from the sign-up email; on success the person is logged in. */
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  /** Emails a new verification code. Only the newest code works. */
  resendEmailCode: (email: string) => Promise<void>;
  /** Emails a password reset code. Succeeds whether or not the email has an account, so nobody can test addresses. */
  sendPasswordResetCode: (email: string) => Promise<void>;
  /** Checks the reset code, which logs the person in, then saves their new password. */
  resetPassword: (email: string, code: string, newPassword: string) => Promise<void>;
  /** Deletes the logged-in member's account and everything it posted, after checking their password. */
  deleteAccount: (password: string) => Promise<void>;
  /** True after someone arrives from the link in a password reset email: they must choose a new password. */
  passwordRecovery: boolean;
  /** Saves a new password for the logged-in account. */
  setNewPassword: (newPassword: string) => Promise<void>;
  /** Closes the "Choose a new password" window. */
  finishPasswordRecovery: () => void;
  signOut: () => Promise<void>;
  updateProfile: (changes: { fullName: string; phone: string }) => Promise<void>;
  /** Saves which notification emails the logged-in member wants. */
  updateEmailPrefs: (changes: Partial<EmailPrefs>) => Promise<void>;
  authPrompt: AuthPrompt | null;
  openAuth: (mode?: AuthMode, reason?: string, role?: Role) => void;
  closeAuth: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.');
  return value;
}
