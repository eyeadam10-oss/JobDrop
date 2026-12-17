import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

// When the keys are missing, main.tsx shows setup instructions instead of the app,
// so this placeholder client is never used.
export const supabase = createClient(url || 'http://localhost:54321', key || 'not-configured');
