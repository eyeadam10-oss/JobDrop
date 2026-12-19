import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { COMMUNITY_BUCKET } from '@/features/community/images';
import { MARKETPLACE_BUCKET } from '@/features/market/marketPhotos';
import { PROFILE_PHOTOS_BUCKET } from '@/features/profiles/profilePhotos';
import { APPLICATIONS_BUCKET } from '@/lib/applicationFiles';
import { NOT_SET_UP_CODES, rowOf, toProfile, type ProfileRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import type { EmailPrefs, Profile } from '@/types';
import { AuthContext, type AuthContextValue, type AuthPrompt, type SignUpInput } from './authContext';
import NewPasswordDialog from './NewPasswordDialog';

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
  if (code === 'same_password' || text.includes('should be different from the old password')) return 'Choose a password you have not used for this account before.';
  if (code === 'weak_password' || text.includes('password should be')) return 'That password is too weak. Use a longer one, with a mix of letters and numbers.';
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
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  // True while the "Forgot password?" code form is saving a new password itself.
  const resettingWithCode = useRef(false);

  // Supabase reports the saved login first, then every log-in, log-out and token refresh.
  // PASSWORD_RECOVERY means the person opened the link in a reset email and must choose a new password.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setSessionChecked(true);
      if (event === 'PASSWORD_RECOVERY' && !resettingWithCode.current) setPasswordRecovery(true);
      if (event === 'SIGNED_OUT') setPasswordRecovery(false);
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
          data: {
            full_name: input.fullName,
            phone: input.phone,
            role: input.role,
            ...(input.inviteCode ? { invite_code: input.inviteCode } : {}),
            // A record of what the person agreed to and when, kept with their account.
            ...(input.termsVersion ? { terms_version: input.termsVersion, terms_accepted_at: new Date().toISOString() } : {}),
          },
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

    sendPasswordResetCode: async (resetEmail) => {
      // If the email has a link instead of a code, the link brings the person back to this site.
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail, { redirectTo: window.location.origin });
      if (error) throw new Error(friendlyAuthError(error));
    },

    resetPassword: async (resetEmail, code, newPassword) => {
      resettingWithCode.current = true;
      try {
        const verified = await supabase.auth.verifyOtp({ email: resetEmail, token: code.replace(/\D/g, ''), type: 'recovery' });
        if (verified.error) throw new Error(friendlyAuthError(verified.error));
        // The code has now logged the person in; save the new password on their account.
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) {
          throw new Error(`Your code worked and you are logged in, but the new password was not saved: ${friendlyAuthError(error)} You can use "Forgot password?" again.`);
        }
      } finally {
        resettingWithCode.current = false;
      }
    },

    passwordRecovery,

    setNewPassword: async (newPassword) => {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(friendlyAuthError(error));
    },

    finishPasswordRecovery: () => setPasswordRecovery(false),

    deleteAccount: async (password) => {
      if (!userId || !email) throw new Error('Please log in first.');
      // Ask for the password again, so nobody can delete an account left logged in on a shared computer.
      const check = await supabase.auth.signInWithPassword({ email, password });
      if (check.error) {
        throw new Error(check.error.code === 'invalid_credentials' ? 'That password is not right.' : friendlyAuthError(check.error));
      }

      // Community pictures, Marketplace photos, worker profile photos and application files (CVs, cover letters) are
      // files, not rows, so the database can't remove them itself.
      // Best effort: the account is still deleted if a file can't be.
      for (const bucket of [COMMUNITY_BUCKET, MARKETPLACE_BUCKET, PROFILE_PHOTOS_BUCKET, APPLICATIONS_BUCKET]) {
        for (let round = 0; round < 50; round++) {
          const listed = await supabase.storage.from(bucket).list(userId, { limit: 100 });
          const paths = (listed.data ?? []).map((file) => `${userId}/${file.name}`);
          if (paths.length === 0) break;
          const removed = await supabase.storage.from(bucket).remove(paths);
          if (removed.error || !removed.data?.length) break;
        }
      }

      const { error } = await supabase.rpc('delete_my_account');
      if (error) {
        if (NOT_SET_UP_CODES.has(error.code)) throw new Error('Deleting accounts is not switched on yet. Please try again later or contact JobDrop.');
        throw new Error(error.message);
      }
      // The account is gone, so only this browser's copy of the login is left to clear.
      await supabase.auth.signOut({ scope: 'local' });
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

    updateEmailPrefs: async (changes: Partial<EmailPrefs>) => {
      if (!userId) throw new Error('Please log in first.');
      const columns: Record<string, boolean> = {};
      if (changes.messages !== undefined) columns.email_messages = changes.messages;
      if (changes.applications !== undefined) columns.email_applications = changes.applications;
      if (changes.reminders !== undefined) columns.email_reminders = changes.reminders;
      const result = await supabase.from('profiles').update(columns).eq('id', userId).select().single();
      if (result.error && (NOT_SET_UP_CODES.has(result.error.code) || result.error.code === 'PGRST204' || result.error.code === '42703')) {
        throw new Error("Email notifications aren't switched on yet. Please try again later.");
      }
      setProfile(toProfile(rowOf<ProfileRow>(result), email));
    },

    authPrompt,
    openAuth: (mode = 'login', reason, role) => setAuthPrompt({ mode, reason, role }),
    closeAuth: () => setAuthPrompt(null),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      {passwordRecovery && userId && <NewPasswordDialog />}
    </AuthContext.Provider>
  );
}
