/**
 * Service Analyse — Frontend
 * Phase A (frontend) : check cache Supabase → Apify video downloader → URL du MP4
 * Phase B (backend)  : POST /api/analyze → Gemini upload + 2 appels V3 + Autopsie
 * Phase C (frontend) : adaptation modèles + sauvegarde Supabase
 */

import { runVideoDownloader, waitForRun, getDataset } from './apify'
import { generateAllModelVariants } from '../config/model-templates'
import { getSupabase } from '../lib/supabase'

export function getGeminiKey() {
  return localStorage.getItem('gemini_key') || ''
}

/**
 * Vérifie si une analyse existe déjà en base Supabase pour cette URL.
 * Retourne l'analyse stockée ou null.
 */
export async function checkAnalysisCache(tiktokUrl) {
  const supabase = getSupabase()
  if (!supabase) return null

  try {
    const { data, error } = await supabase
      .from('video_analyses')
      .select('*')
      .eq('tiktok_url', tiktokUrl)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (error || !data) return null
    return data
  } catch {
    return null
  }
}

/**
 * Sauvegarde une analyse dans Supabase.
 */
async function saveAnalysisToSupabase(tiktokUrl, videoInfo, analysis, cloning, summary, videoDownloadUrl) {
  const supabase = getSupabase()
  if (!supabase || !analysis) return

  try {
    // Extraire le video ID de l'URL TikTok
    const videoIdMatch = tiktokUrl.match(/video\/(\d+)/)
    const tiktokVideoId = videoIdMatch ? videoIdMatch[1] : null

    await supabase.from('video_analyses').upsert({
      tiktok_url: tiktokUrl,
      tiktok_video_id: tiktokVideoId,
      account_name: videoInfo?.account || null,
      video_metadata: videoInfo || null,
      video_download_url: videoDownloadUrl || null,
      analysis,
      cloning: cloning || null,
      summary: summary || null,
      priority_score: videoInfo?.score || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'tiktok_url' })
    console.log('[Analyse] Sauvegardé/mis à jour dans Supabase')
  } catch (err) {
    console.warn('[Analyse] Sauvegarde Supabase échouée (non bloquant):', err.message)
  }
}

/**
 * Pipeline complet d'analyse V3.
 * @param {object} options
 * @param {boolean} options.forceRefresh — ignorer le cache et relancer l'analyse
 */
export async function runAnalysisPipeline(tiktokUrl, videoInfo, { onStep, forceRefresh = false, signal } = {}) {
  const geminiApiKey = getGeminiKey()
  if (!geminiApiKey) return { error: 'Clé API Gemini non configurée. Allez dans Settings.' }

  const steps = [
    '📥 Téléchargement de la vidéo...',
    '☁️ Upload vers Gemini...',
    '⏳ Traitement vidéo...',
    '🎵 Analyse Audio & Hook...',
    '🎨 Analyse Visuelle...',
    '📖 Analyse Narrative...',
    '📝 Autopsie du Buzz...',
    '🎬 Prompts de recréation...',
    '⚙️ Adaptation modèles...',
    '✅ Rapport prêt !',
  ]
  const setStep = (i, extra = '') => {
    if (onStep) onStep({ index: i, label: steps[i], extra, total: steps.length })
  }

  // ─── PHASE 0 : Vérifier le cache Supabase ───
  if (!forceRefresh) {
    const cached = await checkAnalysisCache(tiktokUrl)
    if (cached?.analysis) {
      console.log('[Analyse] Chargé depuis le cache Supabase (créé le', cached.created_at, ')')
      setStep(9) // Rapport prêt
      return {
        analysisId: cached.id,
        analysis: cached.analysis,
        cloning: cached.cloning,
        summary: cached.summary,
        modelVariants: null,
        cached: true,
        cachedAt: cached.created_at,
        error: null,
      }
    }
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

  const result = items[0]
  const videoDownloadUrl = result.fileUrl || result.downloadUrl || result.download?.url
    || result.videoUrl || result.video?.url || result.url || null

  if (!videoDownloadUrl) {
    return { error: 'URL de téléchargement vidéo introuvable.' }
  }

  // ─── PHASE B : Backend — Gemini pipeline V3 ───

  setStep(1)
  let stepIndex = 1
  // Timer ajusté pour le mode séquentiel (free tier Gemini : ~45s par étape avec délai 15s)
  // En mode parallèle (plan payant), l'analyse termine avant que le timer arrive au bout
  const progressTimer = setInterval(() => {
    stepIndex = Math.min(stepIndex + 1, 7) // avance jusqu'à l'étape 7 (Prompts)
    setStep(stepIndex)
  }, 45000)

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoDownloadUrl, geminiApiKey, videoInfo }),
      signal,
    })

    clearInterval(progressTimer)

    const responseText = await res.text()
    let data
    try { data = JSON.parse(responseText) } catch {
      // Réponse non-JSON : très probablement une page HTML d'erreur du proxy (502/504)
      if (responseText.trim().startsWith('<')) {
        return { error: 'Le serveur n\'a pas répondu correctement. Réessaie dans quelques secondes.', errorCode: 'PROXY_ERROR' }
      }
      return { error: `Erreur serveur ${res.status}. Réponse : ${responseText.slice(0, 200)}` }
    }

    // HTTP 202 : analyse déjà en cours côté backend (dédup in-flight)
    if (res.status === 202 && data.code === 'IN_PROGRESS') {
      return { error: data.message || 'Analyse déjà en cours, patience...', errorCode: 'IN_PROGRESS' }
    }

    if (!res.ok || data.error) {
      const errorMsg = data.error || `Erreur serveur ${res.status}`
      const details = data.details ? `\n${data.details}` : ''
      const step = data.step !== undefined ? ` (étape ${data.step})` : ''
      return {
        analysis: data.analysis || null,
        cloning: data.cloning || null,
        summary: data.summary || null,
        error: `${errorMsg}${step}${details}`,
        errorCode: data.code || null,
      }
    }

    // ─── PHASE C : Frontend — Adaptation modèles + sauvegarde ───

    setStep(8) // Adaptation modèles
    let modelVariants = null
    if (data.cloning?.cloning_prompts) {
      try {
        modelVariants = data.cloning.cloning_prompts.map(clip => ({
          shot_number: clip.shot_number,
          variants: generateAllModelVariants(clip),
        }))
      } catch (err) {
        console.warn('[Analyse] Adaptation modèles échouée:', err.message)
      }
    }

    // Sauvegarder dans Supabase (non bloquant) — inclut l'URL MP4 pour la recréation
    saveAnalysisToSupabase(tiktokUrl, videoInfo, data.analysis, data.cloning, data.summary, videoDownloadUrl)

    setStep(9) // Rapport prêt
    return {
      analysis: data.analysis,
      cloning: data.cloning,
      cloningError: data.cloningError,
      modelVariants,
      summary: data.summary,
      cached: false,
      error: null,
    }
  } catch (err) {
    clearInterval(progressTimer)
    // Abort par l'utilisateur (navigation, démontage, retry) — pas une vraie erreur
    if (err.name === 'AbortError') {
      return { error: null, aborted: true }
    }
    if (err.message?.includes('Failed to fetch')) {
      return { error: 'Le serveur backend n\'est pas démarré. Lancez "npm run server" dans un terminal.' }
    }
    return { error: `Erreur : ${err.message}` }
  }
}
