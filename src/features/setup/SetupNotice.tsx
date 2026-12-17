import { Database } from 'lucide-react';

/** Shown instead of the app while the Supabase keys are missing from .env.local. Meant for the developer. */
export default function SetupNotice() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-50 p-4 text-ink-900 dark:bg-ink-950 dark:text-ink-100">
      <div className="w-full max-w-lg rounded-2xl border border-ink-200 bg-white p-6 shadow-sm dark:border-ink-800 dark:bg-ink-900 sm:p-8">
        <Database className="h-8 w-8 text-accent-700 dark:text-accent-400" />
        <h1 className="mt-4 text-xl font-extrabold tracking-tight">Connect JobDrop to Supabase</h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-600 dark:text-ink-400">JobDrop needs its database keys before it can start.</p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-700 dark:text-ink-300">
          <li>
            In your Supabase project, open <strong>SQL Editor</strong> and run <code className="font-mono text-xs">supabase/schema.sql</code>.
          </li>
          <li>
            Copy <code className="font-mono text-xs">.env.example</code> to <code className="font-mono text-xs">.env.local</code> in the project folder and fill in
            the project URL and publishable (anon) key.
          </li>
          <li>
            Stop and restart <code className="font-mono text-xs">npm run dev</code>.
          </li>
        </ol>
      </div>
    </div>
  );
}
