import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

/** False until .env.local holds the project URL and publishable key. */
export const isSupabaseConfigured = Boolean(url && key)

// With missing settings the client still exists, so imports never crash;
// the app shows the setup screen instead of making calls.
export const supabase = createClient(url || 'http://localhost:54321', key || 'missing-key')
