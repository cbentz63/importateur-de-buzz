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

  try {
    // 1. Tester la connexion de base
    const healthRes = await fetch(`${baseUrl}/rest/v1/`, {
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
      },
    })

    if (!healthRes.ok) {
      return { ok: false, tablesExist: false, error: `Erreur ${healthRes.status} — Vérifiez votre URL et clé anon.` }
    }

    // 2. Vérifier si la table app_settings existe
    const tableRes = await fetch(`${baseUrl}/rest/v1/app_settings?select=id&limit=1`, {
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
      },
    })

    if (tableRes.ok) {
      return { ok: true, tablesExist: true, error: null }
    }

    // Table non trouvée (42P01 = relation does not exist)
    const body = await tableRes.json().catch(() => null)
    const pgError = body?.code || body?.message || ''
    if (tableRes.status === 404 || pgError.includes('42P01') || pgError.includes('does not exist')) {
      return { ok: true, tablesExist: false, error: null }
    }

    // Autre erreur
    return { ok: true, tablesExist: false, error: null }
  } catch (err) {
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
