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
 * Exécute le script SQL d'installation via la clé service_role.
 * Essaie plusieurs endpoints Supabase pour trouver celui qui fonctionne.
 * La clé secret n'est JAMAIS stockée.
 * Retourne { ok, error }
 */
export async function executeInstallSQL(url, secretKey, sqlScript) {
  const baseUrl = url.replace(/\/+$/, '')
  const headers = {
    'apikey': secretKey,
    'Authorization': `Bearer ${secretKey}`,
    'Content-Type': 'application/json',
  }

  // Approche 1 : endpoint /pg/query (disponible sur Supabase récent)
  try {
    const res = await fetch(`${baseUrl}/pg/query`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query: sqlScript }),
    })
    if (res.ok) return { ok: true, error: null }
    // Si 404, l'endpoint n'existe pas — on continue
    if (res.status !== 404) {
      const body = await res.json().catch(() => ({}))
      const msg = body?.message || body?.error || `Erreur ${res.status}`
      // Si erreur SQL (type already exists, table already exists) c'est OK
      if (msg.includes('already exists')) return { ok: true, error: null }
      return { ok: false, error: msg }
    }
  } catch {
    // Endpoint non disponible, on continue
  }

  // Approche 2 : endpoint /sql (certaines configurations)
  try {
    const res = await fetch(`${baseUrl}/sql`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query: sqlScript }),
    })
    if (res.ok) return { ok: true, error: null }
    if (res.status !== 404) {
      const body = await res.json().catch(() => ({}))
      const msg = body?.message || body?.error || `Erreur ${res.status}`
      if (msg.includes('already exists')) return { ok: true, error: null }
      return { ok: false, error: msg }
    }
  } catch {
    // Endpoint non disponible, on continue
  }

  // Approche 3 : découper le SQL et exécuter statement par statement
  // via une fonction bootstrap créée à la volée
  try {
    // D'abord créer une fonction RPC temporaire pour exécuter du SQL
    const bootstrapSQL = `
      CREATE OR REPLACE FUNCTION _idb_exec_sql(sql_text text) RETURNS void AS $$
      BEGIN EXECUTE sql_text; END;
      $$ LANGUAGE plpgsql SECURITY DEFINER;
    `
    // Tenter de créer la fonction via /pg/query ou /sql
    for (const endpoint of ['/pg/query', '/sql']) {
      try {
        const r = await fetch(`${baseUrl}${endpoint}`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ query: bootstrapSQL }),
        })
        if (r.ok) {
          // Fonction créée — maintenant exécuter le script via RPC
          const adminClient = createClient(baseUrl, secretKey)
          const { error } = await adminClient.rpc('_idb_exec_sql', { sql_text: sqlScript })
          // Nettoyage : supprimer la fonction bootstrap
          await fetch(`${baseUrl}${endpoint}`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ query: 'DROP FUNCTION IF EXISTS _idb_exec_sql(text);' }),
          }).catch(() => {})

          if (!error) return { ok: true, error: null }
          if (error.message?.includes('already exists')) return { ok: true, error: null }
          return { ok: false, error: error.message }
        }
      } catch {
        continue
      }
    }
  } catch {
    // Toutes les approches ont échoué
  }

  return {
    ok: false,
    error: 'Impossible d\'exécuter le SQL automatiquement. Votre instance Supabase ne supporte pas l\'exécution SQL distante. Utilisez le bouton "Copier le script SQL" ci-dessous.'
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
