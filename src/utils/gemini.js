/**
 * Service Analyse — Frontend
 * Phase A (frontend) : Apify video downloader → récupérer l'URL du MP4
 * Phase B (backend)  : POST /api/analyze → Gemini upload + analyse + résumé
 */

import { runVideoDownloader, waitForRun, getDataset } from './apify'

export function getGeminiKey() {
  return localStorage.getItem('gemini_key') || ''
}

/**
 * Pipeline complet d'analyse.
 * 1. Frontend : Apify download → URL du MP4
 * 2. Backend  : download MP4 → upload Gemini → analyse → résumé
 *
 * @param {string} tiktokUrl — URL de la vidéo TikTok
 * @param {object} videoInfo — méta de la vidéo (account, views, score, etc.)
 * @param {function} onStep — callback({ index, label, extra, total })
 * @returns {{ report, summary, error }}
 */
export async function runAnalysisPipeline(tiktokUrl, videoInfo, { onStep } = {}) {
  const geminiApiKey = getGeminiKey()
  if (!geminiApiKey) return { error: 'Clé API Gemini non configurée. Allez dans Settings.' }

  const steps = [
    '📥 Téléchargement de la vidéo...',
    '☁️ Upload vers Gemini...',
    '⏳ Traitement vidéo...',
    '🔍 Analyse IA en cours...',
    '📝 Génération du rapport...',
    '✅ Rapport prêt !',
  ]
  const setStep = (i, extra = '') => {
    if (onStep) onStep({ index: i, label: steps[i], extra, total: steps.length })
  }

  // ─── PHASE A : Frontend — Apify Video Downloader ───

  // A1. Lancer le downloader
  setStep(0)
  const { runId, error: dlRunError } = await runVideoDownloader(tiktokUrl)
  if (dlRunError) return { error: `Téléchargement échoué : ${dlRunError}` }

  // A2. Polling Apify
  setStep(0, 'Polling Apify...')
  const { status, datasetId, error: waitError } = await waitForRun(runId, {
    interval: 5000,
    maxAttempts: 60,
    onProgress: (sec) => setStep(0, `${sec}s`),
  })
  if (waitError || status !== 'SUCCEEDED') {
    return { error: waitError || `Téléchargement échoué (${status}). La vidéo a peut-être été supprimée.` }
  }

  // A3. Récupérer le résultat
  const { items, error: dataError } = await getDataset(datasetId)
  if (dataError || !items || items.length === 0) {
    return { error: dataError || 'Aucune donnée retournée par le downloader.' }
  }

  // Logger la structure pour debug
  console.log('=== Résultat Apify Download ===', JSON.stringify(items[0], null, 2))

  // Extraire l'URL du MP4 — chercher dans plusieurs champs possibles
  const result = items[0]
  const videoDownloadUrl = result.downloadUrl || result.download?.url || result.videoUrl
    || result.video?.url || result.url || result.hdplay || result.play || null

  if (!videoDownloadUrl) {
    console.error('[Analyse] Champs disponibles:', Object.keys(result))
    return { error: 'URL de téléchargement vidéo introuvable dans les résultats Apify. Vérifiez les logs console.' }
  }

  console.log('[Analyse] URL MP4:', videoDownloadUrl.slice(0, 100))

  // ─── PHASE B : Backend — Gemini upload + analyse ───

  setStep(1)

  // Timer pour animer le stepper pendant l'attente du backend (1-3 min)
  let stepIndex = 1
  const progressTimer = setInterval(() => {
    stepIndex = Math.min(stepIndex + 1, 4)
    setStep(stepIndex)
  }, 25000)

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoDownloadUrl, geminiApiKey, videoInfo }),
    })

    clearInterval(progressTimer)

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      return { error: data?.error || `Erreur serveur ${res.status}` }
    }

    const data = await res.json()
    if (data.error) {
      const details = data.details ? `\n${data.details}` : ''
      return { report: data.report || null, summary: data.summary || null, error: `${data.error}${details}`, step: data.step }
    }

    setStep(5)
    return { report: data.report, summary: data.summary, error: null }
  } catch (err) {
    clearInterval(progressTimer)
    if (err.message?.includes('Failed to fetch')) {
      return { error: 'Le serveur backend n\'est pas démarré. Lancez "npm run server" dans un terminal.' }
    }
    return { error: `Erreur : ${err.message}` }
  }
}
