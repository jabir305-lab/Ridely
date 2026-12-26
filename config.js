// Your Supabase project's connection details.
// Find them in Supabase > Project Settings > API (or "Connect" > App Frameworks).
// The anon / publishable key is safe to put in the app: the database's
// security rules (supabase-setup.sql) decide what each signed-in person can do.
export const SUPABASE_URL = 'PASTE_YOUR_PROJECT_URL_HERE';
export const SUPABASE_ANON_KEY = 'PASTE_YOUR_ANON_KEY_HERE';

export const isConfigured = SUPABASE_URL.startsWith('https://') && !SUPABASE_ANON_KEY.startsWith('PASTE');
