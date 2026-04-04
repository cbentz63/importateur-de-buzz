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
 * Teste la connexion Supabase via l'API REST directe.
 * Retourne { ok, tablesExist, error }
 */
export async function testSupabaseConnection(url, anonKey) {
  // Normaliser l'URL (retirer le trailing slash)
  const baseUrl = url.replace(/\/+$/, '')

  const headers = {
    'apikey': anonKey,
    'Authorization': `Bearer ${anonKey}`,
    'Content-Type': 'application/json',
  }

  try {
    // 1. Tester la connexion en interrogeant directement app_settings.
    //    On ne passe plus par /rest/v1/ racine car ce endpoint retourne 401
    //    sur certaines configurations Supabase (notamment avec les clés sb_publishable_xxx).
    const tableRes = await fetch(`${baseUrl}/rest/v1/app_settings?select=id&limit=1`, { headers })

    if (tableRes.ok) {
      // Connexion OK et table existe
      return { ok: true, tablesExist: true, error: null }
    }

    // Analyser l'erreur
    const body = await tableRes.json().catch(() => ({}))
    const msg = body?.message || body?.error || body?.hint || ''
    const code = body?.code || ''

    // Table non trouvée (42P01 = relation does not exist)
    if (code === '42P01' || msg.includes('does not exist') || msg.includes('relation')) {
      return { ok: true, tablesExist: false, error: null }
    }

    // 401 = clé invalide ou URL incorrecte
    if (tableRes.status === 401) {
      return { ok: false, tablesExist: false, error: 'Erreur 401 — Clé API invalide ou URL incorrecte.' }
    }

    // 404 = URL Supabase incorrecte (le projet n'existe pas)
    if (tableRes.status === 404) {
      return { ok: false, tablesExist: false, error: 'Erreur 404 — Projet Supabase introuvable. Vérifiez l\'URL.' }
    }

    // 2. Si on a un code d'erreur inconnu, tenter un appel santé sur /rest/v1/
    //    pour distinguer "connexion OK mais table absente" de "connexion échouée"
    try {
      const healthRes = await fetch(`${baseUrl}/rest/v1/`, { headers })
      if (healthRes.ok || healthRes.status === 200) {
        // Connexion OK mais pas de table
        return { ok: true, tablesExist: false, error: null }
      }
    } catch {
      // ignore
    }

    // Autre erreur non identifiée — on considère la connexion OK, tables absentes
    return { ok: true, tablesExist: false, error: null }
  } catch (err) {
    // Erreur réseau (DNS, CORS, offline...)
    if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError')) {
      return { ok: false, tablesExist: false, error: 'Erreur réseau — Vérifiez l\'URL Supabase et votre connexion internet.' }
    }
    return { ok: false, tablesExist: false, error: `Erreur réseau — ${err.message}` }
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
