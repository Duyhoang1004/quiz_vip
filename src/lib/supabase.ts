import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

// VITE_* from .env.local; NEXT_PUBLIC_* from the Supabase integration on Vercel.
const env = import.meta.env
const url = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL
const key =
  env.VITE_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY

/** False until the project URL and publishable key are set (.env.local or Vercel env). */
export const isSupabaseConfigured = Boolean(url && key)

// With missing settings the client still exists, so imports never crash;
// the app shows the setup screen instead of making calls.
export const supabase = createClient<Database>(url || 'http://localhost:54321', key || 'missing-key', {
  auth: {
    // PKCE: OAuth, email-confirmation and password-reset links come back with ?code=,
    // which the client exchanges for a session on load (detectSessionInUrl).
    flowType: 'pkce',
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
})

/** Absolute URL in this app, for links Supabase puts in emails / OAuth redirects. */
export const appUrl = (path: string) => new URL(path, window.location.origin).toString()
