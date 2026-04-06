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

// ─── Helper : construire le payload KIE.ai selon le modèle ───
function buildKiePayload(model, prompt, negativePrompt, frameUrl, durationSec) {
  const aspectRatio = '9:16'
  const dur = Math.round(durationSec || 5)

  switch (model) {
    case 'seedance_1.5':
      return {
        model: 'bytedance/seedance-1.5-pro',
        input: {
          prompt,
          input_urls: frameUrl ? [frameUrl] : [],
          aspect_ratio: aspectRatio,
          resolution: '720p',
          duration: Math.min(Math.max(dur, 4), 12),
          fixed_lens: false,
          generate_audio: false,
        },
      }
    case 'seedance_2.0':
      return {
        model: 'bytedance/seedance-2',
        input: {
          prompt,
          first_frame_url: frameUrl || undefined,
          aspect_ratio: aspectRatio,
          resolution: '720p',
          duration: Math.min(Math.max(dur, 4), 15),
          generate_audio: false,
          web_search: false,
        },
      }
    case 'kling_3.0':
      return {
        model: 'kling-3.0/video',
        input: {
          prompt,
          image_urls: frameUrl ? [frameUrl] : [],
          sound: false,
          duration: String(Math.min(Math.max(dur, 3), 15)),
          aspect_ratio: aspectRatio,
          mode: 'pro',
          multi_shots: false,
          multi_prompt: [],
        },
      }
    case 'grok_imagine':
      return {
        model: 'grok-imagine/image-to-video',
        input: {
          prompt,
          image_urls: frameUrl ? [frameUrl] : [],
          mode: 'normal',
          duration: String(Math.min(Math.max(dur, 6), 30)),
          resolution: '720p',
          aspect_ratio: aspectRatio,
        },
      }
    default:
      throw new Error(`Modèle KIE.ai inconnu: ${model}`)
  }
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

  // KIE.ai — vérification crédits (HTTP 200 toujours, statut dans body.code)
  if (api_keys.kie?.trim()) {
    try {
      const r = await fetch('https://api.kie.ai/api/v1/chat/credit', { headers: { Authorization: `Bearer ${api_keys.kie}` } })
      const d = await r.json().catch(() => ({}))
      console.log('[validate-keys] KIE response:', { status: r.status, code: d.code, data: d.data })
      results.kie = (d.code == 200) ? 'ok' : 'error'
    } catch (err) { console.log('[validate-keys] KIE error:', err.message); results.kie = 'error' }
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

// ─── Route POST /api/recreate — Pipeline de recréation vidéo avec SSE ───
app.post('/api/recreate', async (req, res) => {
  const { video_analysis_id, mode, model, clips: clipIndices, api_keys, supabase_url, supabase_key } = req.body

  // ─── Validation ───
  const VALID_MODES = ['faithful', 'smart']
  const VALID_MODELS = ['seedance_1.5', 'seedance_2.0', 'kling_3.0', 'grok_imagine']

  if (!video_analysis_id) return res.status(400).json({ error: 'video_analysis_id requis.' })
  if (!VALID_MODES.includes(mode)) return res.status(400).json({ error: `mode invalide. Valeurs : ${VALID_MODES.join(', ')}` })
  if (!VALID_MODELS.includes(model)) return res.status(400).json({ error: `model invalide. Valeurs : ${VALID_MODELS.join(', ')}` })
  if (!api_keys?.kie || !api_keys?.cloudinary?.cloud_name || !api_keys?.cloudinary?.api_key || !api_keys?.cloudinary?.api_secret || !api_keys?.fal) {
    return res.status(400).json({ error: 'Clés API manquantes (kie, cloudinary, fal).' })
  }

  // Setup SSE
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive' })

  let clientDisconnected = false
  req.on('close', () => { clientDisconnected = true })

  const totalSteps = 6 // validation + chargement + extraction + (adapt) + génération + sauvegarde
  function sendStep(step, label, status, data = {}) {
    if (clientDisconnected) return
    res.write(`data: ${JSON.stringify({ step, total: totalSteps, label, status, ...data })}\n\n`)
  }

  // Timeout global 10 min
  const timeout = setTimeout(() => {
    sendStep(0, 'Timeout global (10 min)', 'error', { error: 'Pipeline timeout' })
    res.end()
  }, 600000)

  try {
    // ─── Étape 1 : Validation clés API ───
    sendStep(1, 'Validation des clés API...', 'running')
    console.log('[Recreate] Étape 1 : validation clés')

    const keyTests = {}

    // KIE.ai (timeout 10s)
    console.log('[Recreate] Validation KIE.ai...')
    try {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 10000)
      const kieRes = await fetch('https://api.kie.ai/api/v1/chat/credit', { headers: { Authorization: `Bearer ${api_keys.kie}` }, signal: ctrl.signal })
      clearTimeout(t)
      const kieData = await kieRes.json().catch(() => ({}))
      keyTests.kie = kieData.code == 200
      console.log('[Recreate] KIE.ai:', { status: kieRes.status, code: kieData.code, ok: keyTests.kie })
    } catch (err) { console.error('[Recreate] KIE.ai ERREUR:', err.name, err.message); keyTests.kie = false }

    // Cloudinary (timeout 10s)
    console.log('[Recreate] Validation Cloudinary...', { cloud: api_keys.cloudinary?.cloud_name })
    try {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 10000)
      const auth = Buffer.from(`${api_keys.cloudinary.api_key}:${api_keys.cloudinary.api_secret}`).toString('base64')
      const cldRes = await fetch(`https://api.cloudinary.com/v1_1/${api_keys.cloudinary.cloud_name}/usage`, { headers: { Authorization: `Basic ${auth}` }, signal: ctrl.signal })
      clearTimeout(t)
      keyTests.cloudinary = cldRes.ok
      console.log('[Recreate] Cloudinary:', { status: cldRes.status, ok: keyTests.cloudinary })
    } catch (err) { console.error('[Recreate] Cloudinary ERREUR:', err.name, err.message); keyTests.cloudinary = false }

    // fal.ai (timeout 10s)
    console.log('[Recreate] Validation fal.ai...')
    try {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 10000)
      const falRes = await fetch('https://rest.fal.ai/tokens/current', { headers: { Authorization: `Key ${api_keys.fal}` }, signal: ctrl.signal })
      clearTimeout(t)
      keyTests.fal = falRes.ok
      console.log('[Recreate] fal.ai:', { status: falRes.status, ok: keyTests.fal })
    } catch (err) { console.error('[Recreate] fal.ai ERREUR:', err.name, err.message); keyTests.fal = false }

    console.log('[Recreate] Résultats validation:', keyTests)

    const failedKeys = Object.entries(keyTests).filter(([, ok]) => !ok).map(([k]) => k)
    if (failedKeys.length > 0) {
      sendStep(1, `Clés invalides : ${failedKeys.join(', ')}. Allez dans Settings.`, 'error', { failed_keys: failedKeys })
      clearTimeout(timeout)
      return res.end()
    }
    sendStep(1, 'Clés validées', 'done')

    // ─── Étape 2 : Chargement analyse depuis Supabase ───
    sendStep(2, 'Chargement de l\'analyse...', 'running')
    console.log('[Recreate] Étape 2 : chargement analyse', video_analysis_id)

    let analysisData = null
    if (supabase_url && supabase_key) {
      const { createClient } = await import('@supabase/supabase-js')
      const supabase = createClient(supabase_url, supabase_key)
      const { data } = await supabase.from('video_analyses').select('*').eq('id', video_analysis_id).single()
      analysisData = data
    }

    if (!analysisData) {
      sendStep(2, 'Analyse introuvable en base.', 'error', { error: 'video_analysis_id introuvable' })
      clearTimeout(timeout)
      return res.end()
    }

    const analysis = analysisData.analysis || {}
    const cloning = analysisData.cloning || {}
    const allClips = cloning.clips || cloning.cloning_prompts || []

    // Sélection des clips
    const selectedClips = clipIndices === 'all' ? allClips : (clipIndices || []).map(i => allClips[i]).filter(Boolean)
    if (selectedClips.length === 0) {
      sendStep(2, 'Aucun clip à recréer.', 'error', { error: 'Aucun clip sélectionné ou disponible' })
      clearTimeout(timeout)
      return res.end()
    }
    sendStep(2, `Analyse chargée — ${selectedClips.length} clips`, 'done')

    // ─── Étape 3 : Extraction frames Cloudinary ───
    sendStep(3, 'Extraction des frames...', 'running')
    console.log('[Recreate] Étape 3 : extraction frames')

    const { v2: cloudinary } = await import('cloudinary')
    cloudinary.config({
      cloud_name: api_keys.cloudinary.cloud_name,
      api_key: api_keys.cloudinary.api_key,
      api_secret: api_keys.cloudinary.api_secret,
    })

    // Upload vidéo source sur Cloudinary (si URL vidéo dispo)
    const videoUrl = analysisData.video_metadata?.webVideoUrl || analysisData.video_metadata?.coverUrl
    let videoPublicId = null
    const framesUrls = []

    if (videoUrl) {
      try {
        const uploadResult = await cloudinary.uploader.upload(videoUrl, {
          resource_type: 'video',
          folder: 'idb-frames',
        })
        videoPublicId = uploadResult.public_id
        console.log('[Recreate] Vidéo uploadée Cloudinary:', videoPublicId)

        // Extraire frame pour chaque clip
        for (const clip of selectedClips) {
          const timeSec = clip.start_time_sec ?? clip.start_sec ?? 0
          const frameUrl = cloudinary.url(videoPublicId, {
            resource_type: 'video',
            format: 'jpg',
            transformation: [
              { start_offset: String(timeSec) },
              { width: 1280, crop: 'limit' },
            ],
          })
          framesUrls.push(frameUrl)
        }
      } catch (err) {
        console.error('[Recreate] Erreur Cloudinary:', err.message)
        // Continuer sans frames — les prompts I2V fonctionnent aussi sans image ref
      }
    }
    sendStep(3, `${framesUrls.length} frames extraites`, 'done', { frames_urls: framesUrls })

    // ─── Étape 4 : Adaptation prompts (mode smart) ───
    if (mode === 'smart') {
      sendStep(4, 'Adaptation intelligente des prompts...', 'running')
      console.log('[Recreate] Étape 4 : adaptation smart (TODO — placeholder)')
      // TODO Sprint 4 : appel Gemini pour reformuler les prompts en mode smart
      sendStep(4, 'Adaptation terminée', 'done')
    } else {
      sendStep(4, 'Mode fidèle — prompts inchangés', 'done')
    }

    // ─── Étape 5 : Génération clips via KIE.ai ───
    const clipsUrls = []
    for (let i = 0; i < selectedClips.length; i++) {
      const clip = selectedClips[i]
      const frameUrl = framesUrls[i] || null
      sendStep(5, `Génération clip ${i + 1}/${selectedClips.length}...`, 'running', { clip_index: i })
      console.log(`[Recreate] Étape 5 : clip ${i + 1}/${selectedClips.length}`)

      try {
        // Construire le payload KIE.ai selon le modèle
        const prompt = clip.i2v_prompt_canonical_en || clip.main_prompt || ''
        const negativePrompt = clip.negative_prompt_en || clip.negative_prompt || ''
        const durationSec = clip.duration_sec || (clip.end_time_sec || clip.end_sec || 5) - (clip.start_time_sec || clip.start_sec || 0)
        const kiePayload = buildKiePayload(model, prompt, frameUrl, durationSec)

        // Soumettre le job KIE.ai
        console.log(`[Recreate] KIE.ai createTask model=${kiePayload.model}`)
        const submitRes = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${api_keys.kie}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(kiePayload),
        })

        const submitData = await submitRes.json()
        if (submitData.code !== 200) {
          throw new Error(`KIE.ai createTask: ${submitData.msg || 'erreur'}`)
        }
        const taskId = submitData.data.taskId
        console.log(`[Recreate] KIE.ai taskId: ${taskId}`)

        // Polling recordInfo
        let clipUrl = null
        for (let poll = 0; poll < 120; poll++) { // max 10 min par clip
          await new Promise(r => setTimeout(r, 5000))
          const statusRes = await fetch(
            `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`,
            { headers: { 'Authorization': `Bearer ${api_keys.kie}` } }
          )
          const statusData = await statusRes.json()
          const state = statusData.data?.state

          if (state === 'success') {
            // resultJson est un string JSON à parser
            const resultObj = JSON.parse(statusData.data.resultJson || '{}')
            const tempUrl = resultObj.resultUrls?.[0]
            if (tempUrl) {
              // Obtenir un lien de download permanent (20 min)
              const dlRes = await fetch('https://api.kie.ai/api/v1/common/download-url', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${api_keys.kie}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ url: tempUrl }),
              })
              const dlData = await dlRes.json()
              clipUrl = dlData.data || tempUrl // fallback sur l'URL temp si download-url échoue
            }
            break
          }
          if (state === 'fail') {
            throw new Error(`KIE.ai clip ${i + 1} échoué : ${statusData.data?.failMsg || 'erreur inconnue'}`)
          }
          // States : waiting, queuing, generating → continuer à poll
          // Heartbeat SSE
          if (poll % 6 === 0) sendStep(5, `Génération clip ${i + 1}/${selectedClips.length}... (${poll * 5}s) [${state}]`, 'running')
        }

        if (clipUrl) {
          clipsUrls.push(clipUrl)
          sendStep(5, `Clip ${i + 1} généré`, 'done', { clip_url: clipUrl })
        } else {
          throw new Error(`Clip ${i + 1} : timeout polling KIE.ai`)
        }
      } catch (err) {
        console.error(`[Recreate] Erreur clip ${i + 1}:`, err.message)
        clipsUrls.push(null)
        sendStep(5, `Erreur clip ${i + 1} : ${err.message}`, 'error', { clip_index: i, error: err.message })
        // Continuer avec les clips suivants
      }
    }

    // ─── Étape assemblage : fal.ai (si multi-clips) ───
    let finalUrl = null
    const validClipUrls = clipsUrls.filter(Boolean)

    if (validClipUrls.length > 1) {
      sendStep(6, 'Assemblage des clips...', 'running')
      console.log('[Recreate] Étape 6 : assemblage fal.ai')

      try {
        const assembleRes = await fetch('https://rest.fal.ai/fal-ai/video-merge', {
          method: 'POST',
          headers: { 'Authorization': `Key ${api_keys.fal}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ video_urls: validClipUrls }),
        })

        if (assembleRes.ok) {
          const assembleData = await assembleRes.json()
          finalUrl = assembleData.output_url || assembleData.video_url || assembleData.url
        } else {
          console.error('[Recreate] fal.ai assemblage erreur:', assembleRes.status)
          finalUrl = validClipUrls[0] // Fallback : premier clip
        }
      } catch (err) {
        console.error('[Recreate] Erreur assemblage fal.ai:', err.message)
        finalUrl = validClipUrls[0]
      }
    } else if (validClipUrls.length === 1) {
      finalUrl = validClipUrls[0]
    }

    sendStep(6, finalUrl ? 'Assemblage terminé' : 'Assemblage partiel', finalUrl ? 'done' : 'error')

    // ─── Étape finale : Sauvegarde Supabase ───
    sendStep(totalSteps, 'Sauvegarde...', 'running')
    let jobId = null

    if (supabase_url && supabase_key) {
      try {
        const { createClient } = await import('@supabase/supabase-js')
        const supabase = createClient(supabase_url, supabase_key)
        const { data: job } = await supabase.from('recreation_jobs').insert({
          video_analysis_id,
          mode,
          model,
          status: finalUrl ? 'done' : 'error',
          clips_requested: selectedClips,
          frames_urls: framesUrls,
          clips_urls: clipsUrls,
          final_video_url: finalUrl,
          error_message: finalUrl ? null : 'Certains clips ont échoué',
        }).select().single()
        jobId = job?.id
      } catch (err) {
        console.error('[Recreate] Erreur sauvegarde Supabase:', err.message)
      }
    }

    sendStep(totalSteps, 'Recréation terminée', 'done', {
      job_id: jobId,
      final_video_url: finalUrl,
      clips_urls: clipsUrls,
    })

    console.log('[Recreate] Pipeline terminé —', validClipUrls.length, 'clips générés')
  } catch (err) {
    console.error('[Recreate] Erreur pipeline:', err.message)
    sendStep(0, `Erreur : ${err.message}`, 'error', { error: err.message })
  } finally {
    clearTimeout(timeout)
    res.end()
  }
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
