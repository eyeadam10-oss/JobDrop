import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { rowOf, toProfile, type ProfileRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types';
import { AuthContext, type AuthContextValue, type AuthPrompt, type SignUpInput } from './authContext';

/** Turns Supabase's auth errors into plain language. */
function friendlyAuthError(error: { message: string; code?: string }): string {
  const text = error.message.toLowerCase();
  const code = error.code ?? '';
  if (code === 'invalid_credentials' || text.includes('invalid login credentials')) return "That email and password don't match an account.";
  if (code === 'email_not_confirmed' || text.includes('email not confirmed')) return 'Please verify your email first with the code we sent you.';
  if (code === 'otp_expired' || text.includes('token has expired or is invalid')) {
    return 'That code is wrong or has expired. Check the newest email from JobDrop, or send a new code.';
  }
  if (code === 'email_address_not_authorized' || text.includes('not authorized')) {
    return "We couldn't send an email to this address. Please try again later, or contact JobDrop if it keeps happening.";
  }
  if (text.includes('error sending')) return "We couldn't send the email just now. Please try again in a few minutes.";
  if (text.includes('you can only request this after')) return 'Please wait a minute before asking for another code.';
  if (text.includes('already registered')) return 'An account with this email already exists. Try logging in instead.';
  if (code === 'over_email_send_rate_limit' || text.includes('rate limit')) return 'Too many attempts. Please wait a few minutes and try again.';
  // The database refuses the account; for staff this means the invite did not match.
  if (text.includes('invalid_staff_invite') || text.includes('database error saving new user')) {
    return 'The account could not be created. For a staff account, check that the email and invite code match your invite, and that the code has not expired or been used.';
  }
  return error.message;
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoadedFor, setProfileLoadedFor] = useState<string | null>(null);
  const [profileError, setProfileError] = useState('');
  const [authPrompt, setAuthPrompt] = useState<AuthPrompt | null>(null);

  // Supabase reports the saved login first, then every log-in, log-out and token refresh.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setSessionChecked(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;
  const email = session?.user.email ?? '';

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
      .then((result) => {
        if (cancelled) return;
        try {
          setProfile(toProfile(rowOf<ProfileRow>(result), email));
          setProfileError('');
        } catch (error) {
          setProfile(null);
          setProfileError(`Your account details couldn't be loaded (${error instanceof Error ? error.message : 'unknown error'}).`);
        }
        setProfileLoadedFor(userId);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, email]);

  const profileReady = userId === null || profileLoadedFor === userId;
  const currentProfile = userId !== null && profileLoadedFor === userId ? profile : null;

  const value: AuthContextValue = {
    ready: sessionChecked && profileReady,
    signedIn: userId !== null,
    profile: currentProfile,
    profileError: userId !== null && profileLoadedFor === userId ? profileError : '',

    signIn: async (loginEmail, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
      // Supabase only says this when the password is right, so it is safe to offer the code step.
      if (error && (error.code === 'email_not_confirmed' || error.message.toLowerCase().includes('email not confirmed'))) {
        return { needsConfirmation: true };
      }
      if (error) throw new Error(friendlyAuthError(error));
      return { needsConfirmation: false };
    },

    signUp: async (input: SignUpInput) => {
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          data: { full_name: input.fullName, phone: input.phone, role: input.role, ...(input.inviteCode ? { invite_code: input.inviteCode } : {}) },
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) throw new Error(friendlyAuthError(error));
      return { needsConfirmation: !data.session };
    },

    verifyEmailCode: async (codeEmail, code) => {
      const { error } = await supabase.auth.verifyOtp({ email: codeEmail, token: code.replace(/\D/g, ''), type: 'email' });
      if (error) throw new Error(friendlyAuthError(error));
    },

    resendEmailCode: async (codeEmail) => {
      const { error } = await supabase.auth.resend({ type: 'signup', email: codeEmail });
      if (error) throw new Error(friendlyAuthError(error));
    },

    signOut: async () => {
      const { error } = await supabase.auth.signOut();
      if (error) throw new Error(error.message);
    },

    updateProfile: async ({ fullName, phone }) => {
      if (!userId) throw new Error('Please log in first.');
      const result = await supabase.from('profiles').update({ full_name: fullName, phone }).eq('id', userId).select().single();
      setProfile(toProfile(rowOf<ProfileRow>(result), email));
    },

    authPrompt,
    openAuth: (mode = 'login', reason, role) => setAuthPrompt({ mode, reason, role }),
    closeAuth: () => setAuthPrompt(null),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
