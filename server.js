import express from 'express'
import cors from 'cors'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

const app = express()
app.use(cors())
app.use(express.json({ limit: '100mb' }))

const GEMINI_BASE = 'https://generativelanguage.googleapis.com'

// ─── Charger les prompts et schemas V3 depuis /prompts/ ───
const CALL1_PROMPT = readFileSync(join(__dirname, 'prompts/gemini-v3-call1-prompt.md'), 'utf-8')
const CALL1_SCHEMA = JSON.parse(readFileSync(join(__dirname, 'prompts/gemini-v3-call1-schema.json'), 'utf-8'))
const CALL2_PROMPT = readFileSync(join(__dirname, 'prompts/gemini-v3-call2-prompt.md'), 'utf-8')
const CALL2_SCHEMA = JSON.parse(readFileSync(join(__dirname, 'prompts/gemini-v3-call2-schema.json'), 'utf-8'))

console.log('[Backend] Prompts V3 chargés :', {
  call1_prompt: CALL1_PROMPT.substring(0, 60) + '...',
  call1_schema_keys: Object.keys(CALL1_SCHEMA.properties || {}),
  call2_prompt: CALL2_PROMPT.substring(0, 60) + '...',
  call2_schema_keys: Object.keys(CALL2_SCHEMA.properties || {}),
})

// ─── Prompt FR Autopsie du Buzz (indépendant du pipeline V3 technique) ───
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
[2-3 short paragraphs. Why this works in business terms, not artistic terms.]

## Le Hook (les 3 premières secondes)
[Analyze what stops the scroll. Explain WHY the thumb freezes. 2-3 paragraphs.]

## Le squelette (structure temporelle)
**Formule :** \`[Step 1] → [Step 2] → [Step 3] → [Step 4]\`
[Explain the narrative structure. Focus on the ABSTRACT pattern. 2-3 paragraphs.]

## Rétention & Engagement
[What keeps viewers watching? What triggers saves/shares? 2 paragraphs.]

## À copier / À ne pas copier
✅ **À copier :**
- [5-7 concrete structural/psychological mechanics to replicate.]

❌ **À ne pas copier :**
- [3-5 cosmetic traps to avoid. Explain WHY each trap doesn't transfer.]

## 3 adaptations e-commerce
1. **Produit physique (e-commerce) :** [Detailed, smartphone-executable. 3-4 sentences.]
2. **Beauté / Santé :** [3-4 sentences.]
3. **SaaS / Infoproduit :** [3-4 sentences.]

## Et maintenant ?
[3-4 sentences. Brutal loss aversion. End with explicit command to click the "Cloner" button.]

QUALITY CHECK BEFORE OUTPUT:
- Is every sentence actionable? If not, cut it.
- Is it between 750-1000 words? Adjust if needed.
- Does "Et maintenant ?" create genuine urgency to click Cloner?

Here is the analysis JSON:
${JSON.stringify(analysisJson)}`
}

// ─── Helper : appel Gemini avec retry + exponential backoff ───
async function callGemini(geminiApiKey, body, { maxRetries = 2, label = 'Gemini' } = {}) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      const delay = Math.pow(2, attempt) * 5000 // 10s, 20s
      console.log(`  [${label}] Retry ${attempt}/${maxRetries} dans ${delay / 1000}s...`)
      await new Promise(r => setTimeout(r, delay))
    }

    console.log(`  [${label}] Tentative ${attempt + 1}/${maxRetries + 1}...`)
    const res = await fetch(`${GEMINI_BASE}/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (res.status === 429 && attempt < maxRetries) {
      console.log(`  [${label}] Rate limit 429 — retry...`)
      continue
    }

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      const errMsg = errData?.error?.message || `Erreur ${res.status}`
      console.log(`  [${label}] Erreur ${res.status} :`, errMsg)
      if (attempt < maxRetries) continue
      throw new Error(errMsg)
    }

    const data = await res.json()
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) {
      console.log(`  [${label}] Pas de texte:`, JSON.stringify(data).slice(0, 300))
      if (attempt < maxRetries) continue
      throw new Error('Gemini n\'a retourné aucun texte.')
    }

    return text
  }
}

// ─── Helper : parser JSON Gemini (avec réparation) ───
function parseGeminiJson(text) {
  const cleaned = text.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim()
  try {
    return JSON.parse(cleaned)
  } catch {
    let repaired = cleaned
    const o = (repaired.match(/\{/g) || []).length - (repaired.match(/\}/g) || []).length
    for (let j = 0; j < o; j++) repaired += '}'
    const b = (repaired.match(/\[/g) || []).length - (repaired.match(/\]/g) || []).length
    for (let j = 0; j < b; j++) repaired += ']'
    return JSON.parse(repaired) // lance si irréparable
  }
}

// ─── Route POST /api/analyze ───
app.post('/api/analyze', async (req, res) => {
  const { videoDownloadUrl, geminiApiKey, videoInfo } = req.body
  if (!videoDownloadUrl || !geminiApiKey) {
    return res.status(400).json({ error: 'videoDownloadUrl et geminiApiKey requis.', step: 0 })
  }

  req.setTimeout(600000) // 10 min
  res.setTimeout(600000)

  let videoBuffer, fileUri, fileName, analysis, cloning, summary

  // ─── ÉTAPE 1 : Télécharger le MP4 ───
  console.log('=== ÉTAPE 1 : Download MP4 ===', videoDownloadUrl.slice(0, 100))
  try {
    const videoRes = await fetch(videoDownloadUrl)
    if (!videoRes.ok) throw new Error(`HTTP ${videoRes.status} ${videoRes.statusText}`)
    videoBuffer = Buffer.from(await videoRes.arrayBuffer())
    console.log(`=== Download OK === ${(videoBuffer.length / 1024 / 1024).toFixed(1)} MB`)
    if (videoBuffer.length < 1000) {
      return res.json({ error: 'Fichier vidéo trop petit.', details: `${videoBuffer.length} bytes`, step: 1 })
    }
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 1 ===', err.message)
    return res.json({ error: 'Téléchargement de la vidéo échoué.', details: err.message, step: 1 })
  }

  // ─── ÉTAPE 2a : Init upload resumable Gemini ───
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
      return res.json({ error: 'Gemini upload init échoué. Vérifiez votre clé API.', details: errText.slice(0, 200), step: 2 })
    }
    uploadUrl = initRes.headers.get('x-goog-upload-url')
    if (!uploadUrl) return res.json({ error: 'Gemini n\'a pas retourné d\'URL d\'upload.', step: 2 })
    console.log('=== Upload URL obtenue ===')
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 2a ===', err.message)
    return res.json({ error: 'Erreur initialisation upload.', details: err.message, step: 2 })
  }

  // ─── ÉTAPE 2b : Upload binaire ───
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
      return res.json({ error: 'Upload vidéo échoué.', details: errText.slice(0, 200), step: 2 })
    }
    const fileInfo = await uploadRes.json()
    fileUri = fileInfo?.file?.uri
    fileName = fileInfo?.file?.name
    console.log('=== Upload OK ===', { fileUri, fileName, state: fileInfo?.file?.state })
    if (!fileUri) return res.json({ error: 'Gemini n\'a pas retourné de file URI.', step: 2 })
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 2b ===', err.message)
    return res.json({ error: 'Erreur upload vidéo.', details: err.message, step: 2 })
  }

  // ─── ÉTAPE 3 : Polling file status ───
  console.log('=== ÉTAPE 3 : Polling file status ===')
  try {
    let fileReady = false
    for (let i = 0; i < 36; i++) { // 3 min max
      const statusRes = await fetch(`${GEMINI_BASE}/v1beta/${fileName}?key=${geminiApiKey}`)
      if (!statusRes.ok) throw new Error(`HTTP ${statusRes.status}`)
      const statusData = await statusRes.json()
      console.log(`  Poll ${i + 1}/36 : state = ${statusData.state}`)
      if (statusData.state === 'ACTIVE') { fileReady = true; break }
      if (statusData.state === 'FAILED') throw new Error('Gemini : traitement fichier échoué.')
      await new Promise(r => setTimeout(r, 5000))
    }
    if (!fileReady) throw new Error('Timeout : fichier toujours en traitement.')
    console.log('=== File ACTIVE ===')
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 3 ===', err.message)
    return res.json({ error: 'Traitement vidéo Gemini échoué.', details: err.message, step: 3 })
  }

  // ─── ÉTAPE 4 : Appel 1 — Analyse technique (schema V3 Call 1) ───
  console.log('=== ÉTAPE 4 : Appel 1 — Analyse technique V3 ===')
  try {
    const text = await callGemini(geminiApiKey, {
      systemInstruction: { parts: [{ text: CALL1_PROMPT }] },
      contents: [{ parts: [
        { file_data: { mime_type: 'video/mp4', file_uri: fileUri } },
        { text: 'Analyze this TikTok video according to the system instructions. Return the complete JSON analysis.' },
      ] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: CALL1_SCHEMA,
      },
    }, { label: 'Call1-Analyse' })

    analysis = parseGeminiJson(text)
    console.log('=== Appel 1 OK ===', { sections: Object.keys(analysis) })
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 4 (Appel 1) ===', err.message)
    return res.json({ error: 'Analyse technique Gemini échouée.', details: err.message, step: 4 })
  }

  // ─── ÉTAPE 5 : Appel 2 — Prompts de clonage (schema V3 Call 2) ───
  console.log('=== ÉTAPE 5 : Appel 2 — Prompts de clonage V3 ===')
  let cloningError = null
  try {
    const text = await callGemini(geminiApiKey, {
      systemInstruction: { parts: [{ text: CALL2_PROMPT }] },
      contents: [{ parts: [
        { file_data: { mime_type: 'video/mp4', file_uri: fileUri } },
        { text: `Here is the complete technical analysis of the video (JSON):\n\n${JSON.stringify(analysis)}\n\nBased on this analysis and the video, generate the cloning prompts.` },
      ] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: CALL2_SCHEMA,
      },
    }, { label: 'Call2-Cloning' })

    cloning = parseGeminiJson(text)
    console.log('=== Appel 2 OK ===', { clips: cloning?.cloning_prompts?.length || 0 })
  } catch (err) {
    console.error('=== ÉCHEC ÉTAPE 5 (Appel 2) — non bloquant ===', err.message)
    cloningError = err.message
    // Non bloquant : on continue avec analysis seule
  }

  // ─── ÉTAPE 6 : Résumé FR — Autopsie du Buzz ───
  const promptFR = buildFrenchPrompt(analysis)
  console.log('=== ÉTAPE 6 : Résumé FR ===')
  console.log('=== PROMPT FR UTILISÉ ===', promptFR.substring(0, 200))
  try {
    const text = await callGemini(geminiApiKey, {
      contents: [{ parts: [{ text: promptFR }] }],
    }, { label: 'Autopsie-FR' })
    summary = text
    console.log('=== Résumé OK ===', { length: summary?.length || 0 })
  } catch (err) {
    console.log('=== Résumé FR erreur (non bloquant) ===', err.message)
  }

  console.log('=== PIPELINE TERMINÉ ===')
  res.json({
    analysis,
    cloning: cloning || null,
    cloningError: cloningError || null,
    summary: summary || null,
    videoInfo: videoInfo || null,
    error: null,
  })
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
