import { useEffect, useState } from 'react';

/** Supabase sends 6 to 10 digits, depending on the project's "Email OTP Length" setting. */
export const MIN_CODE_DIGITS = 6;
export const MAX_CODE_DIGITS = 10;

/** For members' new passwords (sign-up, reset, change). Logging in never checks the length, so older,
 *  shorter passwords keep working. Keep Supabase's "Minimum password length" setting the same. */
export const MEMBER_MIN_PASSWORD = 8;
/** Longer for staff: their accounts can see and change everything. */
export const STAFF_MIN_PASSWORD = 10;

/** Supabase refuses a new code for the same email within about a minute. */
export const RESEND_WAIT_SECONDS = 60;

/** Counts down once a second; `start` restarts it. Used for "Send a new code in 42s". */
export function useCooldown(initialSeconds: number) {
  const [seconds, setSeconds] = useState(initialSeconds);

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds((left) => left - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  return { seconds, start: () => setSeconds(RESEND_WAIT_SECONDS) };
}
