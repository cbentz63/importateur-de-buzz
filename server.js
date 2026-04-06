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

// ─── Charger les prompts V4 ───
const V4_CALL1 = readFileSync(join(__dirname, 'prompts/v4-call1-audio-hook.md'), 'utf-8')
const V4_CALL2 = readFileSync(join(__dirname, 'prompts/v4-call2-visuals.md'), 'utf-8')
const V4_CALL3 = readFileSync(join(__dirname, 'prompts/v4-call3-narrative.md'), 'utf-8')
const V4_CALL4 = readFileSync(join(__dirname, 'prompts/v4-call4-prompts.md'), 'utf-8')

console.log('[Backend] Prompts V4 chargés :', {
  call1: V4_CALL1.substring(0, 50) + '...',
  call2: V4_CALL2.substring(0, 50) + '...',
  call3: V4_CALL3.substring(0, 50) + '...',
  call4: V4_CALL4.substring(0, 50) + '...',
})

// ─── Prompt FR Autopsie du Buzz (Appel 5, inchangé) ───
function buildFrenchPrompt(analysisJson) {
  return `You are a ruthless, ROI-obsessed marketing strategist writing for NANAKIA, a French e-commerce and AI training company.
Your task: analyze viral TikTok video data (provided as JSON) and write a French marketing report called "Autopsie du Buzz".

This report is displayed inside an app called "Importateur de Buzz". It is BOTH an analytical tool AND a sales tool. Its goal is to make the user think "putain, c'est clair, je sais quoi faire" and click the "Cloner" button.

VOICE & TONE (NANAKIA STYLE):
- Clinical, sharp, anti-bullshit, ROI-focused.
- Direct, concrete, actionable. Prefer short sentences.
- Do NOT sound academic or like a movie critic.
- Do NOT describe the video's literal visuals in detail (the user has already watched it).
- Do NOT use vague psychology words unless tied to a specific visible mechanism.
- No emojis. No fluff. No consultant-speak.
- Use e-commerce vocabulary: scroll-stop, watch-time, taux de complétion, friction, pattern interrupt, loop, hook.

CRITICAL RULES:
1. WORD COUNT: Strictly 750-1000 words. Best range: 800-950.
2. MOTEUR DOMINANT: Name the core viral driver in ONE bold expression (2-5 words).
3. ABSTRACT SKELETON: Structural formula with arrows. NO cosmetic details.
4. NO NUMERIC SCORE: Never output any hook score number.
5. "À copier / À ne pas copier" must be the highest-value section.
6. ADAPTATION EXAMPLES must be executable with a smartphone.
7. END with loss aversion bridge naming the "Cloner" button.

STRUCTURE (follow exactly, output in French):

# Autopsie du Buzz : [Punchy ROI-focused title]

## Verdict express
**Moteur dominant :** **[2-5 word expression]**
[2-3 short paragraphs.]

## Le Hook (les 3 premières secondes)
[2-3 paragraphs.]

## Le squelette (structure temporelle)
**Formule :** \`[Step 1] → [Step 2] → [Step 3] → [Step 4]\`
[2-3 paragraphs.]

## Rétention & Engagement
[2 paragraphs.]

## À copier / À ne pas copier
✅ **À copier :**
- [5-7 items]

❌ **À ne pas copier :**
- [3-5 items with WHY]

## 3 adaptations e-commerce
1. **Produit physique :** [3-4 sentences.]
2. **Beauté / Santé :** [3-4 sentences.]
3. **SaaS / Infoproduit :** [3-4 sentences.]

## Et maintenant ?
[3-4 sentences. Loss aversion. Click "Cloner".]

Here is the analysis JSON:
${JSON.stringify(analysisJson)}`
}

// ─── Helper : appel Gemini avec retry + exponential backoff ───
async function callGemini(geminiApiKey, body, { maxRetries = 2, label = 'Gemini' } = {}) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (attempt > 0) {
      const delay = Math.pow(2, attempt) * 5000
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
      if (attempt < maxRetries) continue
      throw new Error(errMsg)
    }

    const data = await res.json()
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text
    if (!text) {
      if (attempt < maxRetries) continue
      throw new Error('Gemini n\'a retourné aucun texte.')
    }

    return text
  }
}

// ─── Helper : parser JSON Gemini ───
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
    return JSON.parse(repaired)
  }
}

// ─── Helper : appel Gemini vidéo + prompt → JSON ───
async function callGeminiVideo(geminiApiKey, fileUri, systemPrompt, userMessage, label) {
  const text = await callGemini(geminiApiKey, {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: [{ parts: [
      { file_data: { mime_type: 'video/mp4', file_uri: fileUri } },
      { text: userMessage },
    ] }],
    generationConfig: { responseMimeType: 'application/json' },
  }, { label })
  return parseGeminiJson(text)
}

// ─── Route POST /api/analyze ───
app.post('/api/analyze', async (req, res) => {
  const { videoDownloadUrl, geminiApiKey, videoInfo } = req.body
  if (!videoDownloadUrl || !geminiApiKey) {
    return res.status(400).json({ error: 'videoDownloadUrl et geminiApiKey requis.', step: 0 })
  }

  req.setTimeout(600000)
  res.setTimeout(600000)

  let videoBuffer, fileUri, fileName

  // ─── ÉTAPE 1 : Download MP4 ───
  console.log('=== ÉTAPE 1 : Download MP4 ===')
  try {
    const videoRes = await fetch(videoDownloadUrl)
    if (!videoRes.ok) throw new Error(`HTTP ${videoRes.status}`)
    videoBuffer = Buffer.from(await videoRes.arrayBuffer())
    console.log(`=== Download OK === ${(videoBuffer.length / 1024 / 1024).toFixed(1)} MB`)
    if (videoBuffer.length < 1000) return res.json({ error: 'Fichier vidéo trop petit.', step: 1 })
  } catch (err) {
    return res.json({ error: 'Téléchargement échoué.', details: err.message, step: 1 })
  }

  // ─── ÉTAPE 2 : Upload Gemini (resumable) ───
  console.log('=== ÉTAPE 2 : Upload Gemini ===')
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
    if (!initRes.ok) return res.json({ error: 'Upload init échoué.', step: 2 })
    const uploadUrl = initRes.headers.get('x-goog-upload-url')
    if (!uploadUrl) return res.json({ error: 'Pas d\'URL d\'upload.', step: 2 })

    const uploadRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Length': String(videoBuffer.length), 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' },
      body: videoBuffer,
    })
    if (!uploadRes.ok) return res.json({ error: 'Upload vidéo échoué.', step: 2 })
    const fileInfo = await uploadRes.json()
    fileUri = fileInfo?.file?.uri
    fileName = fileInfo?.file?.name
    if (!fileUri) return res.json({ error: 'Pas de file URI.', step: 2 })
    console.log('=== Upload OK ===', { fileUri, fileName })
  } catch (err) {
    return res.json({ error: 'Erreur upload.', details: err.message, step: 2 })
  }

  // ─── ÉTAPE 3 : Polling file status ───
  console.log('=== ÉTAPE 3 : Polling ===')
  try {
    for (let i = 0; i < 36; i++) {
      const statusRes = await fetch(`${GEMINI_BASE}/v1beta/${fileName}?key=${geminiApiKey}`)
      const statusData = await statusRes.json()
      console.log(`  Poll ${i + 1}/36 : ${statusData.state}`)
      if (statusData.state === 'ACTIVE') break
      if (statusData.state === 'FAILED') throw new Error('Fichier échoué.')
      if (i === 35) throw new Error('Timeout polling.')
      await new Promise(r => setTimeout(r, 5000))
    }
    console.log('=== File ACTIVE ===')
  } catch (err) {
    return res.json({ error: 'Traitement vidéo échoué.', details: err.message, step: 3 })
  }

  // ─── ÉTAPES 4-7 : 4 appels Gemini (1-3 en parallèle + Autopsie en parallèle, puis 4 séquentiel) ───
  console.log('=== ÉTAPE 4-7 : Appels 1-3 + Autopsie en parallèle ===')

  let call1Result = null, call2Result = null, call3Result = null, summary = null
  const errors = {}

  // Appels 1, 2, 3 et 5 en parallèle
  const userMsg = 'Analyse cette vidéo TikTok selon les instructions système. Retourne le JSON complet.'

  const [r1, r2, r3, r5] = await Promise.allSettled([
    callGeminiVideo(geminiApiKey, fileUri, V4_CALL1, userMsg, 'V4-Call1-AudioHook').then(r => { call1Result = r; console.log('=== Appel 1 OK ===', Object.keys(r)); return r }),
    callGeminiVideo(geminiApiKey, fileUri, V4_CALL2, userMsg, 'V4-Call2-Visuals').then(r => { call2Result = r; console.log('=== Appel 2 OK ===', Object.keys(r)); return r }),
    callGeminiVideo(geminiApiKey, fileUri, V4_CALL3, userMsg, 'V4-Call3-Narrative').then(r => { call3Result = r; console.log('=== Appel 3 OK ===', Object.keys(r)); return r }),
    // Appel 5 Autopsie en parallèle (reçoit un JSON minimal pour commencer, sera enrichi plus tard si nécessaire)
    callGemini(geminiApiKey, {
      contents: [{ parts: [
        { file_data: { mime_type: 'video/mp4', file_uri: fileUri } },
        { text: buildFrenchPrompt({ video_info: videoInfo }) },
      ] }],
    }, { label: 'V4-Call5-Autopsie' }).then(text => { summary = text; console.log('=== Appel 5 (Autopsie) OK ===', text?.length, 'chars'); return text }),
  ])

  // Logger les erreurs non bloquantes
  if (r1.status === 'rejected') { errors.call1 = r1.reason.message; console.error('=== Appel 1 ÉCHOUÉ ===', r1.reason.message) }
  if (r2.status === 'rejected') { errors.call2 = r2.reason.message; console.error('=== Appel 2 ÉCHOUÉ ===', r2.reason.message) }
  if (r3.status === 'rejected') { errors.call3 = r3.reason.message; console.error('=== Appel 3 ÉCHOUÉ ===', r3.reason.message) }
  if (r5.status === 'rejected') { errors.call5 = r5.reason.message; console.error('=== Appel 5 ÉCHOUÉ ===', r5.reason.message) }

  // Si aucun appel n'a réussi → erreur
  if (!call1Result && !call2Result && !call3Result) {
    return res.json({ error: 'Tous les appels d\'analyse ont échoué.', details: JSON.stringify(errors), step: 4 })
  }

  // Merger les résultats 1-3 en un seul objet analysis
  const analysis = {
    ...(call1Result || {}),
    ...(call2Result || {}),
    ...(call3Result || {}),
  }
  console.log('=== Analysis mergé ===', Object.keys(analysis))

  // ─── ÉTAPE 8 : Appel 4 — Prompts de recréation (séquentiel, attend 1-3) ───
  console.log('=== ÉTAPE 8 : Appel 4 — Prompts de recréation ===')
  let cloning = null, cloningError = null
  try {
    const promptWithContext = V4_CALL4.replace('{ANALYSIS_JSON}', JSON.stringify(analysis))
    cloning = await callGeminiVideo(geminiApiKey, fileUri, promptWithContext, 'Génère les prompts de recréation pour cette vidéo selon les instructions et l\'analyse fournie.', 'V4-Call4-Prompts')
    console.log('=== Appel 4 OK ===', { clips: cloning?.clips?.length || 0 })
  } catch (err) {
    cloningError = err.message
    console.error('=== Appel 4 ÉCHOUÉ (non bloquant) ===', err.message)
  }

  console.log('=== PIPELINE V4 TERMINÉ ===')
  res.json({
    analysis,
    cloning: cloning || null,
    cloningError,
    summary: summary || null,
    videoInfo: videoInfo || null,
    errors: Object.keys(errors).length > 0 ? errors : null,
    error: null,
  })
})

// ─── Route POST /api/validate-keys ───
app.post('/api/validate-keys', async (req, res) => {
  const { api_keys } = req.body || {}
  if (!api_keys) return res.json({ results: {} })

  const results = {}

  // KIE.ai
  if (api_keys.kie?.trim()) {
    try {
      const r = await fetch('https://api.kie.ai/v1/user/info', { headers: { Authorization: `Bearer ${api_keys.kie}` } })
      results.kie = r.ok ? 'ok' : 'error'
    } catch { results.kie = 'error' }
  } else { results.kie = 'error' }

  // Cloudinary (les 3 clés testées ensemble)
  const cn = api_keys.cloudinary_cloud_name?.trim()
  const ck = api_keys.cloudinary_api_key?.trim()
  const cs = api_keys.cloudinary_api_secret?.trim()
  if (cn && ck && cs) {
    try {
      const auth = Buffer.from(`${ck}:${cs}`).toString('base64')
      const r = await fetch(`https://api.cloudinary.com/v1_1/${cn}/usage`, { headers: { Authorization: `Basic ${auth}` } })
      const status = r.ok ? 'ok' : 'error'
      results.cloudinary_cloud_name = status
      results.cloudinary_api_key = status
      results.cloudinary_api_secret = status
    } catch {
      results.cloudinary_cloud_name = 'error'
      results.cloudinary_api_key = 'error'
      results.cloudinary_api_secret = 'error'
    }
  } else {
    results.cloudinary_cloud_name = cn ? 'ok' : 'error'
    results.cloudinary_api_key = ck ? 'ok' : 'error'
    results.cloudinary_api_secret = cs ? 'ok' : 'error'
  }

  // fal.ai
  if (api_keys.fal?.trim()) {
    try {
      const r = await fetch('https://rest.fal.ai/tokens/current', { headers: { Authorization: `Key ${api_keys.fal}` } })
      results.fal = r.ok ? 'ok' : 'error'
    } catch { results.fal = 'error' }
  } else { results.fal = 'error' }

  console.log('[validate-keys] Résultats:', results)
  res.json({ results })
})

// ─── Error handler global ───
app.use((err, req, res, _next) => {
  console.error('=== ERREUR NON GÉRÉE ===', err.message)
  res.status(500).json({ error: err.message, step: 'unknown' })
})

const PORT = process.env.PORT || 3001
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Backend] Serveur API V4 démarré sur http://localhost:${PORT}`)
})
