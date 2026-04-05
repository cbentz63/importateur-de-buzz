/**
 * Service Analyse — Frontend
 * Phase A (frontend) : Apify video downloader → récupérer l'URL du MP4
 * Phase B (backend)  : POST /api/analyze → Gemini upload + 2 appels V3 + Autopsie
 */

import { runVideoDownloader, waitForRun, getDataset } from './apify'
import { generateAllModelVariants } from '../config/model-templates'

export function getGeminiKey() {
  return localStorage.getItem('gemini_key') || ''
}

/**
 * Pipeline complet d'analyse V3.
 * 1. Frontend : Apify download → URL du MP4
 * 2. Backend  : download → upload Gemini → Appel 1 (analyse) → Appel 2 (cloning) → Autopsie FR
 * 3. Frontend : adaptation modèles (generateAllModelVariants)
 *
 * @returns {{ analysis, cloning, modelVariants, summary, error }}
 */
export async function runAnalysisPipeline(tiktokUrl, videoInfo, { onStep } = {}) {
  const geminiApiKey = getGeminiKey()
  if (!geminiApiKey) return { error: 'Clé API Gemini non configurée. Allez dans Settings.' }

  const steps = [
    '📥 Téléchargement de la vidéo...',
    '☁️ Upload vers Gemini...',
    '⏳ Traitement vidéo...',
    '🔍 Analyse technique IA...',
    '🎬 Génération prompts de recréation...',
    '📝 Autopsie du Buzz...',
    '⚙️ Adaptation modèles...',
    '✅ Rapport prêt !',
  ]
  const setStep = (i, extra = '') => {
    if (onStep) onStep({ index: i, label: steps[i], extra, total: steps.length })
  }

  // ─── PHASE A : Frontend — Apify Video Downloader ───

  setStep(0)
  const { runId, error: dlRunError } = await runVideoDownloader(tiktokUrl)
  if (dlRunError) return { error: `Téléchargement échoué : ${dlRunError}` }

  setStep(0, 'Polling Apify...')
  const { status, datasetId, error: waitError } = await waitForRun(runId, {
    interval: 5000,
    maxAttempts: 60,
    onProgress: (sec) => setStep(0, `${sec}s`),
  })
  if (waitError || status !== 'SUCCEEDED') {
    return { error: waitError || `Téléchargement échoué (${status}). La vidéo a peut-être été supprimée.` }
  }

  const { items, error: dataError } = await getDataset(datasetId)
  if (dataError || !items || items.length === 0) {
    return { error: dataError || 'Aucune donnée retournée par le downloader.' }
  }

  console.log('=== Résultat Apify Download ===', JSON.stringify(items[0], null, 2))

  const result = items[0]
  const videoDownloadUrl = result.fileUrl || result.downloadUrl || result.download?.url
    || result.videoUrl || result.video?.url || result.url || null

  if (!videoDownloadUrl) {
    console.error('[Analyse] Champs disponibles:', Object.keys(result))
    return { error: 'URL de téléchargement vidéo introuvable. Vérifiez les logs console.' }
  }

  // ─── PHASE B : Backend — Gemini pipeline V3 ───

  setStep(1)

  // Timer pour animer le stepper pendant l'attente backend (3-6 min avec 2 appels)
  let stepIndex = 1
  const progressTimer = setInterval(() => {
    stepIndex = Math.min(stepIndex + 1, 5)
    setStep(stepIndex)
  }, 30000)

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoDownloadUrl, geminiApiKey, videoInfo }),
    })

    clearInterval(progressTimer)

    const responseText = await res.text()
    let data
    try { data = JSON.parse(responseText) } catch {
      console.error('[Analyse] Réponse non-JSON:', responseText.slice(0, 500))
      return { error: `Erreur serveur ${res.status}. Réponse : ${responseText.slice(0, 200)}` }
    }

    if (!res.ok || data.error) {
      const errorMsg = data.error || `Erreur serveur ${res.status}`
      const details = data.details ? `\n${data.details}` : ''
      const step = data.step !== undefined ? ` (étape ${data.step})` : ''
      return { analysis: data.analysis || null, cloning: data.cloning || null, summary: data.summary || null, error: `${errorMsg}${step}${details}` }
    }

    // Debug : loguer la structure reçue du backend
    console.log('=== ANALYSE V3 — Clés reçues ===', data.analysis ? Object.keys(data.analysis) : 'null')
    console.log('=== ANALYSE V3 — JSON complet ===', JSON.stringify(data.analysis, null, 2)?.slice(0, 3000))
    console.log('=== CLONING V3 — Clés reçues ===', data.cloning ? Object.keys(data.cloning) : 'null')

    // ─── PHASE C : Frontend — Adaptation modèles ───

    setStep(6)
    let modelVariants = null
    if (data.cloning?.cloning_prompts) {
      try {
        modelVariants = data.cloning.cloning_prompts.map(clip => ({
          shot_number: clip.shot_number,
          variants: generateAllModelVariants(clip),
        }))
        console.log('[Analyse] Adaptation modèles OK :', modelVariants.length, 'clips adaptés')
      } catch (err) {
        console.warn('[Analyse] Adaptation modèles échouée (non bloquant):', err.message)
      }
    }

    setStep(7)
    return {
      analysis: data.analysis,
      cloning: data.cloning,
      cloningError: data.cloningError,
      modelVariants,
      summary: data.summary,
      error: null,
    }
  } catch (err) {
    clearInterval(progressTimer)
    if (err.message?.includes('Failed to fetch')) {
      return { error: 'Le serveur backend n\'est pas démarré. Lancez "npm run server" dans un terminal.' }
    }
    return { error: `Erreur : ${err.message}` }
  }
}
