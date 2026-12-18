import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Loader2, MailPlus, ShieldOff, ShieldPlus, Trash2, UsersRound } from 'lucide-react';
import { useAuth } from '@/auth/authContext';
import { FormError } from '@/components/ui/Field';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '@/components/ui/styles';
import { ROLE_LABELS, STAFF_PATH } from '@/constants';
import { rowsOf } from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { cx, errorMessage, formatDay } from '@/lib/utils';
import type { Role, StaffInvite, StaffMember } from '@/types';

interface StaffRow {
  id: string;
  full_name: string;
  email: string;
  role: Role;
  is_admin: boolean;
  created_at: string;
}

interface InviteRow {
  id: string;
  email: string;
  created_at: string;
  expires_at: string;
}

// Supabase error codes meaning supabase/003_staff.sql has not been run yet.
const NOT_SET_UP = new Set(['PGRST202', 'PGRST205', '42P01', '42883']);

function inviteMessage(email: string, code: string) {
  return [
    'You are invited to join the JobDrop team.',
    '',
    `1. Go to ${window.location.origin}${STAFF_PATH}`,
    '2. Choose "I have an invite"',
    `3. Use this work email: ${email}`,
    `4. Enter this invite code: ${code}`,
    '5. Choose your own password (at least 10 characters)',
    '',
    'The code works once and expires in 7 days.',
  ].join('\n');
}

/** Admin Control → Team: who has admin access, and invites for new team members. */
export function TeamHub() {
  const { profile } = useAuth();
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [invites, setInvites] = useState<StaffInvite[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'not-set-up'>('loading');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [staffResult, inviteResult] = await Promise.all([
      supabase.rpc('list_staff'),
      supabase.from('staff_invites').select('id, email, created_at, expires_at').is('used_at', null).order('created_at', { ascending: false }),
    ]);
    if (staffResult.error && NOT_SET_UP.has(staffResult.error.code)) {
      setState('not-set-up');
      return;
    }
    try {
      setMembers(
        rowsOf<StaffRow>(staffResult).map((row) => ({
          id: row.id,
          fullName: row.full_name,
          email: row.email,
          role: row.role,
          isAdmin: row.is_admin,
          createdAt: row.created_at,
        })),
      );
      setInvites(rowsOf<InviteRow>(inviteResult).map((row) => ({ id: row.id, email: row.email, createdAt: row.created_at, expiresAt: row.expires_at })));
      setError('');
    } catch (caught) {
      setError(errorMessage(caught));
    }
    setState('ready');
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<{ error: { message: string } | null }>) => {
    setError('');
    const { error: actionError } = await action();
    if (actionError) setError(actionError.message);
    await load();
  };

  if (state === 'loading') {
    return (
      <p className="flex items-center gap-2 py-10 text-sm text-ink-500 dark:text-ink-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading the team…
      </p>
    );
  }

  if (state === 'not-set-up') {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
        Team invites are not switched on yet. Run <code className="font-mono">supabase/003_staff.sql</code> in the Supabase SQL Editor, then reload this page.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-bold text-ink-900 dark:text-white">Team</h2>
        <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
          People who can use Admin Control. Invite a team member with their work email; they choose their own password at{' '}
          <span className="font-mono text-ink-700 dark:text-ink-300">{STAFF_PATH}</span>.
        </p>
      </div>

      <InviteForm onCreated={load} />

      <FormError message={error} />

      <section>
        <h3 className="mb-3 text-sm font-bold text-ink-900 dark:text-white">Team members</h3>
        {members.length === 0 ? (
          <Empty text="No team members yet." />
        ) : (
          <ul className="space-y-2">
            {members.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                isYou={member.id === profile?.id}
                onSetAccess={(enabled) => run(async () => supabase.rpc('set_staff_access', { p_user: member.id, p_enabled: enabled }))}
              />
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-3 text-sm font-bold text-ink-900 dark:text-white">Waiting invites</h3>
        {invites.length === 0 ? (
          <Empty text="No invites waiting to be used." />
        ) : (
          <ul className="space-y-2">
            {invites.map((invite) => {
              const expired = new Date(invite.expiresAt).getTime() < Date.now();
              return (
                <li key={invite.id} className="flex flex-col gap-3 rounded-xl border border-ink-200 p-4 dark:border-ink-700 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-ink-900 dark:text-white">{invite.email}</p>
                    <p className={cx('mt-0.5 text-xs', expired ? 'text-red-600 dark:text-red-400' : 'text-ink-500 dark:text-ink-400')}>
                      {expired
                        ? 'Expired'
                        : `Expires ${new Date(invite.expiresAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`}
                      {expired && ' · create a new invite for this email to send a fresh code'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => run(async () => supabase.from('staff_invites').delete().eq('id', invite.id))}
                    className="inline-flex items-center gap-1.5 self-start rounded-lg px-3 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50 dark:text-red-400 dark:ring-red-500/30 dark:hover:bg-red-500/10 sm:self-auto"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Withdraw invite
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function InviteForm({ onCreated }: { onCreated: () => Promise<void> }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{ email: string; code: string } | null>(null);
  const [copied, setCopied] = useState<'code' | 'message' | null>(null);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address.includes('@')) return setError('Enter the team member’s work email.');
    setSubmitting(true);
    setError('');
    const { data, error: rpcError } = await supabase.rpc('create_staff_invite', { p_email: address });
    setSubmitting(false);
    if (rpcError || typeof data !== 'string') {
      setError(rpcError?.message ?? 'The invite could not be created. Please try again.');
      return;
    }
    setCreated({ email: address, code: data });
    setEmail('');
    setCopied(null);
    await onCreated();
  };

  const copy = async (what: 'code' | 'message') => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(what === 'code' ? created.code : inviteMessage(created.email, created.code));
      setCopied(what);
    } catch {
      setError('Copying is blocked in this browser. Select the text and copy it instead.');
    }
  };

  return (
    <section className="rounded-2xl border border-ink-200 bg-ink-50/60 p-5 dark:border-ink-700 dark:bg-ink-800/40">
      <h3 className="flex items-center gap-2 text-sm font-bold text-ink-900 dark:text-white">
        <MailPlus className="h-4 w-4 text-accent-600 dark:text-accent-400" /> Invite a team member
      </h3>
      <form onSubmit={submit} noValidate className="mt-3 flex flex-col gap-3 sm:flex-row">
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="name@yourcompany.com"
          aria-label="Team member's work email"
          className={cx(inputClass, 'sm:flex-1')}
        />
        <button type="submit" disabled={submitting} className={cx(primaryButtonClass, 'px-4 py-2.5 text-sm disabled:opacity-60')}>
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <MailPlus className="h-4 w-4" />} Create invite
        </button>
      </form>
      <FormError message={error} className="mt-3" />

      {created && (
        <div className="mt-4 rounded-xl border border-accent-300 bg-white p-4 dark:border-accent-500/40 dark:bg-ink-900" role="status">
          <p className="text-sm text-ink-700 dark:text-ink-200">
            Invite code for <strong className="text-ink-900 dark:text-white">{created.email}</strong>. Copy it now: for safety it is not stored and cannot be shown again.
          </p>
          <p className="mt-3 select-all rounded-lg bg-ink-100 px-4 py-3 text-center font-mono text-xl font-semibold tracking-[0.15em] text-ink-900 dark:bg-ink-800 dark:text-white">
            {created.code}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => copy('code')} className={cx(secondaryButtonClass, 'px-3 py-2 text-xs')}>
              {copied === 'code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} {copied === 'code' ? 'Code copied' : 'Copy code'}
            </button>
            <button type="button" onClick={() => copy('message')} className={cx(primaryButtonClass, 'px-3 py-2 text-xs')}>
              {copied === 'message' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{' '}
              {copied === 'message' ? 'Message copied' : 'Copy message with instructions'}
            </button>
            <button type="button" onClick={() => setCreated(null)} className="px-3 py-2 text-xs font-semibold text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-white">
              Done
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function MemberRow({ member, isYou, onSetAccess }: { member: StaffMember; isYou: boolean; onSetAccess: (enabled: boolean) => void }) {
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-ink-200 p-4 dark:border-ink-700 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-500/15 font-bold text-accent-700 dark:text-accent-400">
          {member.fullName.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-900 dark:text-white">
            {member.fullName}
            {isYou && <span className="rounded-full bg-accent-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent-800 dark:text-accent-300">You</span>}
            {!member.isAdmin && <span className="rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink-600 dark:bg-ink-800 dark:text-ink-300">Access removed</span>}
          </p>
          <p className="truncate text-xs text-ink-500 dark:text-ink-400">
            {member.email} · {ROLE_LABELS[member.role]} · since {formatDay(member.createdAt, { day: 'numeric', month: 'short', year: 'numeric' })}
          </p>
        </div>
      </div>

      {!isYou &&
        (member.isAdmin ? (
          confirming ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onSetAccess(false);
                  setConfirming(false);
                }}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
              >
                Confirm remove access
              </button>
              <button type="button" onClick={() => setConfirming(false)} className={cx(secondaryButtonClass, 'px-3 py-1.5 text-xs')}>
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="inline-flex items-center gap-1.5 self-start rounded-lg px-3 py-1.5 text-xs font-semibold text-red-700 ring-1 ring-red-200 hover:bg-red-50 dark:text-red-400 dark:ring-red-500/30 dark:hover:bg-red-500/10 sm:self-auto"
            >
              <ShieldOff className="h-3.5 w-3.5" /> Remove access
            </button>
          )
        ) : (
          <button type="button" onClick={() => onSetAccess(true)} className={cx(secondaryButtonClass, 'self-start px-3 py-1.5 text-xs sm:self-auto')}>
            <ShieldPlus className="h-3.5 w-3.5" /> Restore access
          </button>
        ))}
    </li>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-ink-300 px-5 py-8 text-center text-sm text-ink-500 dark:border-ink-700 dark:text-ink-400">
      <UsersRound className="mx-auto h-7 w-7 text-ink-300 dark:text-ink-600" />
      <p className="mt-2">{text}</p>
    </div>
  );
}
