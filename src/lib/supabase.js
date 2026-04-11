import { createClient } from '@supabase/supabase-js'

let supabaseInstance = null

/**
 * Initialise ou réinitialise le client Supabase avec les identifiants donnés.
 * Sauvegarde dans localStorage pour persistance.
 */
export function initSupabase(url, anonKey) {
  localStorage.setItem('supabase_url', url)
  localStorage.setItem('supabase_anon_key', anonKey)
  supabaseInstance = createClient(url, anonKey)
  return supabaseInstance
}

/**
 * Retourne le client Supabase existant, ou en crée un depuis localStorage.
 */
export function getSupabase() {
  if (supabaseInstance) return supabaseInstance
  const url = localStorage.getItem('supabase_url')
  const key = localStorage.getItem('supabase_anon_key')
  if (url && key) {
    supabaseInstance = createClient(url, key)
    return supabaseInstance
  }
  return null
}

/**
 * Vérifie si les identifiants Supabase existent dans localStorage.
 */
export function hasSupabaseCredentials() {
  return !!(localStorage.getItem('supabase_url') && localStorage.getItem('supabase_anon_key'))
}

/**
 * Teste la connexion Supabase via la librairie @supabase/supabase-js.
 * La librairie gère automatiquement les deux formats de clé (eyJ... et sb_publishable_...).
 * Retourne { ok, tablesExist, error }
 */
export async function testSupabaseConnection(url, anonKey) {
  try {
    const testClient = createClient(url.replace(/\/+$/, ''), anonKey)
    const { data, error } = await testClient.from('app_settings').select('*').limit(1)

    if (!error) {
      // Connexion OK et table existe
      return { ok: true, tablesExist: true, error: null }
    }

    const code = error.code || ''
    const msg = error.message || ''

    // Table non trouvée (42P01 = relation does not exist)
    if (code === '42P01' || msg.includes('does not exist') || msg.includes('relation')) {
      return { ok: true, tablesExist: false, error: null }
    }

    // Clé invalide
    if (code === 'PGRST301' || msg.includes('Invalid API key') || msg.includes('invalid') || error.status === 401) {
      return { ok: false, tablesExist: false, error: 'Clé API invalide. Vérifiez votre clé anon dans les paramètres Supabase.' }
    }

    // Autre erreur PostgreSQL mais connexion OK (ex: permission denied)
    if (code.startsWith('42') || code.startsWith('28')) {
      return { ok: true, tablesExist: false, error: null }
    }

    // Erreur inconnue — on considère la connexion OK mais tables absentes
    return { ok: true, tablesExist: false, error: null }
  } catch (err) {
    // Erreur réseau (DNS, CORS, offline, URL invalide)
    const msg = err?.message || String(err)
    if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('fetch')) {
      return { ok: false, tablesExist: false, error: 'Erreur réseau — Vérifiez l\'URL Supabase et votre connexion internet.' }
    }
    return { ok: false, tablesExist: false, error: `Erreur — ${msg}` }
  }
}


/**
 * Efface les identifiants Supabase.
 */
export function clearSupabaseCredentials() {
  localStorage.removeItem('supabase_url')
  localStorage.removeItem('supabase_anon_key')
  supabaseInstance = null
}
