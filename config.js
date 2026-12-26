// Your Supabase project's connection details.
// Find them in Supabase > Project Settings > API (or "Connect" > App Frameworks).
// The anon / publishable key is safe to put in the app: the database's
// security rules (supabase-setup.sql) decide what each signed-in person can do.
export const SUPABASE_URL = 'https://zborwpldlwahnkrzvzax.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inpib3J3cGxkbHdhaG5rcnp2emF4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyMzYwODYsImV4cCI6MjExMzgxMjA4Nn0.Q4772xkSGBQGUslT8HDEtkeZeDHGWGgbGDS23iXPQy4';

export const isConfigured = SUPABASE_URL.startsWith('https://') && !SUPABASE_ANON_KEY.startsWith('PASTE');
