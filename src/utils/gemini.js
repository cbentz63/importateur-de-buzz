/**
 * Service Gemini — Pipeline d'analyse vidéo TikTok
 * TikWM → Gemini File API → Prompt V3 → Résumé FR
 */

const GEMINI_BASE = 'https://generativelanguage.googleapis.com'

export function getGeminiKey() {
  return localStorage.getItem('gemini_key') || ''
}

// ─── Prompt V3 : Analyse vidéo complète ───
const PROMPT_V3 = `You are a TikTok video analyst specialized in viral content reverse-engineering. Analyze this video moment by moment and return a strict JSON object with exactly 12 sections. All timestamps must be integers (not strings). Be extremely detailed and specific.

{
  "video_overview": {
    "duration_seconds": "<int>",
    "category": "<string>",
    "mood": "<string>",
    "primary_language": "<string>",
    "scene_count": "<int>",
    "has_voice": "<bool>",
    "has_music": "<bool>",
    "has_text_overlays": "<bool>"
  },
  "hook_analysis": {
    "start_sec": "<int>",
    "end_sec": "<int>",
    "hook_type": "<string: visual_shock|question|mystery|transformation|challenge|controversy|trend_hijack>",
    "description": "<detailed description of what happens in the first 3 seconds>",
    "psychological_trigger": "<string: curiosity|fear_of_missing_out|social_proof|surprise|identification>",
    "hook_score": "<int 0-100>"
  },
  "narrative_structure": {
    "type": "<string: before_after|problem_solution|story_arc|list|tutorial|reaction|day_in_life|challenge>",
    "beats": ["<beat 1>", "<beat 2>"],
    "twist": "<string or null>",
    "loop_potential": "<string: high|medium|low with explanation>"
  },
  "character_bible": {
    "characters": [
      {
        "id": "<string>",
        "name_or_role": "<string>",
        "appearance": "<detailed physical description>",
        "clothing_per_scene": [{"scene": "<int>", "outfit": "<detailed clothing description>"}],
        "emotional_arc": "<string>"
      }
    ]
  },
  "shot_list": [
    {
      "shot_number": "<int>",
      "start_sec": "<int>",
      "end_sec": "<int>",
      "camera": "<string: close_up|medium|wide|overhead|pov|tracking>",
      "lighting": "<string>",
      "action": "<detailed description of what happens>",
      "on_screen_text": "<string or null>",
      "audio": "<string: description of audio at this moment>",
      "continuity_notes": "<string>"
    }
  ],
  "audio_analysis": {
    "genre": "<string>",
    "role": "<string: background|driving|emotional|comedic>",
    "voice_language": "<string or null>",
    "beat_sync": "<string>"
  },
  "editing_rhythm": {
    "avg_cuts_per_5s": "<float>",
    "pacing": "<string: fast|medium|slow|variable>",
    "transitions": ["<transition type 1>", "<transition type 2>"]
  },
  "retention_mechanics": {
    "estimated_completion_rate": "<string>",
    "techniques": ["<technique 1>", "<technique 2>"],
    "rewatch_triggers": ["<trigger 1>", "<trigger 2>"]
  },
  "engagement_drivers": {
    "like_triggers": ["<why someone would like>"],
    "save_triggers": ["<why someone would save>"],
    "share_triggers": ["<why someone would share>"],
    "comment_triggers": ["<why someone would comment>"]
  },
  "faithful_clone_blueprint": {
    "global_style": "<string>",
    "negative_prompt": "<string>",
    "clip_plan": [
      {
        "clip_number": "<int>",
        "start_sec": "<int>",
        "end_sec": "<int>",
        "ai_video_prompt": "<detailed prompt for Kling/Seedance>"
      }
    ]
  },
  "smart_clone_concept": {
    "core_invariants": ["<what must stay the same>"],
    "variations": ["<what can be changed>"],
    "reskin_idea": "<concrete example>"
  },
  "brand_adaptation": {
    "transferable_mechanic": "<string>",
    "product_insertion": "<string>",
    "cta": "<string>"
  }
}

Return ONLY the JSON object. No markdown fences, no preamble, no explanation.`

// ─── Prompt FR : Autopsie du Buzz ───
function buildFrenchPrompt(analysisJson) {
  return `You are a cynical, ROI-focused marketing analyst writing for NANAKIA, a French e-commerce training company. Based on the following TikTok video analysis JSON, write a French marketing summary called "Autopsie du Buzz".

RULES:
- Output in FRENCH only
- Markdown format
- 350 to 500 words maximum
- Tone: clinical, anti-bullshit, ROI-focused. NOT a film commentary.
- Do NOT include any numerical score (no "85/100"). The score stays in the technical JSON only.
- Focus on what is ACTIONABLE for an e-commerce entrepreneur.

STRUCTURE (6 sections):
## Verdict express
One paragraph. What makes this video work in one sentence. Name the dominant engine (emotion, curiosity, social proof, etc.)

## Le Hook
Analyze the first 3 seconds. What grabs attention and why. Do NOT mention the hook score number.

## Rétention & Engagement
What keeps viewers watching until the end. What triggers saves and shares specifically.

## À copier / À ne pas copier
The most valuable section. Two clear lists:
- ✅ À copier : the transferable mechanics (be specific, not generic)
- ❌ À ne pas copier : what only works because of this specific creator/context

## 3 pistes concrètes d'adaptation
Three concrete paths to adapt this video concept:
1. Produit physique (e-commerce) — with specific example
2. Santé / Beauté — with specific example
3. SaaS / Digital — with specific example

## Et maintenant ?
A psychological bridge using loss aversion: "You now know WHY this video works. But knowing is not doing. The gap between analysis and execution is where most entrepreneurs lose money..."

Here is the analysis JSON:
${JSON.stringify(analysisJson)}`
}

// ─── Étape 1 : TikWM — vidéo sans watermark ───
export async function fetchVideoFromTikWM(tiktokUrl) {
  try {
    const res = await fetch('https://www.tikwm.com/api/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: tiktokUrl, hd: 1 }),
    })
    if (!res.ok) throw new Error(`TikWM erreur ${res.status}`)
    const data = await res.json()
    const videoUrl = data?.data?.hdplay || data?.data?.play
    if (!videoUrl) throw new Error('Aucune URL vidéo retournée par TikWM')
    return { videoUrl, error: null }
  } catch (err) {
    return { videoUrl: null, error: `Impossible de récupérer la vidéo : ${err.message}` }
  }
}

// ─── Étape 2 : Télécharger le MP4 ───
export async function downloadVideo(videoUrl) {
  try {
    const res = await fetch(videoUrl)
    if (!res.ok) throw new Error(`Erreur ${res.status}`)
    const blob = await res.blob()
    return { blob, error: null }
  } catch (err) {
    return { blob: null, error: `Téléchargement échoué : ${err.message}` }
  }
}

// ─── Étape 3 : Upload vers Gemini File API ───
export async function uploadToGemini(blob) {
  const key = getGeminiKey()
  if (!key) return { fileUri: null, error: 'Clé API Gemini non configurée.' }

  try {
    const res = await fetch(`${GEMINI_BASE}/upload/v1beta/files?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'video/mp4' },
      body: blob,
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data?.error?.message || `Erreur ${res.status}`)
    }
    const data = await res.json()
    const fileUri = data?.file?.uri
    if (!fileUri) throw new Error('Aucun file URI retourné')
    return { fileUri, error: null }
  } catch (err) {
    return { fileUri: null, error: `Upload Gemini échoué : ${err.message}` }
  }
}

// ─── Étape 4 : Attendre que Gemini traite le fichier ───
export async function waitForFileProcessing(fileUri, { onProgress } = {}) {
  const key = getGeminiKey()
  const start = Date.now()

  for (let i = 0; i < 24; i++) { // max 2 minutes (24 * 5s)
    try {
      const res = await fetch(`${GEMINI_BASE}/v1beta/${fileUri}?key=${key}`)
      if (!res.ok) throw new Error(`Erreur ${res.status}`)
      const data = await res.json()
      if (data.state === 'ACTIVE') return { ready: true, error: null }
      if (data.state === 'FAILED') return { ready: false, error: 'Gemini a échoué à traiter le fichier.' }
      if (onProgress) onProgress(Math.round((Date.now() - start) / 1000))
      await new Promise(r => setTimeout(r, 5000))
    } catch (err) {
      return { ready: false, error: `Erreur polling fichier : ${err.message}` }
    }
  }
  return { ready: false, error: 'Timeout : le fichier met trop longtemps à être traité.' }
}

// ─── Étape 5 : Appel Gemini — Analyse vidéo (Prompt V3) ───
export async function analyzeVideo(fileUri, maxRetries = 3) {
  const key = getGeminiKey()

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const res = await fetch(`${GEMINI_BASE}/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { fileData: { mimeType: 'video/mp4', fileUri } },
              { text: PROMPT_V3 },
            ],
          }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        console.log(`[Gemini] Tentative ${attempt + 1} échouée:`, data?.error?.message)
        if (attempt < maxRetries - 1) { await new Promise(r => setTimeout(r, 15000)); continue }
        throw new Error(data?.error?.message || `Erreur ${res.status}`)
      }

      const data = await res.json()
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
      if (!text) throw new Error('Pas de réponse texte de Gemini')

      // Parser le JSON (nettoyer les éventuels markdown fences)
      const cleaned = text.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim()
      try {
        return { report: JSON.parse(cleaned), error: null }
      } catch {
        // Tenter réparation JSON tronqué
        try {
          let repaired = cleaned
          const opens = (repaired.match(/\{/g) || []).length
          const closes = (repaired.match(/\}/g) || []).length
          for (let j = 0; j < opens - closes; j++) repaired += '}'
          const openBr = (repaired.match(/\[/g) || []).length
          const closeBr = (repaired.match(/\]/g) || []).length
          for (let j = 0; j < openBr - closeBr; j++) repaired += ']'
          return { report: JSON.parse(repaired), error: null }
        } catch {
          if (attempt < maxRetries - 1) { await new Promise(r => setTimeout(r, 15000)); continue }
          return { report: null, error: 'Réponse Gemini invalide (JSON malformé).' }
        }
      }
    } catch (err) {
      if (attempt < maxRetries - 1) { await new Promise(r => setTimeout(r, 15000)); continue }
      return { report: null, error: `Analyse échouée après ${maxRetries} tentatives : ${err.message}` }
    }
  }
}

// ─── Étape 7 : Résumé FR "Autopsie du Buzz" ───
export async function generateFrenchSummary(analysisReport) {
  const key = getGeminiKey()

  try {
    const res = await fetch(`${GEMINI_BASE}/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: buildFrenchPrompt(analysisReport) }],
        }],
      }),
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      throw new Error(data?.error?.message || `Erreur ${res.status}`)
    }

    const data = await res.json()
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) throw new Error('Pas de réponse')
    return { summary: text, error: null }
  } catch (err) {
    return { summary: null, error: `Résumé échoué : ${err.message}` }
  }
}

// ─── Pipeline complet ───
export async function runAnalysisPipeline(tiktokUrl, { onStep } = {}) {
  const steps = [
    'Récupération de la vidéo...',
    'Upload vers Gemini...',
    'Traitement vidéo...',
    'Analyse en cours...',
    'Génération du rapport...',
    'Rapport prêt !',
  ]

  const setStep = (i, extra = '') => {
    if (onStep) onStep({ index: i, label: steps[i], extra, total: steps.length })
  }

  // 1. TikWM
  setStep(0)
  const { videoUrl, error: tikwmError } = await fetchVideoFromTikWM(tiktokUrl)
  if (tikwmError) return { error: tikwmError }

  // 2. Télécharger
  setStep(0, 'Téléchargement...')
  const { blob, error: dlError } = await downloadVideo(videoUrl)
  if (dlError) return { error: dlError }

  // 3. Upload Gemini
  setStep(1)
  const { fileUri, error: uploadError } = await uploadToGemini(blob)
  if (uploadError) return { error: uploadError }

  // 4. Attendre traitement
  setStep(2)
  const { ready, error: processError } = await waitForFileProcessing(fileUri, {
    onProgress: (sec) => setStep(2, `${sec}s`),
  })
  if (!ready) return { error: processError }

  // 5. Analyse Prompt V3
  setStep(3)
  const { report, error: analyzeError } = await analyzeVideo(fileUri)
  if (analyzeError) return { error: analyzeError }

  // 6. Résumé FR
  setStep(4)
  const { summary, error: summaryError } = await generateFrenchSummary(report)
  if (summaryError) return { error: summaryError, report }

  // Done
  setStep(5)
  return { report, summary, error: null }
}
