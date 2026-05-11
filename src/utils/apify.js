/**
 * Service API Apify — Scraping TikTok
 */

// Mettre à `true` pour revenir au downloader précédent en cas de pépin sur le nouvel actor.
const USE_LEGACY_DOWNLOADER = false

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
      body.hashtags = hashtags
    } else if (searchQueries) {
      body.searchQueries = searchQueries
      body.searchSection = '/video'
      body.searchSorting = String(searchSorting ?? '0')
      body.searchDatePosted = String(searchDatePosted ?? '0')
    }

    console.log('=== BODY APIFY SEARCH ===', JSON.stringify(body, null, 2))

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
 * @param {string} runId
 * @param {object} options
 * @param {number} options.interval — intervalle de polling en ms (défaut 5s)
 * @param {number} options.maxAttempts — nombre max de tentatives (défaut 60 = 5 min)
 * @param {function} options.onProgress — callback(elapsedSeconds) appelé à chaque poll
 * @param {object} options.signal — AbortController.signal pour annulation
 * Retourne { status, datasetId, error }
 */
export async function waitForRun(runId, { interval = 5000, maxAttempts = 60, onProgress, signal } = {}) {
  const token = getApifyToken()
  const start = Date.now()

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // Vérifier annulation
    if (signal?.aborted) {
      return { status: 'ABORTED', datasetId: null, error: 'Recherche annulée.' }
    }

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

      // Callback progression
      if (onProgress) onProgress(Math.round((Date.now() - start) / 1000))

      // Attendre avant le prochain poll
      await new Promise(r => setTimeout(r, interval))
    } catch (err) {
      return { status: 'FAILED', datasetId: null, error: `Erreur réseau — ${err.message}` }
    }
  }

  const elapsed = Math.round((Date.now() - start) / 1000)
  return { status: 'TIMEOUT', datasetId: null, error: `Timeout après ${elapsed}s. Réessayez avec moins de résultats.` }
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
 * Lance le TikTok Video Downloader en mode async.
 * Actor actif : apihours/tiktok-video-downloader (flag USE_LEGACY_DOWNLOADER pour rollback).
 * Retourne { runId, error }
 */
export async function runVideoDownloader(tiktokUrl) {
  const token = getApifyToken()
  if (!token) return { runId: null, error: 'Token Apify non configuré.' }

  // Rejeter les short links vm.tiktok.com (non supportés par le nouvel actor)
  if (/^https?:\/\/vm\.tiktok\.com\//i.test(tiktokUrl)) {
    return {
      runId: null,
      error: 'Les liens raccourcis vm.tiktok.com ne sont pas supportés. Utilise l\'URL complète (www.tiktok.com/@user/video/...).',
    }
  }

  const actorSlug = USE_LEGACY_DOWNLOADER
    ? 'dltik~tiktok-video-downloader'
    : 'apihours~tiktok-video-downloader'

  const body = USE_LEGACY_DOWNLOADER
    ? { url: tiktokUrl, output: 'mp4' }
    : { url: tiktokUrl }

  try {
    console.log(`=== BODY APIFY DOWNLOAD (${actorSlug}) ===`, JSON.stringify(body, null, 2))

    const res = await fetch(`${APIFY_BASE}/acts/${actorSlug}/runs?token=${token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      console.log('[Apify Download] Erreur:', JSON.stringify(data, null, 2))
      return { runId: null, error: data?.error?.message || `Erreur ${res.status}` }
    }

    const data = await res.json()
    return { runId: data.data?.id, error: null }
  } catch (err) {
    return { runId: null, error: `Erreur réseau — ${err.message}` }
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
