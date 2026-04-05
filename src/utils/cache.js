/**
 * Cache des résultats de scrape dans localStorage.
 * Clé : scan_{type}_{query}_{country}
 * Valeur : { timestamp, results, source, query, country }
 * Expiration : 1h (frais), au-delà = stale mais toujours utilisable.
 */

const FRESH_DURATION = 60 * 60 * 1000 // 1 heure

function buildKey(type, query, country = '') {
  const clean = query.replace(/^#/, '').toLowerCase().trim()
  return `scan_${type}_${clean}_${country}`
}

export function saveScanCache(type, query, country, results) {
  const key = buildKey(type, query, country)
  const entry = { timestamp: Date.now(), results, source: type, query, country }
  try {
    localStorage.setItem(key, JSON.stringify(entry))
  } catch {
    // localStorage plein — ignorer silencieusement
  }
}

export function getScanCache(type, query, country) {
  const key = buildKey(type, query, country)
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const entry = JSON.parse(raw)
    if (!entry?.results || !entry?.timestamp) return null
    const age = Date.now() - entry.timestamp
    return {
      ...entry,
      isFresh: age < FRESH_DURATION,
      ageMs: age,
      ageLabel: formatAge(age),
    }
  } catch {
    return null
  }
}

function formatAge(ms) {
  const min = Math.floor(ms / 60000)
  if (min < 1) return 'à l\'instant'
  if (min < 60) return `il y a ${min} min`
  const hours = Math.floor(min / 60)
  if (hours < 24) return `il y a ${hours}h`
  return `il y a ${Math.floor(hours / 24)}j`
}
