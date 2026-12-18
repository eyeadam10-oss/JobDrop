import { createContext, useContext } from 'react';
import type { Profile, Role } from '@/types';

export type AuthMode = 'login' | 'signup';

export interface SignUpInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: Role;
  /** Required for staff accounts: the one-time code from the invite. */
  inviteCode?: string;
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
  signIn: (email: string, password: string) => Promise<void>;
  /** Resolves with needsConfirmation = true when Supabase asks the person to confirm their email first. */
  signUp: (input: SignUpInput) => Promise<{ needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  updateProfile: (changes: { fullName: string; phone: string }) => Promise<void>;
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
