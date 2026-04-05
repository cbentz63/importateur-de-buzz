import express from 'express'
import cors from 'cors'

const app = express()
app.use(cors())
app.use(express.json({ limit: '100mb' }))

const GEMINI_BASE = 'https://generativelanguage.googleapis.com'

// ─── PROMPT V3 : Analyse vidéo complète ───
const PROMPT_V3 = `You are a TikTok video analyst specialized in viral content reverse-engineering. Analyze this video moment by moment and return a strict JSON object with exactly 12 sections. All timestamps must be integers (not strings). Be extremely detailed and specific.

Return a JSON object with these exact keys:

"video_overview": { "duration_seconds": int, "category": string, "mood": string, "primary_language": string, "scene_count": int, "has_voice": bool, "has_music": bool, "has_text_overlays": bool },
"hook_analysis": { "start_sec": int, "end_sec": int, "hook_type": string, "description": string, "psychological_trigger": string, "hook_score": int 0-100 },
"narrative_structure": { "type": string, "beats": [strings], "twist": string or null, "loop_potential": string },
"character_bible": { "characters": [{ "id": string, "name_or_role": string, "appearance": string, "clothing_per_scene": [{"scene": int, "outfit": string}], "emotional_arc": string }] },
"shot_list": [{ "shot_number": int, "start_sec": int, "end_sec": int, "camera": string, "lighting": string, "action": string, "on_screen_text": string or null, "audio": string, "continuity_notes": string }],
"audio_analysis": { "genre": string, "role": string, "voice_language": string or null, "beat_sync": string },
"editing_rhythm": { "avg_cuts_per_5s": float, "pacing": string, "transitions": [strings] },
"retention_mechanics": { "estimated_completion_rate": string, "techniques": [strings], "rewatch_triggers": [strings] },
"engagement_drivers": { "like_triggers": [strings], "save_triggers": [strings], "share_triggers": [strings], "comment_triggers": [strings] },
"faithful_clone_blueprint": { "global_style": string, "negative_prompt": string, "clip_plan": [{ "clip_number": int, "start_sec": int, "end_sec": int, "ai_video_prompt": string }] },
"smart_clone_concept": { "core_invariants": [strings], "variations": [strings], "reskin_idea": string },
"brand_adaptation": { "transferable_mechanic": string, "product_insertion": string, "cta": string }

Return ONLY the JSON object. No markdown fences, no preamble, no explanation.`

function buildFrenchPrompt(analysisJson) {
  return `You are a ruthless, ROI-obsessed marketing strategist writing for NANAKIA, a French e-commerce and AI training company.
Your task: analyze viral TikTok video data (provided as JSON) and write a French marketing report called "Autopsie du Buzz".

This report is displayed inside an app called "Importateur de Buzz". It is BOTH an analytical tool AND a sales tool. Its goal is to make the user think "putain, c'est clair, je sais quoi faire" and click the "Cloner" button.

VOICE & TONE (NANAKIA STYLE):
- Clinical, sharp, anti-bullshit, ROI-focused.
- Direct, concrete, actionable. Prefer short sentences.
- Do NOT sound academic or like a movie critic.
- Do NOT describe the video's literal visuals in detail (the user has already watched it).
- Do NOT use vague psychology words (dopamine, cognitive load, anthropomorphized) unless tied to a specific visible mechanism.
- No emojis. No fluff. No consultant-speak.
- Use e-commerce and performance marketing vocabulary: scroll-stop, watch-time, taux de complétion, friction, pattern interrupt, loop, hook.

CRITICAL RULES:
1. WORD COUNT: Strictly 750-1000 words. Best range: 800-950.
2. MOTEUR DOMINANT: Name the core viral driver in ONE bold expression (2-5 words). Not a sentence.
3. ABSTRACT SKELETON: Provide a structural formula with arrows. NO cosmetic details. Good: "[Pattern Interrupt] → [Action Répétitive] → [Seamless Loop]". Bad: "rabbit + sunglasses + basket".
4. NO NUMERIC SCORE: Never output any hook score number. This protects our upsell.
5. "À copier / À ne pas copier" must be the highest-value section. Focus on structural mechanics to steal vs cosmetic traps to avoid.
6. ADAPTATION EXAMPLES must be executable with a smartphone and basic tools. No expensive 3D or motion design advice.
7. END with loss aversion bridge that explicitly names the "Cloner" button.

STRUCTURE (follow exactly, output in French):

# Autopsie du Buzz : [Punchy ROI-focused title]

## Verdict express
**Moteur dominant :** **[2-5 word expression]**
[2-3 short paragraphs. Why this works in business terms, not artistic terms. Name the dominant engine and explain the core mechanism that makes this video a machine to capture attention. Be specific about the business impact.]

## Le Hook (les 3 premières secondes)
[Analyze what stops the scroll. Focus on: immediate readability, anomaly, visual contrast, tension, or curiosity. Explain WHY the thumb freezes. Do not just describe what we see — explain the mechanism. 2-3 paragraphs.]

## Le squelette (structure temporelle)
**Formule :** \`[Step 1] → [Step 2] → [Step 3] → [Step 4]\`
[Explain the narrative structure. Why does the viewer stay? What creates tension? What is the payoff? How does the ending loop back to the beginning? 2-3 paragraphs. Focus on the ABSTRACT pattern, not the specific content.]

## Rétention & Engagement
[What keeps viewers watching until the end? What triggers saves specifically? What triggers shares? Be concrete about the psychological mechanisms. Mention the estimated completion rate and why. 2 paragraphs.]

## À copier / À ne pas copier
✅ **À copier :**
- [5-7 concrete structural/psychological mechanics to replicate. Each item should be specific enough to act on immediately. Focus on: timing, structure, pacing, hook type, loop technique, audio strategy.]

❌ **À ne pas copier :**
- [3-5 cosmetic traps, expensive shortcuts, or surface-level imitations to avoid. Explain WHY each trap doesn't transfer.]

## 3 adaptations e-commerce
1. **Produit physique (e-commerce) :** [Detailed concrete adaptation. Name a product type. Describe the exact video structure. Executable with a smartphone. 3-4 sentences.]
2. **Beauté / Santé :** [Detailed concrete adaptation. Name a product type. Describe the exact video structure. 3-4 sentences.]
3. **SaaS / Infoproduit :** [Detailed concrete adaptation. Name a product type. Describe the exact video structure. 3-4 sentences.]

## Et maintenant ?
[3-4 sentences. Brutal loss aversion. Your competitors are analyzing the same trends right now. The gap between analysis and execution is where money is lost. Every hour of delay is a missed wave. End with explicit command to click the "Cloner" button below to generate the video prompts and start producing.]

QUALITY CHECK BEFORE OUTPUT:
- Is every sentence actionable or clarifying a mechanism? If not, cut it.
- Does it sound like a tired LinkedIn consultant? Rewrite sharper.
- Would an e-commerce entrepreneur read this and feel they unlocked a cheat code? If not, sharpen.
- Is it between 750-1000 words? If under 750, add depth to adaptations and mechanics. If over 1000, cut ruthlessly.
- Does the "Et maintenant ?" section create genuine urgency to click Cloner? If not, rewrite.

Here is the analysis JSON:
${JSON.stringify(analysisJson)}`
}

// ─── Route POST /api/analyze ───
// Le frontend envoie l'URL du MP4 (depuis Apify key-value store) + clé Gemini
// Le backend fait : download → resumable upload Gemini → polling → analyse → résumé
app.post('/api/analyze', async (req, res) => {
  const { videoDownloadUrl, geminiApiKey, videoInfo } = req.body
  if (!videoDownloadUrl || !geminiApiKey) {
    return res.status(400).json({ error: 'videoDownloadUrl et geminiApiKey requis.', step: 0 })
  }

  req.setTimeout(300000)
  res.setTimeout(300000)

  let videoBuffer, fileUri, fileName, report, summary

  // ─── ÉTAPE 1 : Télécharger le MP4 depuis l'URL Apify ───
  console.log('=== ÉTAPE 1 : Download MP4 ===', videoDownloadUrl.slice(0, 100))
  try {
    const videoRes = await fetch(videoDownloadUrl)
    if (!videoRes.ok) throw new Error(`HTTP ${videoRes.status} ${videoRes.statusText}`)
    videoBuffer = Buffer.from(await videoRes.arrayBuffer())
    const sizeMB = (videoBuffer.length / 1024 / 1024).toFixed(1)
    console.log(`=== Download OK === ${sizeMB} MB`)
    if (videoBuffer.length < 1000) {
      return res.json({ error: 'Fichier vidéo trop petit (probablement une erreur).', details: `${videoBuffer.length} bytes`, step: 1 })
    }
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 1 ===', err.message)
    return res.json({ error: 'Téléchargement de la vidéo échoué.', details: err.message, step: 1 })
  }

  // ─── ÉTAPE 2a : Initier upload resumable Gemini ───
  console.log('=== ÉTAPE 2a : Init resumable upload ===')
  let uploadUrl
  try {
    const initRes = await fetch(`${GEMINI_BASE}/upload/v1beta/files?key=${geminiApiKey}`, {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Protocol': 'resumable',
        'X-Goog-Upload-Command': 'start',
        'X-Goog-Upload-Header-Content-Length': String(videoBuffer.length),
        'X-Goog-Upload-Header-Content-Type': 'video/mp4',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ file: { display_name: 'tiktok_analysis' } }),
    })
    if (!initRes.ok) {
      const errText = await initRes.text()
      console.error('=== Init upload erreur ===', initRes.status, errText.slice(0, 300))
      return res.json({ error: 'Gemini upload init échoué. Vérifiez votre clé API.', details: errText.slice(0, 200), step: 2 })
    }
    uploadUrl = initRes.headers.get('x-goog-upload-url')
    if (!uploadUrl) {
      console.error('=== Pas de x-goog-upload-url dans les headers ===')
      return res.json({ error: 'Gemini n\'a pas retourné d\'URL d\'upload.', step: 2 })
    }
    console.log('=== Upload URL obtenue ===')
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 2a ===', err.message)
    return res.json({ error: 'Erreur initialisation upload Gemini.', details: err.message, step: 2 })
  }

  // ─── ÉTAPE 2b : Envoyer le binaire ───
  console.log('=== ÉTAPE 2b : Upload binaire ===')
  try {
    const uploadRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Length': String(videoBuffer.length),
        'X-Goog-Upload-Offset': '0',
        'X-Goog-Upload-Command': 'upload, finalize',
      },
      body: videoBuffer,
    })
    if (!uploadRes.ok) {
      const errText = await uploadRes.text()
      console.error('=== Upload binaire erreur ===', uploadRes.status, errText.slice(0, 300))
      return res.json({ error: 'Upload vidéo vers Gemini échoué.', details: errText.slice(0, 200), step: 2 })
    }
    const fileInfo = await uploadRes.json()
    fileUri = fileInfo?.file?.uri
    fileName = fileInfo?.file?.name
    console.log('=== Upload OK ===', { fileUri, fileName, state: fileInfo?.file?.state })
    if (!fileUri) {
      return res.json({ error: 'Gemini n\'a pas retourné de file URI.', details: JSON.stringify(fileInfo).slice(0, 200), step: 2 })
    }
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 2b ===', err.message)
    return res.json({ error: 'Erreur upload vidéo vers Gemini.', details: err.message, step: 2 })
  }

  // ─── ÉTAPE 3 : Polling file status ───
  console.log('=== ÉTAPE 3 : Polling file status ===')
  try {
    let fileReady = false
    for (let i = 0; i < 30; i++) {
      const statusRes = await fetch(`${GEMINI_BASE}/v1beta/${fileName}?key=${geminiApiKey}`)
      if (!statusRes.ok) throw new Error(`HTTP ${statusRes.status}`)
      const statusData = await statusRes.json()
      console.log(`  Poll ${i + 1}/30 : state = ${statusData.state}`)
      if (statusData.state === 'ACTIVE') { fileReady = true; break }
      if (statusData.state === 'FAILED') throw new Error('Gemini a échoué à traiter le fichier vidéo.')
      await new Promise(r => setTimeout(r, 5000))
    }
    if (!fileReady) throw new Error('Timeout : fichier toujours en traitement.')
    console.log('=== File ACTIVE ===')
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 3 ===', err.message)
    return res.json({ error: 'Traitement vidéo par Gemini échoué.', details: err.message, step: 3 })
  }

  // ─── ÉTAPE 4 : Analyse Prompt V3 (3 retries) ───
  console.log('=== ÉTAPE 4 : Analyse Gemini ===')
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      console.log(`  Tentative ${attempt + 1}/3...`)
      const analyzeRes = await fetch(`${GEMINI_BASE}/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [
            { file_data: { mime_type: 'video/mp4', file_uri: fileUri } },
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
        console.log('  Pas de texte:', JSON.stringify(analyzeData).slice(0, 300))
        if (attempt < 2) { await new Promise(r => setTimeout(r, 15000)); continue }
        throw new Error('Gemini n\'a retourné aucun texte.')
      }

      console.log('  Réponse (200 chars):', text.slice(0, 200))
      const cleaned = text.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim()
      try {
        report = JSON.parse(cleaned)
      } catch {
        // Tenter réparation JSON tronqué
        let repaired = cleaned
        const o = (repaired.match(/\{/g) || []).length - (repaired.match(/\}/g) || []).length
        for (let j = 0; j < o; j++) repaired += '}'
        const b = (repaired.match(/\[/g) || []).length - (repaired.match(/\]/g) || []).length
        for (let j = 0; j < b; j++) repaired += ']'
        try { report = JSON.parse(repaired) } catch {
          if (attempt < 2) { await new Promise(r => setTimeout(r, 15000)); continue }
          throw new Error('JSON malformé.')
        }
      }
      console.log('=== Analyse OK ===', { sections: Object.keys(report) })
      break
    }
    if (!report) throw new Error('Analyse échouée après 3 tentatives.')
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 4 ===', err.message)
    return res.json({ error: 'Analyse Gemini échouée.', details: err.message, step: 4 })
  }

  // ─── ÉTAPE 5 : Résumé FR ───
  const promptFR = buildFrenchPrompt(report)
  console.log('=== ÉTAPE 5 : Résumé FR ===')
  console.log('=== PROMPT FR UTILISÉ ===', promptFR.substring(0, 200))
  try {
    const summaryRes = await fetch(`${GEMINI_BASE}/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: promptFR }] }] }),
    })
    if (summaryRes.ok) {
      const summaryData = await summaryRes.json()
      summary = summaryData?.candidates?.[0]?.content?.parts?.[0]?.text || null
      console.log('=== Résumé OK ===', { length: summary?.length || 0 })
    } else {
      const errData = await summaryRes.json().catch(() => ({}))
      console.log('=== Résumé échoué (non bloquant) ===', errData?.error?.message)
    }
  } catch (err) {
    console.log('=== Résumé FR erreur (non bloquant) ===', err.message)
  }

  console.log('=== PIPELINE TERMINÉ ===')
  res.json({ report, summary: summary || null, videoInfo: videoInfo || null, error: null })
})

// ─── Error handler global ───
app.use((err, req, res, _next) => {
  console.error('=== ERREUR NON GÉRÉE ===', err.message, err.stack?.substring(0, 500))
  res.status(500).json({ error: err.message, details: err.stack?.substring(0, 300), step: 'unknown' })
})

// ─── Démarrer le serveur ───
const PORT = process.env.PORT || 3001
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Backend] Serveur API démarré sur http://localhost:${PORT}`)
})
