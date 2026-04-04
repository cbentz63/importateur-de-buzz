import { createClient } from '@supabase/supabase-js'

// Ces valeurs sont configurées pendant l'onboarding
// et stockées dans Replit Secrets (process.env)
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || ''
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

export const isSupabaseConfigured = () => {
  return !!supabaseUrl && !!supabaseAnonKey
}
