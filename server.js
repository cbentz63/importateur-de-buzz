import express from 'express'
import cors from 'cors'

const app = express()
app.use(cors())
app.use(express.json({ limit: '100mb' }))

const GEMINI_BASE = 'https://generativelanguage.googleapis.com'

// ─── Route unique : pipeline d'analyse complet ───
// POST /api/analyze
// Body: { videoUrl, geminiApiKey }
// Retourne: { report, summary, error }
app.post('/api/analyze', async (req, res) => {
  const { videoUrl, geminiApiKey } = req.body
  if (!videoUrl || !geminiApiKey) {
    return res.status(400).json({ error: 'videoUrl et geminiApiKey requis.', step: 0 })
  }

  // Timeout long (5 min)
  req.setTimeout(300000)
  res.setTimeout(300000)

  let mp4Url, videoBuffer, fileUri, report, summary

  // ─── ÉTAPE 1 : TikWM ───
  console.log('=== ÉTAPE 1 : TikWM ===', videoUrl)
  try {
    const tikwmRes = await fetch('https://www.tikwm.com/api/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `url=${encodeURIComponent(videoUrl)}&hd=1`,
    })
    const tikwmText = await tikwmRes.text()
    console.log('=== Réponse TikWM (status', tikwmRes.status, ') ===', tikwmText.slice(0, 500))

    let tikwmData
    try { tikwmData = JSON.parse(tikwmText) } catch {
      return res.json({ error: 'TikWM a retourné une réponse invalide (pas du JSON).', details: tikwmText.slice(0, 200), step: 1 })
    }

    mp4Url = tikwmData?.data?.hdplay || tikwmData?.data?.play
    if (!mp4Url) {
      console.log('=== TikWM data ===', JSON.stringify(tikwmData?.data, null, 2)?.slice(0, 500))
      return res.json({ error: 'TikWM : aucune URL vidéo trouvée. La vidéo a peut-être été supprimée.', details: tikwmData?.msg || 'Champ hdplay/play absent', step: 1 })
    }
    console.log('=== TikWM OK ===', { mp4Url: mp4Url.slice(0, 80) + '...' })
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 1 TikWM ===', err.message)
    return res.json({ error: 'Impossible de récupérer la vidéo via TikWM.', details: err.message, step: 1 })
  }

  // ─── ÉTAPE 2 : Download MP4 ───
  console.log('=== ÉTAPE 2 : Download MP4 ===')
  try {
    const videoRes = await fetch(mp4Url)
    if (!videoRes.ok) throw new Error(`HTTP ${videoRes.status} ${videoRes.statusText}`)
    videoBuffer = await videoRes.arrayBuffer()
    console.log('=== Download OK ===', { size: `${(videoBuffer.byteLength / 1024 / 1024).toFixed(1)} MB` })
    if (videoBuffer.byteLength < 1000) {
      return res.json({ error: 'Fichier vidéo trop petit (probablement une erreur TikWM).', details: `${videoBuffer.byteLength} bytes`, step: 2 })
    }
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 2 Download ===', err.message)
    return res.json({ error: 'Téléchargement de la vidéo échoué.', details: err.message, step: 2 })
  }

  // ─── ÉTAPE 3 : Upload Gemini ───
  console.log('=== ÉTAPE 3 : Upload Gemini ===')
  try {
    const uploadRes = await fetch(`${GEMINI_BASE}/upload/v1beta/files?key=${geminiApiKey}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'video/mp4',
        'X-Goog-Upload-Protocol': 'raw',
      },
      body: Buffer.from(videoBuffer),
    })
    const uploadText = await uploadRes.text()
    console.log('=== Réponse Upload Gemini (status', uploadRes.status, ') ===', uploadText.slice(0, 300))

    if (!uploadRes.ok) {
      return res.json({ error: 'Upload vidéo vers Gemini échoué. Vérifiez votre clé API.', details: uploadText.slice(0, 200), step: 3 })
    }

    let uploadData
    try { uploadData = JSON.parse(uploadText) } catch {
      return res.json({ error: 'Réponse Gemini upload invalide.', details: uploadText.slice(0, 200), step: 3 })
    }
    fileUri = uploadData?.file?.uri
    if (!fileUri) {
      return res.json({ error: 'Gemini n\'a pas retourné de file URI.', details: JSON.stringify(uploadData).slice(0, 200), step: 3 })
    }
    console.log('=== Upload OK ===', { fileUri })
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 3 Upload ===', err.message)
    return res.json({ error: 'Erreur lors de l\'upload vers Gemini.', details: err.message, step: 3 })
  }

  // ─── ÉTAPE 4 : Polling file status ───
  console.log('=== ÉTAPE 4 : Polling file status ===')
  try {
    let fileReady = false
    for (let i = 0; i < 30; i++) {
      const statusRes = await fetch(`${GEMINI_BASE}/v1beta/${fileUri}?key=${geminiApiKey}`)
      if (!statusRes.ok) throw new Error(`Polling erreur HTTP ${statusRes.status}`)
      const statusData = await statusRes.json()
      console.log(`  Poll ${i + 1}/30 : state = ${statusData.state}`)
      if (statusData.state === 'ACTIVE') { fileReady = true; break }
      if (statusData.state === 'FAILED') throw new Error('Gemini a échoué à traiter le fichier vidéo.')
      await new Promise(r => setTimeout(r, 5000))
    }
    if (!fileReady) throw new Error('Timeout : le fichier est toujours en traitement après 2.5 min.')
    console.log('=== File ACTIVE ===')
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 4 Polling ===', err.message)
    return res.json({ error: 'Traitement vidéo par Gemini échoué.', details: err.message, step: 4 })
  }

  // ─── ÉTAPE 5 : Analyse Prompt V3 ───
  console.log('=== ÉTAPE 5 : Analyse Gemini ===')
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      console.log(`  Tentative ${attempt + 1}/3...`)
      const analyzeRes = await fetch(`${GEMINI_BASE}/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [
            { fileData: { mimeType: 'video/mp4', fileUri } },
            { text: PROMPT_V3 },
          ] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      })

      if (!analyzeRes.ok) {
        const errData = await analyzeRes.json().catch(() => ({}))
        console.log(`  Erreur ${analyzeRes.status} :`, errData?.error?.message)
        if (attempt < 2) { await new Promise(r => setTimeout(r, 15000)); continue }
        throw new Error(errData?.error?.message || `Erreur ${analyzeRes.status}`)
      }

      const analyzeData = await analyzeRes.json()
      const text = analyzeData?.candidates?.[0]?.content?.parts?.[0]?.text
      if (!text) {
        console.log('  Pas de texte dans la réponse:', JSON.stringify(analyzeData).slice(0, 300))
        if (attempt < 2) { await new Promise(r => setTimeout(r, 15000)); continue }
        throw new Error('Gemini n\'a retourné aucun texte.')
      }

      console.log('  Réponse Gemini (premiers 200 chars):', text.slice(0, 200))
      const cleaned = text.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim()

      try {
        report = JSON.parse(cleaned)
      } catch {
        let repaired = cleaned
        const opens = (repaired.match(/\{/g) || []).length
        const closes = (repaired.match(/\}/g) || []).length
        for (let j = 0; j < opens - closes; j++) repaired += '}'
        const openBr = (repaired.match(/\[/g) || []).length
        const closeBr = (repaired.match(/\]/g) || []).length
        for (let j = 0; j < openBr - closeBr; j++) repaired += ']'
        try { report = JSON.parse(repaired) } catch {
          console.log('  JSON irréparable:', cleaned.slice(0, 300))
          if (attempt < 2) { await new Promise(r => setTimeout(r, 15000)); continue }
          throw new Error('Réponse Gemini invalide (JSON malformé).')
        }
      }
      console.log('=== Analyse OK ===', { sections: Object.keys(report) })
      break
    }
    if (!report) throw new Error('Analyse échouée après 3 tentatives.')
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 5 Analyse ===', err.message)
    return res.json({ error: 'Analyse Gemini échouée.', details: err.message, step: 5 })
  }

  // ─── ÉTAPE 6 : Résumé FR ───
  console.log('=== ÉTAPE 6 : Résumé FR ===')
  try {
    const summaryRes = await fetch(`${GEMINI_BASE}/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildFrenchPrompt(report) }] }],
      }),
    })
    if (summaryRes.ok) {
      const summaryData = await summaryRes.json()
      summary = summaryData?.candidates?.[0]?.content?.parts?.[0]?.text || null
      console.log('=== Résumé OK ===', { length: summary?.length || 0 })
    } else {
      const errData = await summaryRes.json().catch(() => ({}))
      console.log('=== Résumé échoué ===', errData?.error?.message)
    }
  } catch (err) {
    console.log('=== Résumé FR erreur (non bloquant) ===', err.message)
  }

  console.log('=== PIPELINE TERMINÉ ===')
  res.json({ report, summary: summary || null, error: null })
})

// ─── Route proxy TikWM (pour d'autres usages) ───
app.post('/api/tikwm', async (req, res) => {
  const { url } = req.body
  try {
    const tikwmRes = await fetch('https://www.tikwm.com/api/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, hd: 1 }),
    })
    const data = await tikwmRes.json()
    res.json(data)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ─── Démarrer le serveur ───
const PORT = process.env.PORT || 3001
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Backend] Serveur API démarré sur http://localhost:${PORT}`)
})

// ─── Prompt V3 ───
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
    "description": "<detailed description>",
    "psychological_trigger": "<string: curiosity|fear_of_missing_out|social_proof|surprise|identification>",
    "hook_score": "<int 0-100>"
  },
  "narrative_structure": {
    "type": "<string>",
    "beats": ["<beat 1>", "<beat 2>"],
    "twist": "<string or null>",
    "loop_potential": "<string>"
  },
  "character_bible": {
    "characters": [{"id": "<string>", "name_or_role": "<string>", "appearance": "<string>", "clothing_per_scene": [{"scene": "<int>", "outfit": "<string>"}], "emotional_arc": "<string>"}]
  },
  "shot_list": [{"shot_number": "<int>", "start_sec": "<int>", "end_sec": "<int>", "camera": "<string>", "lighting": "<string>", "action": "<string>", "on_screen_text": "<string or null>", "audio": "<string>", "continuity_notes": "<string>"}],
  "audio_analysis": {"genre": "<string>", "role": "<string>", "voice_language": "<string or null>", "beat_sync": "<string>"},
  "editing_rhythm": {"avg_cuts_per_5s": "<float>", "pacing": "<string>", "transitions": ["<string>"]},
  "retention_mechanics": {"estimated_completion_rate": "<string>", "techniques": ["<string>"], "rewatch_triggers": ["<string>"]},
  "engagement_drivers": {"like_triggers": ["<string>"], "save_triggers": ["<string>"], "share_triggers": ["<string>"], "comment_triggers": ["<string>"]},
  "faithful_clone_blueprint": {"global_style": "<string>", "negative_prompt": "<string>", "clip_plan": [{"clip_number": "<int>", "start_sec": "<int>", "end_sec": "<int>", "ai_video_prompt": "<string>"}]},
  "smart_clone_concept": {"core_invariants": ["<string>"], "variations": ["<string>"], "reskin_idea": "<string>"},
  "brand_adaptation": {"transferable_mechanic": "<string>", "product_insertion": "<string>", "cta": "<string>"}
}

Return ONLY the JSON object. No markdown fences, no preamble, no explanation.`

function buildFrenchPrompt(analysisJson) {
  return `You are a cynical, ROI-focused marketing analyst writing for NANAKIA, a French e-commerce training company. Based on the following TikTok video analysis JSON, write a French marketing summary called "Autopsie du Buzz".

RULES:
- Output in FRENCH only
- Markdown format
- 350 to 500 words maximum
- Tone: clinical, anti-bullshit, ROI-focused.
- Do NOT include any numerical score.
- Focus on what is ACTIONABLE.

STRUCTURE (6 sections):
## Verdict express
## Le Hook
## Rétention & Engagement
## À copier / À ne pas copier
## 3 pistes concrètes d'adaptation
## Et maintenant ?

Here is the analysis JSON:
${JSON.stringify(analysisJson)}`
}
