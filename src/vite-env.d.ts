/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://abcd1234.supabase.co (set in .env.local). */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase publishable ("anon") key. Safe in the browser: row level security protects the data. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
