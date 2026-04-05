/**
 * Service Gemini — Appel via le backend proxy (évite le CORS)
 * Le pipeline complet tourne côté serveur (server.js)
 */

export function getGeminiKey() {
  return localStorage.getItem('gemini_key') || ''
}

/**
 * Lance le pipeline d'analyse complet via le backend.
 * POST /api/analyze { videoUrl, geminiApiKey }
 * Le backend fait : TikWM → download → upload Gemini → polling → analyse → résumé
 * Retourne { report, summary, error }
 */
export async function runAnalysisPipeline(tiktokUrl, { onStep } = {}) {
  const geminiApiKey = getGeminiKey()
  if (!geminiApiKey) return { error: 'Clé API Gemini non configurée. Allez dans Settings.' }

  const steps = [
    'Récupération de la vidéo...',
    'Upload vers Gemini...',
    'Traitement vidéo...',
    'Analyse en cours...',
    'Génération du rapport...',
    'Rapport prêt !',
  ]

  // Indiquer l'avancement (estimation, le backend fait tout d'un bloc)
  if (onStep) onStep({ index: 0, label: steps[0], extra: '', total: steps.length })

  // Timer pour simuler la progression pendant que le backend travaille
  let stepIndex = 0
  const progressTimer = setInterval(() => {
    stepIndex = Math.min(stepIndex + 1, 4) // avancer jusqu'à l'étape 4 max
    if (onStep) onStep({ index: stepIndex, label: steps[stepIndex], extra: '', total: steps.length })
  }, 20000) // toutes les 20 secondes

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoUrl: tiktokUrl, geminiApiKey }),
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

    // Étape finale
    if (onStep) onStep({ index: 5, label: steps[5], extra: '', total: steps.length })

    return { report: data.report, summary: data.summary, error: null }
  } catch (err) {
    clearInterval(progressTimer)
    if (err.message?.includes('Failed to fetch')) {
      return { error: 'Le serveur backend n\'est pas démarré. Lancez "npm run server" dans un terminal.' }
    }
    return { error: `Erreur : ${err.message}` }
  }
}
