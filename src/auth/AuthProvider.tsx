import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { rowOf, toProfile, type ProfileRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/types';
import { AuthContext, type AuthContextValue, type AuthPrompt, type SignUpInput } from './authContext';

/** Turns Supabase's auth errors into plain language. */
function friendlyAuthError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes('invalid login credentials')) return "That email and password don't match an account.";
  if (text.includes('email not confirmed')) return 'Please confirm your email first. Check your inbox for the link we sent.';
  if (text.includes('already registered')) return 'An account with this email already exists. Try logging in instead.';
  if (text.includes('rate limit')) return 'Too many attempts. Please wait a few minutes and try again.';
  // The database refuses the account; for staff this means the invite did not match.
  if (text.includes('invalid_staff_invite') || text.includes('database error saving new user')) {
    return 'The account could not be created. For a staff account, check that the email and invite code match your invite, and that the code has not expired or been used.';
  }
  return message;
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
      if (error) throw new Error(friendlyAuthError(error.message));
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
      if (error) throw new Error(friendlyAuthError(error.message));
      return { needsConfirmation: !data.session };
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
