/**
 * Service API Apify — Scraping TikTok
 */

const APIFY_BASE = 'https://api.apify.com/v2'

export function getApifyToken() {
  return localStorage.getItem('apify_token') || ''
}

export function setApifyToken(token) {
  localStorage.setItem('apify_token', token)
}

export function hasApifyToken() {
  return !!getApifyToken()
}

/**
 * Teste la validité du token Apify.
 */
export async function testApifyToken(token) {
  try {
    const res = await fetch(`${APIFY_BASE}/users/me?token=${token}`)
    if (res.ok) return { ok: true, error: null }
    return { ok: false, error: `Erreur ${res.status} — Token invalide.` }
  } catch (err) {
    return { ok: false, error: `Erreur réseau — ${err.message}` }
  }
}

/**
 * Lance le TikTok Trends Scraper (clockworks/tiktok-trends-scraper).
 * Retourne { runId, error }
 */
export async function runTrendsScraper({ country = 'FR', count = 5 }) {
  const token = getApifyToken()
  if (!token) return { runId: null, error: 'Token Apify non configuré.' }

  try {
    const res = await fetch(
      `${APIFY_BASE}/acts/clockworks~tiktok-trends-scraper/runs?token=${token}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resultsPerPage: count,
          adsCountryCode: country,
          adsRankType: 'popular',
          adsScrapeHashtags: true,
          adsScrapeSounds: false,
          adsScrapeCreators: false,
          adsScrapeVideos: false,
        }),
      }
    )

    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      return { runId: null, error: body?.error?.message || `Erreur ${res.status}` }
    }

    const data = await res.json()
    return { runId: data.data?.id, error: null }
  } catch (err) {
    return { runId: null, error: `Erreur réseau — ${err.message}` }
  }
}

/**
 * Lance le TikTok Scraper (clockworks/tiktok-scraper) pour recherche par hashtags ou mots-clés.
 * Retourne { runId, error }
 */
export async function runTikTokScraper({ hashtags, searchQueries, resultsPerPage = 10, proxyCountryCode = 'FR', searchSorting, searchDatePosted }) {
  const token = getApifyToken()
  if (!token) return { runId: null, error: 'Token Apify non configuré.' }

  try {
    const body = { resultsPerPage, proxyCountryCode }

    if (hashtags) {
      // Mode hashtag — pas de searchSection
      body.hashtags = hashtags
    } else if (searchQueries) {
      // Mode search — searchSection obligatoire, types INTEGER
      body.searchQueries = searchQueries
      body.searchSection = '/video'
      if (searchSorting !== undefined) body.searchSorting = parseInt(searchSorting, 10)
      if (searchDatePosted !== undefined) body.searchDatePosted = parseInt(searchDatePosted, 10)
    }

    console.log('[Apify] Body envoyé:', JSON.stringify(body, null, 2))

    const res = await fetch(
      `${APIFY_BASE}/acts/clockworks~tiktok-scraper/runs?token=${token}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    )

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      console.log('[Apify] Erreur:', JSON.stringify(data, null, 2))
      return { runId: null, error: data?.error?.message || `Erreur ${res.status}` }
    }

    const data = await res.json()
    return { runId: data.data?.id, error: null }
  } catch (err) {
    return { runId: null, error: `Erreur réseau — ${err.message}` }
  }
}

/**
 * Poll le statut d'un run Apify jusqu'à completion.
 * Retourne { status, datasetId, error }
 */
export async function waitForRun(runId, { interval = 3000, timeout = 120000 } = {}) {
  const token = getApifyToken()
  const start = Date.now()

  while (Date.now() - start < timeout) {
    try {
      const res = await fetch(`${APIFY_BASE}/actor-runs/${runId}?token=${token}`)
      if (!res.ok) return { status: 'FAILED', datasetId: null, error: `Erreur ${res.status}` }

      const data = await res.json()
      const run = data.data
      const status = run?.status

      if (status === 'SUCCEEDED') {
        return { status, datasetId: run.defaultDatasetId, error: null }
      }
      if (status === 'FAILED' || status === 'ABORTED' || status === 'TIMED-OUT') {
        return { status, datasetId: null, error: `Le scraping a échoué (${status}).` }
      }

      // Encore en cours — attendre
      await new Promise(r => setTimeout(r, interval))
    } catch (err) {
      return { status: 'FAILED', datasetId: null, error: `Erreur réseau — ${err.message}` }
    }
  }

  return { status: 'TIMEOUT', datasetId: null, error: 'Le scraping prend plus longtemps que prévu. Réessayez dans quelques minutes.' }
}

/**
 * Récupère les items d'un dataset Apify.
 * Retourne { items, error }
 */
export async function getDataset(datasetId) {
  const token = getApifyToken()

  try {
    const res = await fetch(`${APIFY_BASE}/datasets/${datasetId}/items?token=${token}`)
    if (!res.ok) return { items: null, error: `Erreur ${res.status}` }

    const items = await res.json()
    return { items, error: null }
  } catch (err) {
    return { items: null, error: `Erreur réseau — ${err.message}` }
  }
}

/**
 * Calcule le coût estimé d'un scan trends.
 */
export function estimateTrendsCost(count) {
  return (count * 0.004 + 0.03).toFixed(2)
}

/**
 * Récupère les infos d'usage Apify (plan + usage courant).
 * Retourne { planAmount, usageAmount, usagePercent, error }
 */
export async function fetchApifyUsage() {
  const token = getApifyToken()
  if (!token) return { planAmount: null, usageAmount: null, usagePercent: null, error: 'no_token' }

  try {
    const res = await fetch(`${APIFY_BASE}/users/me?token=${token}`)
    if (!res.ok) return { planAmount: null, usageAmount: null, usagePercent: null, error: `Erreur ${res.status}` }

    const data = await res.json()
    const user = data.data || data

    // Extraire le plan et l'usage depuis la réponse
    const plan = user.plan || {}
    const planAmount = plan.monthlyUsageCreditsUsd || plan.monthlyBasePriceUsd || null
    const usageAmount = plan.usageCreditsUsd ?? user.proxy?.groups?.[0]?.usageUsd ?? null

    // Fallback : essayer de trouver dans les limites
    if (planAmount !== null && usageAmount !== null) {
      const usagePercent = planAmount > 0 ? Math.round((usageAmount / planAmount) * 100) : 0
      return { planAmount, usageAmount, usagePercent, error: null }
    }

    // Structure alternative — certaines réponses Apify
    const monthlyUsage = user.currentMonthUsage || user.monthlyUsageUsd || usageAmount || 0
    const maxMonthly = user.limits?.maxMonthlyUsageUsd || planAmount || 0

    return {
      planAmount: maxMonthly || null,
      usageAmount: monthlyUsage,
      usagePercent: maxMonthly > 0 ? Math.round((monthlyUsage / maxMonthly) * 100) : null,
      error: null,
    }
  } catch (err) {
    return { planAmount: null, usageAmount: null, usagePercent: null, error: err.message }
  }
}
