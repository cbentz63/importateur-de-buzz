import express from 'express'
import cors from 'cors'
import { readFileSync, writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

const app = express()
app.use(cors())
app.use(express.json({ limit: '100mb' }))

const GEMINI_BASE = 'https://generativelanguage.googleapis.com'

// Dédup in-flight : empêche 2 analyses parallèles sur la même vidéo (StrictMode, double-clic, 2 tabs).
const inflightAnalyses = new Set()

// ─── Charger les prompts V4 ───
const V4_CALL1 = readFileSync(join(__dirname, 'prompts/v4-call1-audio-hook.md'), 'utf-8')
const V4_CALL2 = readFileSync(join(__dirname, 'prompts/v4-call2-visuals.md'), 'utf-8')
const V4_CALL3 = readFileSync(join(__dirname, 'prompts/v4-call3-narrative.md'), 'utf-8')
const V4_CALL4 = readFileSync(join(__dirname, 'prompts/v4-call4-prompts.md'), 'utf-8')
const BRAND_PROMPT_TEMPLATE = readFileSync(join(__dirname, 'prompts/brand-proposals.md'), 'utf-8')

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
// Erreur custom : on marque les 429 (quota exceeded) pour permettre au caller de réagir
class GeminiQuotaError extends Error {
  constructor(message, retryAfterSec) {
    super(message)
    this.name = 'GeminiQuotaError'
    this.retryAfterSec = retryAfterSec
  }
}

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

    if (res.status === 429) {
      const errData = await res.json().catch(() => ({}))
      // Extraire le retry delay (ex: "retry in 43s" ou retryDelay: "43s")
      const errMsg = errData?.error?.message || ''
      const retryDelayMatch = errMsg.match(/retry in (\d+)s|retryDelay["':\s]+(\d+)s/i)
      const retryAfterSec = retryDelayMatch ? parseInt(retryDelayMatch[1] || retryDelayMatch[2]) : 60
      console.log(`  [${label}] Rate limit 429 — retry-after: ${retryAfterSec}s`)
      throw new GeminiQuotaError(`Quota Gemini dépassé (retry in ${retryAfterSec}s)`, retryAfterSec)
    }

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      const errMsg = errData?.error?.message || `Erreur ${res.status}`
      if (attempt < maxRetries) continue
      throw new Error(errMsg)
    }

    const data = await res.json()
    const candidate = data?.candidates?.[0]
    const text = candidate?.content?.parts?.[0]?.text
    const finishReason = candidate?.finishReason
    if (finishReason && finishReason !== 'STOP') {
      console.warn(`  [${label}] finishReason: ${finishReason}`)
    }
    if (!text) {
      if (attempt < maxRetries) continue
      throw new Error('Gemini n\'a retourné aucun texte.')
    }

    return text
  }
}

// ─── Helper : parser JSON Gemini avec nettoyage robuste ───
function parseGeminiJson(text) {
  // 1. Retirer backticks markdown
  let cleaned = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()

  // 2. Essayer le parse direct
  try { return JSON.parse(cleaned) } catch { /* continue */ }

  // 3. Réparer accolades/crochets manquants
  try {
    let repaired = cleaned
    const o = (repaired.match(/\{/g) || []).length - (repaired.match(/\}/g) || []).length
    for (let j = 0; j < o; j++) repaired += '}'
    const b = (repaired.match(/\[/g) || []).length - (repaired.match(/\]/g) || []).length
    for (let j = 0; j < b; j++) repaired += ']'
    return JSON.parse(repaired)
  } catch { /* continue */ }

  // 4. Extraction agressive : premier { → dernier }
  const first = text.indexOf('{')
  const last = text.lastIndexOf('}')
  if (first >= 0 && last > first) {
    const extracted = text.slice(first, last + 1).replace(/,\s*([}\]])/g, '$1')
    try { return JSON.parse(extracted) } catch { /* continue */ }
  }

  // 5. Échec total
  throw new Error(`JSON invalide — début: ${text.slice(0, 150)}`)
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

// ─── Helper : construire le payload KIE.ai selon le modèle (specs officielles) ───
function buildKiePayload(model, prompt, frameUrl, durationSec, generateAudio = false) {
  // Guard : frameUrl doit être un string URL ou null
  const img = (typeof frameUrl === 'string' && frameUrl.startsWith('http')) ? frameUrl : null
  const dur = Math.round(durationSec || 5)

  // Seedance 1.5 n'accepte que 4, 8 ou 12
  const snap = (val, allowed) => allowed.reduce((best, v) => Math.abs(v - val) < Math.abs(best - val) ? v : best)

  switch (model) {
    // ── Seedance 1.5 Pro ──
    case 'seedance_1.5':
      return {
        model: 'bytedance/seedance-1.5-pro',
        input: {
          prompt,
          input_urls: img ? [img] : [],
          aspect_ratio: '9:16',
          resolution: '720p',
          duration: String(snap(dur, [4, 8, 12])),
          fixed_lens: false,
          generate_audio: generateAudio,
        },
      }

    // ── Seedance 2.0 ──
    case 'seedance_2.0':
      return {
        model: 'bytedance/seedance-2',
        input: {
          prompt,
          ...(img ? { first_frame_url: img } : {}),
          aspect_ratio: '9:16',
          resolution: '720p',
          duration: String(Math.min(Math.max(dur, 4), 15)),
          generate_audio: generateAudio,
          web_search: false,
        },
      }

    // ── Seedance 2.0 Fast ──
    case 'seedance_2.0_fast':
      return {
        model: 'bytedance/seedance-2-fast',
        input: {
          prompt,
          ...(img ? { first_frame_url: img } : {}),
          aspect_ratio: '9:16',
          resolution: '720p',
          duration: String(Math.min(Math.max(dur, 4), 15)),
          generate_audio: generateAudio,
          web_search: false,
        },
      }

    // ── Kling 3.0 ──
    case 'kling_3.0':
      return {
        model: 'kling-3.0/video',
        input: {
          prompt,
          image_urls: img ? [img] : [],
          aspect_ratio: '9:16',
          duration: String(Math.min(Math.max(dur, 3), 15)),
          sound: generateAudio,
          mode: 'std',
          multi_shots: false,
        },
      }

    // ── Grok Imagine ── (audio auto via prompt, pas de flag generate_audio)
    case 'grok_imagine':
      return {
        model: img ? 'grok-imagine/image-to-video' : 'grok-imagine/text-to-video',
        input: {
          prompt,
          ...(img ? { image_urls: [img] } : {}),
          aspect_ratio: '9:16',
          resolution: '720p',
          duration: String(Math.min(Math.max(dur, 6), 30)),
          mode: 'normal',
        },
      }

    default:
      throw new Error(`Modèle KIE.ai inconnu: ${model}`)
  }
}

// ─── Helper : messages d'erreur explicites pour Gemini ───
function classifyGeminiError(errDetails) {
  const s = typeof errDetails === 'string' ? errDetails : JSON.stringify(errDetails || '')
  const lower = s.toLowerCase()
  if (/quota|rate.?limit|429|resource.?exhaust/i.test(lower)) {
    return { error: 'Limite de requêtes Gemini atteinte (5/minute sur le plan gratuit). Attendez 1-2 minutes et réessayez.', code: 'RATE_LIMIT' }
  }
  if (/api.?key|invalid|401|403|permission|authenticat/i.test(lower)) {
    return { error: 'Clé Gemini invalide ou expirée. Vérifiez votre clé dans les Paramètres.', code: 'INVALID_KEY' }
  }
  if (/timeout|econnreset|enotfound|network|socket hang up/i.test(lower)) {
    return { error: 'Le serveur Gemini ne répond pas. Réessayez dans quelques instants.', code: 'TIMEOUT' }
  }
  return { error: 'Erreur d\'analyse. Réessayez. Si le problème persiste, vérifiez vos clés API dans les Paramètres.', code: 'UNKNOWN', details: s.slice(0, 300) }
}

// ─── Route POST /api/analyze ───
app.post('/api/analyze', async (req, res) => {
  const { videoDownloadUrl, geminiApiKey, videoInfo } = req.body
  if (!videoDownloadUrl || !geminiApiKey) {
    return res.status(400).json({ error: 'videoDownloadUrl et geminiApiKey requis.', step: 0 })
  }

  // ─── Dédup in-flight (defense in depth contre double-fetch StrictMode / 2 tabs) ───
  if (inflightAnalyses.has(videoDownloadUrl)) {
    return res.status(202).json({
      status: 'in_progress',
      message: 'Une analyse de cette vidéo est déjà en cours, patience...',
      code: 'IN_PROGRESS',
    })
  }
  inflightAnalyses.add(videoDownloadUrl)
  const cleanupInflight = () => inflightAnalyses.delete(videoDownloadUrl)
  res.on('finish', cleanupInflight)
  res.on('close', cleanupInflight)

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
    const classified = classifyGeminiError(err.message)
    return res.json({ ...classified, step: 2 })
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

  // ─── ÉTAPES 4-7 : 4 appels Gemini ───
  // Stratégie : tenter parallèle d'abord (rapide pour plans payants).
  // Si quota free tier déclenché (429), basculer en séquentiel avec délai 15s entre appels.
  console.log('=== ÉTAPE 4-7 : Tentative parallèle (Appels 1-3 + Autopsie) ===')

  let call1Result = null, call2Result = null, call3Result = null, summary = null
  const errors = {}

  const userMsg = 'Analyse cette vidéo TikTok selon les instructions système. Retourne le JSON complet.'

  const autopsieBody = {
    contents: [{ parts: [
      { file_data: { mime_type: 'video/mp4', file_uri: fileUri } },
      { text: buildFrenchPrompt({ video_info: videoInfo }) },
    ] }],
  }

  // Helper : exécute les 4 appels en séquentiel avec délai entre chaque
  async function runSequential(initial = {}) {
    const DELAY_MS = 15000 // 15s entre chaque appel pour rester sous 5/min
    call1Result = initial.call1 || null
    call2Result = initial.call2 || null
    call3Result = initial.call3 || null
    summary = initial.summary || null

    const tasks = [
      { key: 'call1', label: 'V4-Call1-AudioHook', skip: !!call1Result, fn: () => callGeminiVideo(geminiApiKey, fileUri, V4_CALL1, userMsg, 'V4-Call1-AudioHook') },
      { key: 'call2', label: 'V4-Call2-Visuals',   skip: !!call2Result, fn: () => callGeminiVideo(geminiApiKey, fileUri, V4_CALL2, userMsg, 'V4-Call2-Visuals') },
      { key: 'call3', label: 'V4-Call3-Narrative', skip: !!call3Result, fn: () => callGeminiVideo(geminiApiKey, fileUri, V4_CALL3, userMsg, 'V4-Call3-Narrative') },
      { key: 'call5', label: 'V4-Call5-Autopsie',  skip: !!summary,     fn: () => callGemini(geminiApiKey, autopsieBody, { label: 'V4-Call5-Autopsie' }) },
    ]

    for (let idx = 0; idx < tasks.length; idx++) {
      const t = tasks[idx]
      if (t.skip) { console.log(`=== [Séquentiel] ${t.label} déjà OK, skip ===`); continue }

      // Délai avant chaque appel sauf le premier
      if (idx > 0 && tasks.slice(0, idx).some(p => !p.skip)) {
        console.log(`=== [Séquentiel] Attente ${DELAY_MS / 1000}s avant ${t.label}... ===`)
        await new Promise(r => setTimeout(r, DELAY_MS))
      }

      // Boucle retry sur quota dépassé
      let success = false
      for (let attempt = 0; attempt < 3 && !success; attempt++) {
        try {
          const result = await t.fn()
          if (t.key === 'call1') call1Result = result
          else if (t.key === 'call2') call2Result = result
          else if (t.key === 'call3') call3Result = result
          else if (t.key === 'call5') summary = result
          console.log(`=== [Séquentiel] ${t.label} OK ===`)
          success = true
        } catch (err) {
          if (err instanceof GeminiQuotaError) {
            const wait = (err.retryAfterSec + 2) * 1000
            console.log(`=== [Séquentiel] ${t.label} quota dépassé, attente ${wait / 1000}s puis retry ===`)
            await new Promise(r => setTimeout(r, wait))
          } else {
            console.error(`=== [Séquentiel] ${t.label} ÉCHOUÉ ===`, err.message)
            errors[t.key] = err.message
            break
          }
        }
      }
    }
  }

  // ── 1. Tentative parallèle ──
  let quotaHit = false
  const [r1, r2, r3, r5] = await Promise.allSettled([
    callGeminiVideo(geminiApiKey, fileUri, V4_CALL1, userMsg, 'V4-Call1-AudioHook').then(r => { call1Result = r; console.log('=== Appel 1 OK ===', Object.keys(r)); return r }),
    callGeminiVideo(geminiApiKey, fileUri, V4_CALL2, userMsg, 'V4-Call2-Visuals').then(r => { call2Result = r; console.log('=== Appel 2 OK ===', Object.keys(r)); return r }),
    callGeminiVideo(geminiApiKey, fileUri, V4_CALL3, userMsg, 'V4-Call3-Narrative').then(r => { call3Result = r; console.log('=== Appel 3 OK ===', Object.keys(r)); return r }),
    callGemini(geminiApiKey, autopsieBody, { label: 'V4-Call5-Autopsie' }).then(text => { summary = text; console.log('=== Appel 5 (Autopsie) OK ===', text?.length, 'chars'); return text }),
  ])

  // Détecter si au moins un appel a échoué pour quota dépassé
  const results = [r1, r2, r3, r5]
  for (const r of results) {
    if (r.status === 'rejected' && r.reason instanceof GeminiQuotaError) {
      quotaHit = true
      break
    }
  }

  // ── 2. Fallback séquentiel si quota détecté ──
  if (quotaHit) {
    console.log('=== ⚠️ Quota free tier détecté → bascule en mode SÉQUENTIEL ===')
    await runSequential({ call1: call1Result, call2: call2Result, call3: call3Result, summary })
  } else {
    // Logger les autres erreurs non bloquantes
    if (r1.status === 'rejected') { errors.call1 = r1.reason.message; console.error('=== Appel 1 ÉCHOUÉ ===', r1.reason.message) }
    if (r2.status === 'rejected') { errors.call2 = r2.reason.message; console.error('=== Appel 2 ÉCHOUÉ ===', r2.reason.message) }
    if (r3.status === 'rejected') { errors.call3 = r3.reason.message; console.error('=== Appel 3 ÉCHOUÉ ===', r3.reason.message) }
    if (r5.status === 'rejected') { errors.call5 = r5.reason.message; console.error('=== Appel 5 ÉCHOUÉ ===', r5.reason.message) }
  }

  // Si aucun appel n'a réussi → erreur explicite
  if (!call1Result && !call2Result && !call3Result) {
    const firstErr = errors.call1 || errors.call2 || errors.call3 || errors.call5 || ''
    const classified = classifyGeminiError(firstErr)
    return res.json({ ...classified, step: 4 })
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
  // Si on était en mode séquentiel, attendre 15s avant le call 4
  if (quotaHit) {
    console.log('=== [Séquentiel] Attente 15s avant Appel 4... ===')
    await new Promise(r => setTimeout(r, 15000))
  }
  let cloning = null, cloningError = null
  const promptWithContext = V4_CALL4.replace('{ANALYSIS_JSON}', JSON.stringify(analysis))
  for (let attempt = 0; attempt < 3 && !cloning; attempt++) {
    try {
      cloning = await callGeminiVideo(geminiApiKey, fileUri, promptWithContext, 'Génère les prompts de recréation pour cette vidéo selon les instructions et l\'analyse fournie.', 'V4-Call4-Prompts')
      console.log('=== Appel 4 OK ===', { clips: cloning?.clips?.length || 0 })
    } catch (err) {
      if (err instanceof GeminiQuotaError) {
        const wait = (err.retryAfterSec + 2) * 1000
        console.log(`=== Appel 4 quota dépassé, attente ${wait / 1000}s puis retry ===`)
        await new Promise(r => setTimeout(r, wait))
      } else {
        cloningError = err.message
        console.error('=== Appel 4 ÉCHOUÉ (non bloquant) ===', err.message)
        break
      }
    }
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

// ─── Route POST /api/upload-brand-photo — Upload signé Cloudinary ───
app.post('/api/upload-brand-photo', async (req, res) => {
  const { image_data, cloud_name, api_key, api_secret } = req.body
  if (!image_data || !cloud_name || !api_key || !api_secret) {
    return res.status(400).json({ error: 'image_data, cloud_name, api_key et api_secret requis.' })
  }
  try {
    const { v2: cloudinary } = await import('cloudinary')
    cloudinary.config({ cloud_name, api_key, api_secret })
    const result = await cloudinary.uploader.upload(image_data, {
      folder: 'idb-brand',
      resource_type: 'image',
      transformation: [{ width: 1280, crop: 'limit' }, { quality: 'auto' }],
    })
    console.log('[Brand Photo] Uploadée:', result.secure_url)
    res.json({ url: result.secure_url, public_id: result.public_id })
  } catch (err) {
    console.error('[Brand Photo] Erreur upload:', err.message)
    res.status(500).json({ error: `Upload échoué : ${err.message}` })
  }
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

  // fal.ai — pas d'endpoint de validation dédié, check de format uniquement
  if (api_keys.fal?.trim() && api_keys.fal.trim().length >= 10) {
    results.fal = 'format ok'
  } else { results.fal = 'error' }

  console.log('[validate-keys] Résultats:', results)
  res.json({ results })
})

// ─── Route POST /api/recreate — Lance le pipeline en arrière-plan, retourne { job_id } ───
app.post('/api/recreate', async (req, res) => {
  let { video_analysis_id, tiktok_url, mode, model, clips: clipIndices, keep_audio, target_language, gemini_key, api_keys, supabase_url, supabase_key, brand_brief, brand_proposal } = req.body
  console.log('[Recreate] POST reçu —', { mode, model, keep_audio, target_language, brand: !!brand_proposal, brand_scenes: brand_proposal?.scenes?.length, video_analysis_id: video_analysis_id?.slice(0, 8), tiktok_url: tiktok_url?.slice(0, 60) })
  if (mode === 'brand') console.log('[Recreate] Brand brief:', JSON.stringify(brand_brief || {}).slice(0, 300))
  if (mode === 'brand') console.log('[Recreate] Brand proposal title:', brand_proposal?.title, '| scenes:', brand_proposal?.scenes?.length)

  // ─── Validation synchrone ───
  const VALID_MODES = ['faithful', 'smart', 'brand']
  const VALID_MODELS = ['seedance_1.5', 'seedance_2.0', 'seedance_2.0_fast', 'kling_3.0', 'grok_imagine']

  if (!video_analysis_id && !tiktok_url) return res.status(400).json({ error: 'video_analysis_id ou tiktok_url requis.' })
  if (!VALID_MODES.includes(mode)) return res.status(400).json({ error: `mode invalide. Valeurs : ${VALID_MODES.join(', ')}` })
  if (!VALID_MODELS.includes(model)) return res.status(400).json({ error: `model invalide. Valeurs : ${VALID_MODELS.join(', ')}` })
  if (!api_keys?.kie || !api_keys?.cloudinary?.cloud_name || !api_keys?.cloudinary?.api_key || !api_keys?.cloudinary?.api_secret || !api_keys?.fal) {
    return res.status(400).json({ error: 'Clés API manquantes (kie, cloudinary, fal).' })
  }
  if (!supabase_url || !supabase_key) {
    return res.status(400).json({ error: 'Supabase non configuré. Allez dans Settings.' })
  }

  // Normaliser video_analysis_id : 'none' → null (FK exige UUID ou NULL)
  if (!video_analysis_id || video_analysis_id === 'none') video_analysis_id = null

  // ─── Créer le job dans Supabase et répondre immédiatement ───
  const { createClient } = await import('@supabase/supabase-js')
  const supabase = createClient(supabase_url, supabase_key)

  const { data: job, error: insertErr } = await supabase.from('recreation_jobs').insert({
    mode, model, status: 'pending',
    progress_data: { steps: [{ step: 0, label: 'Démarrage...', status: 'running' }] },
    clips_requested: [],
  }).select().single()

  if (insertErr || !job) {
    const msg = insertErr?.message || 'Inconnue'
    console.error('[Recreate] Erreur création job:', msg, insertErr)
    // Détection du schéma mal typé (colonnes integer au lieu de jsonb)
    if (/integer|type mismatch|invalid input syntax/i.test(msg)) {
      return res.status(500).json({
        error: 'Schéma Supabase incompatible. Exécutez le script docs/migration-fix-recreation-jobs.sql dans le SQL Editor Supabase.',
        details: msg,
      })
    }
    return res.status(500).json({ error: 'Impossible de créer le job de recréation.', details: msg })
  }

  const jobId = job.id
  console.log('[Recreate] Job créé:', jobId)
  res.json({ job_id: jobId })

  // ─── Pipeline en arrière-plan ───
  const totalSteps = 6
  const stepsLog = []

  async function updateJob(status, stepNum, label, stepStatus, extra = {}) {
    // Mettre à jour ou ajouter l'étape dans stepsLog
    const existing = stepsLog.findIndex(s => s.step === stepNum && s.label === label)
    const entry = { step: stepNum, total: totalSteps, label, status: stepStatus, ...extra }
    if (existing >= 0) stepsLog[existing] = entry
    else stepsLog.push(entry)

    const updateData = { status, progress_data: { steps: stepsLog } }
    if (extra.frames_urls) updateData.frames_urls = extra.frames_urls
    if (extra.clips_urls) updateData.clips_urls = extra.clips_urls
    if (extra.final_video_url) updateData.final_video_url = extra.final_video_url
    if (extra.error) updateData.error_message = extra.error

    await supabase.from('recreation_jobs').update(updateData).eq('id', jobId)
    console.log(`[Recreate ${jobId.slice(0, 8)}] Step ${stepNum}: ${label} [${stepStatus}]`)
  }

  // Fonction pour mettre à jour le label d'une étape running (polling heartbeat)
  async function updateStepLabel(stepNum, label, extra = {}) {
    const existing = stepsLog.findIndex(s => s.step === stepNum && s.status === 'running')
    if (existing >= 0) stepsLog[existing] = { ...stepsLog[existing], label, ...extra }
    await supabase.from('recreation_jobs').update({ progress_data: { steps: stepsLog } }).eq('id', jobId)
  }

  try {
    // ─── Étape 1 : Validation clés API ───
    await updateJob('validating', 1, 'Validation des clés API...', 'running')

    const keyTests = {}
    try {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 10000)
      const kieRes = await fetch('https://api.kie.ai/api/v1/chat/credit', { headers: { Authorization: `Bearer ${api_keys.kie}` }, signal: ctrl.signal })
      clearTimeout(t)
      const kieData = await kieRes.json().catch(() => ({}))
      keyTests.kie = kieData.code == 200
    } catch { keyTests.kie = false }

    try {
      const ctrl = new AbortController()
      const t = setTimeout(() => ctrl.abort(), 10000)
      const auth = Buffer.from(`${api_keys.cloudinary.api_key}:${api_keys.cloudinary.api_secret}`).toString('base64')
      const cldRes = await fetch(`https://api.cloudinary.com/v1_1/${api_keys.cloudinary.cloud_name}/usage`, { headers: { Authorization: `Basic ${auth}` }, signal: ctrl.signal })
      clearTimeout(t)
      keyTests.cloudinary = cldRes.ok
    } catch { keyTests.cloudinary = false }

    keyTests.fal = !!(api_keys.fal?.trim() && api_keys.fal.trim().length >= 10)

    const failedKeys = Object.entries(keyTests).filter(([, ok]) => !ok).map(([k]) => k)
    if (failedKeys.length > 0) {
      await updateJob('error', 1, `Clés invalides : ${failedKeys.join(', ')}`, 'error', { error: `Clés invalides : ${failedKeys.join(', ')}. Allez dans Settings.` })
      return
    }
    await updateJob('validating', 1, 'Clés validées', 'done')

    // ─── Étape 2 : Chargement analyse depuis Supabase ───
    await updateJob('validating', 2, 'Chargement de l\'analyse...', 'running')

    let analysisData = null
    if (video_analysis_id && video_analysis_id !== 'none') {
      const { data } = await supabase.from('video_analyses').select('*').eq('id', video_analysis_id).single()
      analysisData = data
    }
    if (!analysisData && tiktok_url) {
      const { data } = await supabase.from('video_analyses').select('*').eq('tiktok_url', tiktok_url).order('updated_at', { ascending: false }).limit(1).single()
      analysisData = data
    }

    if (!analysisData) {
      await updateJob('error', 2, 'Analyse introuvable en base', 'error', { error: 'Lancez d\'abord une analyse Gemini.' })
      return
    }

    // Lier le job à l'analyse
    await supabase.from('recreation_jobs').update({ video_analysis_id: analysisData.id }).eq('id', jobId)

    // ─── Préparer les clips selon le mode ───
    let selectedClips
    const isBrandMode = mode === 'brand' && brand_proposal?.scenes

    if (isBrandMode) {
      // Mode Marque : les clips viennent de la piste créative choisie
      const brandPhotos = brand_brief?.photo_urls || []
      selectedClips = brand_proposal.scenes.map((scene, i) => {
        // Photo assignée à cette scène (rotation si moins de photos que de scènes)
        const photo = brandPhotos[i % brandPhotos.length] || brandPhotos[0]
        const photoInstruction = photo && typeof photo === 'object' && photo.instruction
          ? `[Reference image: ${photo.instruction}]` : ''

        return {
          clip_id: i + 1,
          start_time_sec: 0,
          end_time_sec: scene.duration_sec || 5,
          duration_sec: scene.duration_sec || 5,
          i2v_prompt_canonical_en: [
            scene.visual_description,
            scene.action ? `Action: ${scene.action}` : '',
            scene.camera ? `Camera: ${scene.camera}` : '',
            scene.lighting ? `Lighting: ${scene.lighting}` : '',
            (scene.brand_element || scene.product_appearance) ? `Brand element: ${scene.brand_element || scene.product_appearance}` : '',
            photoInstruction,
          ].filter(Boolean).join('. '),
          audio_direction_en: scene.audio ? [
            scene.audio.voice_over ? `Voice-over: "${scene.audio.voice_over}"` : '',
            scene.audio.music ? `Music: ${scene.audio.music}` : '',
            scene.audio.sound_effects ? `SFX: ${scene.audio.sound_effects}` : '',
          ].filter(Boolean).join('. ') : '',
        }
      })
      console.log(`[Recreate] Mode Marque — ${selectedClips.length} scènes depuis la piste "${brand_proposal.title}"`)
      console.log('[Recreate] Piste choisie complète:')
      console.log(JSON.stringify(brand_proposal, null, 2))
      selectedClips.forEach((clip, i) => {
        console.log(`[Recreate] Clip ${i + 1} prompt I2V COMPLET:`)
        console.log(clip.i2v_prompt_canonical_en)
        if (clip.audio_direction_en) console.log(`[Recreate] Clip ${i + 1} audio: ${clip.audio_direction_en}`)
      })
      await supabase.from('recreation_jobs').update({ brand_brief, brand_proposal_chosen: brand_proposal }).eq('id', jobId)
    } else {
      // Mode Fidèle / Intelligent : clips depuis l'analyse Gemini
      const cloning = analysisData.cloning || {}
      const allClips = cloning.clips || cloning.cloning_prompts || []
      selectedClips = clipIndices === 'all' ? allClips : (clipIndices || []).map(i => allClips[i]).filter(Boolean)
    }

    if (selectedClips.length === 0) {
      await updateJob('error', 2, 'Aucun clip à recréer', 'error', { error: 'Aucun clip sélectionné ou disponible' })
      return
    }
    await supabase.from('recreation_jobs').update({ clips_requested: selectedClips }).eq('id', jobId)
    await updateJob('extracting', 2, `${isBrandMode ? 'Piste chargée' : 'Analyse chargée'} — ${selectedClips.length} clips`, 'done')

    // ─── Étape 3 : Extraction frames / Préparation assets ───
    const { v2: cloudinary } = await import('cloudinary')
    cloudinary.config({
      cloud_name: api_keys.cloudinary.cloud_name,
      api_key: api_keys.cloudinary.api_key,
      api_secret: api_keys.cloudinary.api_secret,
    })

    const framesUrls = []

    if (isBrandMode) {
      await updateJob('extracting', 3, 'Préparation des assets marque...', 'running')
      const photos = brand_brief?.photo_urls || []
      const photoUrls = photos.map(p => typeof p === 'string' ? p : p?.url).filter(Boolean)

      if (photoUrls.length === 0) {
        console.log('[Recreate] Mode Marque sans photo → text-to-video')
        for (let i = 0; i < selectedClips.length; i++) framesUrls.push(null)
        await updateJob('extracting', 3, 'Pas de visuels — text-to-video', 'done')
      } else {
        console.log(`[Recreate] Mode Marque — ${photoUrls.length} photos comme assets`)
        for (let i = 0; i < selectedClips.length; i++) {
          framesUrls.push(photoUrls[i % photoUrls.length])
        }
        await updateJob('extracting', 3, `${photoUrls.length} assets marque préparés`, 'done', { frames_urls: framesUrls })
      }
    } else {
      // Mode Fidèle / Intelligent : extraire les frames de la vidéo source
      await updateJob('extracting', 3, 'Extraction des frames...', 'running')
      const videoUrl = analysisData.video_download_url || analysisData.video_metadata?.videoUrl || null
      console.log('[Recreate] URL vidéo source:', videoUrl ? videoUrl.slice(0, 80) + '...' : 'AUCUNE')

      if (videoUrl) {
        try {
          const uploadResult = await cloudinary.uploader.upload(videoUrl, { resource_type: 'video', folder: 'idb-frames' })
          const videoPublicId = uploadResult.public_id
          for (const clip of selectedClips) {
            const timeSec = clip.start_time_sec ?? clip.start_sec ?? 0
            framesUrls.push(cloudinary.url(videoPublicId, {
              resource_type: 'video', format: 'jpg',
              transformation: [{ start_offset: String(timeSec) }, { width: 1280, crop: 'limit' }],
            }))
          }
        } catch (err) {
          console.error('[Recreate] Erreur Cloudinary:', err.message)
        }
      }
      await updateJob('extracting', 3, `${framesUrls.length} frames extraites`, 'done', { frames_urls: framesUrls })
    }

    // Clé Gemini disponible pour les étapes 4, 4B, 4.7, 4.8
    const geminiApiKey = gemini_key || api_keys.gemini || null

    // ─── Étape 4 : Adaptation prompts ───
    if (mode === 'smart') {
      await updateJob('extracting', 4, 'Adaptation intelligente des prompts...', 'running')

      if (geminiApiKey && selectedClips.length > 0) {
        try {
          const originalPrompts = selectedClips.map((c, idx) =>
            `SCENE ${idx + 1}:\n${c.i2v_prompt_canonical_en || c.main_prompt || ''}`
          ).join('\n\n')

          console.log(`[Recreate] Étape 4 — Reformulation smart: ${selectedClips.length} clips`)

          const smartResult = await callGemini(geminiApiKey, {
            contents: [{ parts: [{ text: `You are a creative director. Rewrite each video scene prompt below to achieve the SAME emotional impact and visual structure, but with a DIFFERENT aesthetic. Change the setting, color palette, props, and style while keeping the same camera movements, timing, and narrative beat. Keep all prompts in English. Respond with ONLY valid JSON, no markdown, no backticks.\n\nReturn format: { "scenes": ["rewritten prompt 1", "rewritten prompt 2", ...] }\n\n${originalPrompts}` }] }],
            generationConfig: { temperature: 0.7, maxOutputTokens: 8192, responseMimeType: 'application/json' },
          }, { maxRetries: 1, label: 'Smart-adapt' })

          const parsed = parseGeminiJson(smartResult)
          if (parsed?.scenes && Array.isArray(parsed.scenes)) {
            const count = Math.min(parsed.scenes.length, selectedClips.length)
            for (let k = 0; k < count; k++) {
              if (parsed.scenes[k] && parsed.scenes[k].length > 20) {
                console.log(`[Recreate] Étape 4 — Clip ${k + 1} reformulé: ${parsed.scenes[k].slice(0, 150)}...`)
                selectedClips[k].i2v_prompt_canonical_en = parsed.scenes[k]
              }
            }
            console.log(`[Recreate] Étape 4 — ${count} prompts reformulés`)
          } else {
            console.warn('[Recreate] Étape 4 — JSON reformulation invalide, prompts originaux conservés')
          }
        } catch (err) {
          console.warn(`[Recreate] Étape 4 — Reformulation Gemini échouée: ${err.message} — prompts originaux conservés`)
        }
      }

      await updateJob('generating', 4, 'Adaptation terminée', 'done')
    } else if (isBrandMode) {
      await updateJob('generating', 4, 'Prompts marque prêts', 'done')
    } else {
      await updateJob('generating', 4, 'Mode fidèle — prompts inchangés', 'done')
    }

    // ─── Préparation audio & langue ───
    const audioDesign = analysisData.analysis?.audio_design || analysisData.analysis?.audio_analysis || {}

    const LANG_MAP = {
      'fr': { accent: 'native Metropolitan French (France), natural Parisian accent, clear pronunciation', label: 'French', langName: 'français' },
      'en': { accent: 'native American English, clear and natural pronunciation', label: 'English', langName: 'English' },
      'es': { accent: 'native Castilian Spanish (Spain), clear and natural pronunciation', label: 'Spanish', langName: 'español' },
      'de': { accent: 'native Standard German (Hochdeutsch), clear and natural pronunciation', label: 'German', langName: 'Deutsch' },
      'pt': { accent: 'native Brazilian Portuguese, clear and natural pronunciation', label: 'Portuguese', langName: 'português' },
      'it': { accent: 'native Standard Italian, clear and natural pronunciation', label: 'Italian', langName: 'italiano' },
    }
    const LANG_ALIAS = { 'french': 'fr', 'français': 'fr', 'english': 'en', 'spanish': 'es', 'español': 'es', 'german': 'de', 'deutsch': 'de', 'portuguese': 'pt', 'português': 'pt', 'italian': 'it', 'italiano': 'it' }
    function resolveLang(code) {
      if (!code) return null
      const lower = code.toLowerCase()
      const resolved = LANG_MAP[lower] ? lower : LANG_ALIAS[lower] || null
      return resolved ? LANG_MAP[resolved] : { accent: `native ${code}, clear and natural pronunciation`, label: code, langName: code }
    }

    const targetLang = resolveLang(target_language || 'fr')
    const needsTranslation = !keep_audio && targetLang && targetLang.label !== 'English'

    // ─── Étape 4B : Traduction batch des paroles via Gemini ───
    if (needsTranslation && geminiApiKey) {
      await updateJob('extracting', 4.5, 'Traduction des paroles...', 'running')
      console.log(`[Recreate] 4B — Traduction batch: ${selectedClips.length} clips, en → ${targetLang.label}`)

      // Filtrer : envoyer à Gemini UNIQUEMENT les paroles/dialogue, pas music/sfx
      const speechPattern = /voice[- ]?over|dialogue|narrat|speaks|says|voice:/i
      const clipTexts = []
      const clipNonSpeech = new Map() // index → parties non-speech à réinjecter après

      for (let ci = 0; ci < selectedClips.length; ci++) {
        const audio = selectedClips[ci].audio_direction_en || ''
        if (!audio) { clipTexts.push(`CLIP ${ci + 1}:\n(no dialogue)`); continue }

        // Séparer les phrases speech vs non-speech (music/sfx/ambient)
        const sentences = audio.split(/\.\s+/)
        const speech = []
        const nonSpeech = []
        for (const s of sentences) {
          if (speechPattern.test(s) || /"[^"]+"/.test(s)) { speech.push(s) }
          else { nonSpeech.push(s) }
        }
        clipNonSpeech.set(ci, nonSpeech)
        clipTexts.push(`CLIP ${ci + 1}:\n${speech.length > 0 ? speech.join('. ') : '(no dialogue)'}`)
      }

      const voiceOverLine = audioDesign.voice_over_present && audioDesign.voice_over_text
        ? `\nVOICE_OVER_TEXT (global):\n${audioDesign.voice_over_text}`
        : ''

      const batchPrompt = `Translate spoken dialogue/voice-over into ${targetLang.label} (${targetLang.langName}). Respond with ONLY valid JSON, no markdown, no backticks, no explanation.

RULES:
- Translate ONLY spoken words/dialogue — NOT technical descriptions
- Keep it natural and colloquial in ${targetLang.langName}
- Preserve emotional tone and approximate length (lip-sync)
- If a clip has no dialogue, return it unchanged

${clipTexts.join('\n\n')}${voiceOverLine}

JSON format:
{ "clips": [ { "clip": 1, "translated_audio_direction": "..." } ]${voiceOverLine ? ', "translated_voice_over": "..."' : ''} }`

      try {
        const result = await callGemini(geminiApiKey, {
          contents: [{ parts: [{ text: batchPrompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 4096, responseMimeType: 'application/json' },
        }, { maxRetries: 1, label: 'Translate-batch' })

        console.log(`[Recreate] 4B — Réponse Gemini brute (500 chars): ${result.slice(0, 500)}`)
        let parsed
        try {
          parsed = parseGeminiJson(result)
        } catch (parseErr) {
          console.error('[Recreate] 4B — Impossible de parser:', parseErr.message)
          parsed = null
        }
        if (parsed?.clips && Array.isArray(parsed.clips)) {
          for (const t of parsed.clips) {
            const idx = (t.clip || t.clip_number || 0) - 1
            if (idx >= 0 && idx < selectedClips.length && t.translated_audio_direction) {
              // Réattacher les parties non-speech (music/sfx) qui n'ont pas été envoyées à Gemini
              const nonSpeech = clipNonSpeech.get(idx) || []
              const full = nonSpeech.length > 0
                ? t.translated_audio_direction + '. ' + nonSpeech.join('. ')
                : t.translated_audio_direction
              console.log(`[Recreate] 4B — Clip ${idx + 1} traduit: ${full.slice(0, 80)}...`)
              selectedClips[idx]._translated_audio = full
            }
          }
          if (parsed.translated_voice_over) {
            audioDesign._translated_voice_over = parsed.translated_voice_over
            console.log(`[Recreate] 4B — Voice-over traduit: ${parsed.translated_voice_over.slice(0, 50)}...`)
          }
        }
        await updateJob('generating', 4.5, `Paroles traduites en ${targetLang.langName}`, 'done')
      } catch (err) {
        console.error('[Recreate] 4B — Traduction batch échouée:', err.message, '— on garde l\'anglais')
        await updateJob('generating', 4.5, 'Traduction échouée — paroles en anglais', 'error', { error: err.message })
      }
    } else if (!keep_audio && targetLang?.label === 'English') {
      console.log('[Recreate] 4B — Pas de traduction (cible=anglais)')
    }

    // ─── Étape 4.7 : Asset Zéro — Character Bible via Nano Banana 2 (tous modes) ───
    let assetZeroUrl = null
    try {
      await updateJob('generating', 4.7, 'Création du personnage de référence...', 'running')

      // 1. Extraire la description du personnage via Gemini Flash
      const firstClipVisual = selectedClips[0]?.i2v_prompt_canonical_en || ''
      let charDesc = null

      if (geminiApiKey && firstClipVisual.length > 30) {
        try {
          const charRaw = await callGemini(geminiApiKey, {
            contents: [{ parts: [{ text: `Extract the main character from this video scene description. Respond with ONLY valid JSON, no markdown, no backticks, no explanation.\n\n{ "character_description": "physical appearance, body type, clothing, accessories, colors with hex codes, distinctive features, textures", "style": "animation/rendering style", "shot_type": "type of shot" }\n\nScene:\n${firstClipVisual}` }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 2048, responseMimeType: 'application/json' },
          }, { maxRetries: 1, label: 'CharExtract' })
          try {
            const charJson = parseGeminiJson(charRaw)
            charDesc = charJson.character_description || charRaw.trim()
          } catch {
            // Fallback : utiliser les 200 premiers chars de la réponse brute
            charDesc = charRaw.replace(/```[\s\S]*?```/g, '').trim().slice(0, 200)
            console.warn('[Recreate] 4.7 — JSON parse échoué, utilisation réponse brute')
          }
          console.log(`[Recreate] 4.7 — Personnage extrait par Gemini: ${charDesc?.slice(0, 150)}`)
        } catch (err) {
          console.warn(`[Recreate] 4.7 — Extraction Gemini échouée: ${err.message}`)
        }
      }

      // Fallback : extraction regex si Gemini indisponible
      if (!charDesc) {
        charDesc = firstClipVisual.split(/\.?\s*(?:The background|Against|Background:|In the background|behind|Action:|Camera:|Lighting:)/i)[0]?.trim()
      }

      if (charDesc && charDesc.length > 20) {
        // 2. Construire le prompt structuré Nano Banana 2
        const assetPrompt = `CHARACTER IDENTITY:\n${charDesc}\n\nIDENTITY LOCK (keep these features identical in all outputs):\nSame face, same eyes, same body proportions, same clothing, same accessories, same color palette.\n\nSTYLE:\n3D CGI photorealistic animation style. Pixar-quality rendering, detailed fur/skin textures, soft studio lighting, cinematic quality. Match the CGI rendering quality and lighting style of the reference image, but create the character described above.\n\nSHOT:\nCharacter reference sheet. Single character centered, facing camera, neutral standing pose. Clean simple background. Full body visible. Vertical portrait 9:16 format. High detail. Production-ready.\n\nOUTPUT: Single clean frame, no text, no watermark.`

        console.log(`[Recreate] 4.7 — Prompt Asset Zéro: ${assetPrompt.slice(0, 200)}...`)

        // 3. Préparer les images de référence
        let imageInput = []
        if (isBrandMode) {
          // Mode Marque : photos utilisateur
          const brandPhotos = (brand_brief?.photo_urls || []).map(p => typeof p === 'string' ? p : p?.url).filter(Boolean)
          imageInput = brandPhotos.slice(0, 3)
        } else {
          // Mode Fidèle/Intelligent : frame 1 de la vidéo source
          if (framesUrls[0]) imageInput = [framesUrls[0]]
        }

        // 4. Appel Nano Banana 2
        const nanoBananaPayload = {
          model: 'nano-banana-2',
          input: {
            prompt: assetPrompt,
            aspect_ratio: '9:16',
            resolution: '1K',
            output_format: 'jpg',
            ...(imageInput.length > 0 ? { image_input: imageInput } : {}),
          },
        }

        const submitRes = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${api_keys.kie}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(nanoBananaPayload),
        })
        const submitData = await submitRes.json()

        if (submitData.code === 200 && submitData.data?.taskId) {
          const taskId = submitData.data.taskId
          console.log(`[Recreate] 4.7 — Nano Banana 2 taskId: ${taskId}`)

          // 5. Polling (max 5 min)
          for (let poll = 0; poll < 60; poll++) {
            await new Promise(r => setTimeout(r, 5000))
            try {
              const statusRes = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`, {
                headers: { 'Authorization': `Bearer ${api_keys.kie}` },
              })
              const statusData = await statusRes.json()
              const state = statusData.data?.state

              if (state === 'success') {
                const resultObj = JSON.parse(statusData.data.resultJson || '{}')
                const tempUrl = resultObj.resultUrls?.[0]
                if (tempUrl) {
                  let imgUrl = tempUrl
                  try {
                    const dlRes = await fetch('https://api.kie.ai/api/v1/common/download-url', {
                      method: 'POST',
                      headers: { 'Authorization': `Bearer ${api_keys.kie}`, 'Content-Type': 'application/json' },
                      body: JSON.stringify({ url: tempUrl }),
                    })
                    const dlData = await dlRes.json()
                    if (dlData.data) imgUrl = dlData.data
                  } catch { /* fallback tempUrl */ }

                  // 6. Upload sur Cloudinary
                  const refUpload = await cloudinary.uploader.upload(imgUrl, {
                    resource_type: 'image', folder: 'idb-asset-zero',
                  })
                  assetZeroUrl = refUpload.secure_url
                  console.log(`[Recreate] 4.7 — Asset Zéro généré: ${assetZeroUrl}`)
                }
                break
              }
              if (state === 'fail') {
                console.warn(`[Recreate] 4.7 — Nano Banana 2 échoué: ${statusData.data?.failMsg}`)
                break
              }
              if (poll % 3 === 0) {
                await updateStepLabel(4.7, `Création du personnage... (${(poll + 1) * 5}s) [${state || 'pending'}]`)
              }
            } catch { continue }
          }
        } else {
          console.warn(`[Recreate] 4.7 — Nano Banana 2 createTask échoué: ${submitData.msg || JSON.stringify(submitData).slice(0, 200)}`)
        }
      } else {
        console.log('[Recreate] 4.7 — Pas de personnage distinct détecté, skip Asset Zéro')
      }

      // 7. Appliquer l'Asset Zéro à tous les clips
      if (assetZeroUrl) {
        await updateJob('generating', 4.7, 'Personnage de référence créé', 'done')
        for (let j = 0; j < framesUrls.length; j++) framesUrls[j] = assetZeroUrl
        console.log(`[Recreate] 4.7 — Asset Zéro appliqué à ${framesUrls.length} clips`)
        // Sauvegarder dans le job
        await supabase.from('recreation_jobs').update({ asset_zero_url: assetZeroUrl }).eq('id', jobId)
      } else {
        await updateJob('generating', 4.7, 'Personnage non généré — text-to-video', 'done')
        console.warn('[Recreate] ⚠️ Asset Zéro échoué, fallback text-to-video')
      }
    } catch (err) {
      console.error(`[Recreate] 4.7 — Erreur Asset Zéro: ${err.message}`)
      await updateJob('generating', 4.7, 'Erreur Asset Zéro — text-to-video', 'error', { error: err.message })
    }

    // ─── Étape 4.8 : Substitution directe du personnage (mode brand, fidélité haute) ───
    const isHighFidelity = isBrandMode && brand_proposal?.fidelity_to_source === 'haute'
    if (isHighFidelity && geminiApiKey) {
      try {
        await updateJob('generating', 4.8, 'Adaptation du personnage...', 'running')

        // Charger les prompts I2V originaux depuis l'analyse
        const originalCloning = analysisData.cloning || {}
        const originalClips = originalCloning.clips || originalCloning.cloning_prompts || []

        if (originalClips.length > 0) {
          // Extraire la description du personnage ORIGINAL (premier clip source)
          const origFirstVisual = originalClips[0]?.i2v_prompt_canonical_en || originalClips[0]?.main_prompt || ''
          let originalCharDesc = null
          try {
            const origRaw = await callGemini(geminiApiKey, {
              contents: [{ parts: [{ text: `Extract the main character from this video scene description. Respond with ONLY valid JSON, no markdown, no backticks, no explanation.\n\n{ "character_description": "physical appearance, body type, clothing, accessories, colors, distinctive features" }\n\nScene:\n${origFirstVisual}` }] }],
              generationConfig: { temperature: 0.2, maxOutputTokens: 2048, responseMimeType: 'application/json' },
            }, { maxRetries: 1, label: 'OrigCharExtract' })
            try {
              const origJson = parseGeminiJson(origRaw)
              originalCharDesc = origJson.character_description || origRaw.trim()
            } catch {
              originalCharDesc = origRaw.replace(/```[\s\S]*?```/g, '').trim().slice(0, 200)
            }
          } catch { /* fallback regex */ }
          if (!originalCharDesc) {
            originalCharDesc = origFirstVisual.split(/\.?\s*(?:The background|Against|Background:|Action:|Camera:)/i)[0]?.trim()
          }

          // Construire la description du personnage MARQUE
          const bp = brand_brief || {}
          const brandCharDesc = [
            bp.mascot || bp.brand_name || 'brand character',
            bp.colors ? `with ${bp.colors} color palette` : '',
            bp.values ? `${bp.values} style` : '',
          ].filter(Boolean).join(', ')

          console.log(`[Recreate] 4.8 — Personnage original: ${originalCharDesc?.slice(0, 100)}`)
          console.log(`[Recreate] 4.8 — Personnage marque: ${brandCharDesc.slice(0, 100)}`)

          // Préparer les prompts originaux numérotés
          const promptsText = originalClips.map((c, idx) => {
            const p = c.i2v_prompt_canonical_en || c.main_prompt || ''
            console.log(`[Recreate] 4.8 — Prompt original clip ${idx + 1}: ${p.slice(0, 200)}`)
            return `CLIP ${idx + 1}:\n${p}`
          }).join('\n\n')

          // Appel Gemini pour la substitution
          const subResult = await callGemini(geminiApiKey, {
            contents: [{ parts: [{ text: `Tu es un assistant technique de post-production.\n\nTÂCHE : Remplacer le personnage dans les prompts vidéo ci-dessous par le nouveau personnage, SANS RIEN CHANGER D'AUTRE.\n\nPERSONNAGE ORIGINAL (à remplacer) :\n${originalCharDesc}\n\nNOUVEAU PERSONNAGE (à insérer) :\n${brandCharDesc}\n\nRÈGLES STRICTES :\n- Remplace UNIQUEMENT les descriptions du personnage original par le nouveau personnage\n- NE TOUCHE PAS aux instructions de mouvement, caméra, éclairage, arrière-plan, durée\n- NE TOUCHE PAS au style d'animation (garde le même CGI/réalisme)\n- Conserve la structure exacte du prompt\n- Les accessoires du personnage original sont remplacés par ceux du nouveau personnage\n- Le fond, le décor, l'ambiance restent IDENTIQUES\n- Retourne le résultat en JSON uniquement : { "clips": [{ "clip": 1, "prompt": "..." }, ...] }\n\nPROMPTS ORIGINAUX :\n${promptsText}` }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 8192, responseMimeType: 'application/json' },
          }, { maxRetries: 1, label: 'CharSubstitute' })

          const parsed = parseGeminiJson(subResult)
          if (parsed?.clips && Array.isArray(parsed.clips)) {
            // Remplacer les prompts des selectedClips par les prompts substitués
            const subCount = Math.min(parsed.clips.length, selectedClips.length)
            for (let k = 0; k < subCount; k++) {
              const newPrompt = parsed.clips[k]?.prompt
              if (newPrompt && newPrompt.length > 20) {
                selectedClips[k].i2v_prompt_canonical_en = newPrompt
                console.log(`[Recreate] 4.8 — Prompt substitué clip ${k + 1}: ${newPrompt.slice(0, 200)}`)
              }
            }
            console.log(`[Recreate] 4.8 — Substitution directe: ${subCount} prompts, personnage original → personnage marque`)
            await updateJob('generating', 4.8, `Personnage adapté — ${subCount} clips`, 'done')
          } else {
            console.warn('[Recreate] 4.8 — JSON substitution invalide, on garde les prompts de la piste')
            await updateJob('generating', 4.8, 'Substitution échouée — prompts de la piste conservés', 'error')
          }
        } else {
          console.log('[Recreate] 4.8 — Pas de prompts originaux disponibles, skip substitution')
          await updateJob('generating', 4.8, 'Pas de prompts originaux', 'done')
        }
      } catch (err) {
        console.error(`[Recreate] 4.8 — Erreur substitution: ${err.message}`)
        await updateJob('generating', 4.8, 'Erreur substitution — prompts de la piste conservés', 'error', { error: err.message })
      }
    }

    // ─── Étape 5 : Génération clips via KIE.ai ───
    // buildAudioSuffix utilise les traductions pré-calculées en 4B
    function buildAudioSuffix(clip) {
      if (keep_audio) return ''

      const accent = targetLang?.accent || 'clear pronunciation'
      const langLabel = targetLang?.label || 'French'
      const parts = []

      // 1. Direction audio du clip — utiliser la traduction 4B si disponible
      const clipAudio = clip._translated_audio || clip.audio_direction_en
      if (clipAudio) {
        // Directive stricte de langue pour le modèle IA
        parts.push(`Character speaks EXCLUSIVELY in ${langLabel}, NO English words. ${clipAudio}. Clear ${langLabel} lip-sync articulation`)
      }

      // 2. Voix off / dialogue global
      if (audioDesign.voice_over_present && audioDesign.voice_over_text && !clipAudio?.toLowerCase().includes('voice')) {
        const voText = audioDesign._translated_voice_over || audioDesign.voice_over_text
        parts.push(`A ${accent} voice says exactly: "${voText}"`)
      }

      // 3. Musique de fond
      if ((audioDesign.music_genre_fr || audioDesign.music_mood_fr) && !clipAudio?.toLowerCase().includes('music')) {
        const musicParts = []
        if (audioDesign.music_genre_fr) musicParts.push(audioDesign.music_genre_fr)
        if (audioDesign.music_mood_fr) musicParts.push(`${audioDesign.music_mood_fr} mood`)
        if (audioDesign.bpm_estimate) musicParts.push(`~${audioDesign.bpm_estimate} BPM`)
        parts.push(`Background music: ${musicParts.join(', ')}`)
      }

      // 4. Effets sonores
      if (audioDesign.sound_effects_present && !clipAudio?.toLowerCase().includes('sound')) {
        parts.push('Realistic ambient sound effects matching the scene')
      }

      // 5. Fallback
      if (parts.length === 0 && audioDesign.suno_prompt_en) {
        parts.push(`Audio atmosphere: ${audioDesign.suno_prompt_en}`)
      }

      if (parts.length === 0) return ''
      // Directive finale de langue
      return `. Audio: ${parts.join('. ')}. IMPORTANT: ALL spoken words must be in ${langLabel}, zero English`
    }

    const clipsUrls = []
    let lastClipFrameUrl = null // Dernière frame du clip précédent pour le chaînage

    for (let i = 0; i < selectedClips.length; i++) {
      const clip = selectedClips[i]
      // Chaînage : clip 2+ utilise la dernière frame du clip précédent
      const frameUrl = (i > 0 && lastClipFrameUrl) ? lastClipFrameUrl : (framesUrls[i] || null)
      if (i > 0 && lastClipFrameUrl) {
        console.log(`[Recreate] Clip ${i + 1} chaîné — frame précédente: ${lastClipFrameUrl}`)
      }
      if (assetZeroUrl && frameUrl === assetZeroUrl) {
        console.log(`[Recreate] Clip ${i + 1} — image-to-video avec Asset Zéro: ${assetZeroUrl}`)
      }
      console.log(`[Recreate] Clip ${i + 1} frameUrl envoyé à buildKiePayload: ${frameUrl || 'null'}`)
      await updateJob('generating', 5, `Génération clip ${i + 1}/${selectedClips.length}...`, 'running', { clip_index: i })

      try {
        let basePrompt = clip.i2v_prompt_canonical_en || clip.main_prompt || ''
        // Si chaîné avec Asset Zéro, rappeler l'identité du personnage dans le prompt
        if (assetZeroUrl && i > 0 && lastClipFrameUrl) {
          basePrompt += '. The character must match exactly the reference character identity from the first frame.'
        }
        const audioSuffix = buildAudioSuffix(clip)
        // Seedance 1.5/2.0 : audio en PREMIER pour maximiser le poids des instructions de langue
        const isSeedance = model.startsWith('seedance')
        let prompt
        if (isSeedance && audioSuffix) {
          // Format : "AUDIO: [instructions audio]. VISUAL: [description visuelle]"
          prompt = `AUDIO: ${audioSuffix.replace(/^\.\s*Audio:\s*/i, '')}. VISUAL: ${basePrompt}`
        } else {
          prompt = basePrompt + audioSuffix
        }
        console.log(`[Recreate] Clip ${i + 1} prompt COMPLET${audioSuffix ? ` (${isSeedance ? 'audio-first' : 'with audio'})` : ''}:`)
        console.log(prompt)
        const durationSec = clip.duration_sec || (clip.end_time_sec || clip.end_sec || 5) - (clip.start_time_sec || clip.start_sec || 0)
        const generateAudio = !keep_audio
        if (i === 0) console.log(`[Recreate] generate_audio = ${generateAudio} (keep_audio=${keep_audio})`)
        const kiePayload = buildKiePayload(model, prompt, frameUrl, durationSec, generateAudio)
        if (i === 0) console.log('[Recreate] KIE.ai payload clip 1:', JSON.stringify(kiePayload, null, 2))

        // Soumission + polling avec 1 retry sur "Server exception"
        let clipUrl = null
        for (let attempt = 0; attempt < 2; attempt++) {
          if (attempt > 0) {
            console.log(`[Recreate] Clip ${i + 1} retry (attempt ${attempt + 1}) après 10s...`)
            await updateStepLabel(5, `Clip ${i + 1}/${selectedClips.length}... retry après erreur serveur`)
            await new Promise(r => setTimeout(r, 10000))
          }

          const submitRes = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${api_keys.kie}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(kiePayload),
          })
          const submitData = await submitRes.json()
          if (submitData.code !== 200) throw new Error(`KIE.ai createTask: ${submitData.msg || 'erreur'}`)
          const taskId = submitData.data.taskId
          console.log(`[Recreate] Clip ${i + 1} taskId: ${taskId} (attempt ${attempt + 1})`)

          // Polling recordInfo — max 10 min par clip
          let failed = false
          for (let poll = 0; poll < 120; poll++) {
            await new Promise(r => setTimeout(r, 5000))

            let statusData
            try {
              const statusRes = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`, { headers: { 'Authorization': `Bearer ${api_keys.kie}` } })
              statusData = await statusRes.json()
            } catch {
              await updateStepLabel(5, `Clip ${i + 1}/${selectedClips.length}... (${(poll + 1) * 5}s) [erreur réseau, retry]`)
              continue
            }

            const state = statusData.data?.state

            if (state === 'success') {
              const resultObj = JSON.parse(statusData.data.resultJson || '{}')
              const tempUrl = resultObj.resultUrls?.[0]
              if (tempUrl) {
                try {
                  const dlRes = await fetch('https://api.kie.ai/api/v1/common/download-url', {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${api_keys.kie}`, 'Content-Type': 'application/json' },
                    body: JSON.stringify({ url: tempUrl }),
                  })
                  const dlData = await dlRes.json()
                  clipUrl = dlData.data || tempUrl
                } catch { clipUrl = tempUrl }
              }
              break
            }
            if (state === 'fail') {
              const failMsg = statusData.data?.failMsg || 'erreur inconnue'
              // Server exception → retry si c'est la première tentative
              if (attempt === 0 && failMsg.toLowerCase().includes('server exception')) {
                console.warn(`[Recreate] Clip ${i + 1} Server exception — retry`)
                failed = true
                break
              }
              throw new Error(`KIE.ai clip ${i + 1} : ${failMsg}`)
            }

            if (poll % 3 === 0) {
              await updateStepLabel(5, `Clip ${i + 1}/${selectedClips.length}... (${(poll + 1) * 5}s) [${state || 'pending'}]`)
            }
          }

          if (clipUrl) break // succès → sortir de la boucle retry
          if (!failed) break // timeout sans server exception → pas de retry
        }

        // ─── Quality Gate : vérifier la cohérence personnage via Gemini Vision ───
        if (clipUrl && assetZeroUrl && geminiApiKey) {
          try {
            await updateStepLabel(5, `Vérification qualité clip ${i + 1}/${selectedClips.length}...`)

            // Extraire la première frame du clip généré
            const qgUpload = await cloudinary.uploader.upload(clipUrl, { resource_type: 'video', folder: 'idb-qg' })
            const qgCldBase = `https://res.cloudinary.com/${api_keys.cloudinary.cloud_name}`
            const qgFrameUrl = `${qgCldBase}/video/upload/so_0.1,w_720,ar_9:16,c_fill,g_center/${qgUpload.public_id}.jpg`

            // Re-upload comme image pour Gemini
            const qgFrameUpload = await cloudinary.uploader.upload(qgFrameUrl, { resource_type: 'image', folder: 'idb-qg-frames' })
            const clipFrameImg = qgFrameUpload.secure_url

            // Appel Gemini Vision avec les 2 images
            const qgResult = await callGemini(geminiApiKey, {
              contents: [{ parts: [
                { text: 'Compare these two images. Image 1 is a frame from a generated video clip. Image 2 is the reference character (Asset Zero). Rate the character consistency from 0 to 100. Respond with ONLY valid JSON: { "score": number, "reason": "brief explanation" }. Score 80+ means acceptable.' },
                { inline_data: { mime_type: 'image/jpeg', data: '' } },
                { file_data: { mime_type: 'image/jpeg', file_uri: clipFrameImg } },
                { file_data: { mime_type: 'image/jpeg', file_uri: assetZeroUrl } },
              ] }],
              generationConfig: { temperature: 0.2, maxOutputTokens: 1024, responseMimeType: 'application/json' },
            }, { maxRetries: 0, label: 'QualityGate' })

            let qgScore = 100
            try {
              const qgParsed = parseGeminiJson(qgResult)
              qgScore = qgParsed.score ?? 100
              console.log(`[Quality Gate] Clip ${i + 1} — score: ${qgScore}/100 — reason: ${qgParsed.reason || 'n/a'}`)
            } catch {
              console.warn(`[Quality Gate] Clip ${i + 1} — JSON parse échoué, on accepte le clip`)
            }

            // Si score < 80 → regénérer UNE FOIS
            if (qgScore < 80) {
              console.log(`[Quality Gate] Clip ${i + 1} — RETRY (score ${qgScore} < 80)`)
              await updateStepLabel(5, `Regénération clip ${i + 1} (qualité insuffisante)...`)

              // Relancer createTask + polling
              const retrySubmitRes = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${api_keys.kie}`, 'Content-Type': 'application/json' },
                body: JSON.stringify(kiePayload),
              })
              const retrySubmitData = await retrySubmitRes.json()
              if (retrySubmitData.code === 200 && retrySubmitData.data?.taskId) {
                const retryTaskId = retrySubmitData.data.taskId
                for (let rp = 0; rp < 120; rp++) {
                  await new Promise(r => setTimeout(r, 5000))
                  try {
                    const rStatusRes = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${retryTaskId}`, { headers: { 'Authorization': `Bearer ${api_keys.kie}` } })
                    const rStatusData = await rStatusRes.json()
                    if (rStatusData.data?.state === 'success') {
                      const rResultObj = JSON.parse(rStatusData.data.resultJson || '{}')
                      const rTempUrl = rResultObj.resultUrls?.[0]
                      if (rTempUrl) {
                        try {
                          const rDlRes = await fetch('https://api.kie.ai/api/v1/common/download-url', {
                            method: 'POST',
                            headers: { 'Authorization': `Bearer ${api_keys.kie}`, 'Content-Type': 'application/json' },
                            body: JSON.stringify({ url: rTempUrl }),
                          })
                          const rDlData = await rDlRes.json()
                          clipUrl = rDlData.data || rTempUrl
                        } catch { clipUrl = rTempUrl }
                      }
                      console.log(`[Quality Gate] Clip ${i + 1} — retry terminé, nouveau clip: ${clipUrl?.slice(0, 80)}`)
                      break
                    }
                    if (rStatusData.data?.state === 'fail') break
                    if (rp % 3 === 0) await updateStepLabel(5, `Regénération clip ${i + 1}... (${(rp + 1) * 5}s)`)
                  } catch { continue }
                }
              }
            }
          } catch (qgErr) {
            console.warn(`[Quality Gate] Clip ${i + 1} — erreur: ${qgErr.message}, on accepte le clip`)
          }
        }

        if (clipUrl) {
          clipsUrls.push(clipUrl)
          await updateJob('generating', 5, `Clip ${i + 1}/${selectedClips.length} généré`, 'done', { clip_index: i })

          // Chaînage : extraire la dernière frame pour le clip suivant
          if (i < selectedClips.length - 1) {
            try {
              console.log(`[Recreate] Chaînage clip ${i + 1}: extraction dernière frame...`)

              // Approche 1 : Cloudinary upload + transformation avec offset numérique (pas so_end)
              const chainUpload = await cloudinary.uploader.upload(clipUrl, {
                resource_type: 'video', folder: 'idb-chain',
              })
              // Obtenir la durée de la vidéo uploadée
              const clipDuration = chainUpload.duration || 4
              // Extraire la frame à 95% de la durée (évite les erreurs so_end)
              const offsetSec = Math.max(0, clipDuration - 0.1).toFixed(1)
              const cldBase = `https://res.cloudinary.com/${api_keys.cloudinary.cloud_name}`
              const frameTransformUrl = `${cldBase}/video/upload/so_${offsetSec},w_1280,ar_9:16,c_fill,g_center/${chainUpload.public_id}.jpg`

              console.log(`[Recreate] Chaînage: durée=${clipDuration}s, offset=${offsetSec}s, URL: ${frameTransformUrl}`)

              // Vérifier que la frame est accessible
              const checkRes = await fetch(frameTransformUrl, { method: 'HEAD' })
              if (checkRes.ok) {
                // Re-uploader comme image permanente pour garantir l'accès par KIE.ai
                const frameUpload = await cloudinary.uploader.upload(frameTransformUrl, {
                  resource_type: 'image', folder: 'idb-chain-frames',
                })
                lastClipFrameUrl = frameUpload.secure_url
                console.log(`[Recreate] Frame chaînage OK — clip ${i + 1} → ${i + 2}: ${lastClipFrameUrl}`)
              } else {
                console.warn(`[Recreate] Frame Cloudinary inaccessible (HTTP ${checkRes.status}), fallback Asset Zéro`)
                lastClipFrameUrl = null
              }
            } catch (chainErr) {
              console.warn(`[Recreate] Chain fallback: using Asset Zero instead of last frame (${chainErr.message})`)
              lastClipFrameUrl = null
            }
          }
        } else {
          throw new Error(`Clip ${i + 1} : timeout (10 min)`)
        }
      } catch (err) {
        console.error(`[Recreate] Erreur clip ${i + 1}:`, err.message)
        clipsUrls.push(null)
        await updateJob('generating', 5, `Erreur clip ${i + 1} : ${err.message}`, 'error', { clip_index: i, error: err.message })
      }
    }

    // ─── Étape 6 : Assemblage fal.ai (queue async) ───
    console.log(`[Recreate] Tous les clips traités — ${clipsUrls.filter(Boolean).length}/${selectedClips.length} réussis`)
    let finalUrl = null
    const validClipUrls = clipsUrls.filter(Boolean)

    // Helper : poll un job fal.ai queue async jusqu'à COMPLETED
    // fal.ai queue retourne { status_url, response_url, request_id }
    // → poll GET status_url pour le status (IN_QUEUE, IN_PROGRESS, COMPLETED, FAILED)
    // → quand COMPLETED, GET response_url pour récupérer le résultat
    async function pollFalQueue(statusUrl, responseUrl, label) {
      for (let poll = 0; poll < 120; poll++) {
        await new Promise(r => setTimeout(r, 5000))
        try {
          const pollRes = await fetch(statusUrl, { headers: { 'Authorization': `Key ${api_keys.fal}` } })
          const pollData = await pollRes.json()
          if (poll === 0) console.log(`[Recreate] Poll ${label} raw response:`, JSON.stringify(pollData).substring(0, 500))
          const status = pollData.status
          console.log(`[Recreate] Poll ${label} #${poll}: status=${status}`)

          if (status === 'COMPLETED') {
            // Récupérer le résultat final via response_url
            const resultRes = await fetch(responseUrl, { headers: { 'Authorization': `Key ${api_keys.fal}` } })
            const resultData = await resultRes.json()
            console.log(`[Recreate] ${label} result:`, JSON.stringify(resultData).substring(0, 500))
            const output = resultData.output || resultData
            return output.video_url || output.video?.url || output.url || null
          }
          if (status === 'FAILED') {
            const errMsg = pollData.error || pollData.detail || 'fal.ai job failed'
            throw new Error(`${label}: ${errMsg}`)
          }
          // IN_QUEUE, IN_PROGRESS → continuer
          if (poll % 3 === 0) {
            await updateStepLabel(6, `${label}... (${(poll + 1) * 5}s) [${status}]`)
          }
        } catch (err) {
          if (err.message.includes('fal.ai job failed')) throw err
          console.warn(`[Recreate] Poll ${label} erreur réseau (poll ${poll}):`, err.message)
        }
      }
      throw new Error(`${label}: timeout (10 min)`)
    }

    // 6A — Concaténation clips
    if (validClipUrls.length > 1) {
      await updateJob('assembling', 6, 'Concaténation des clips...', 'running')
      try {
        console.log('[Recreate] 6A — merge-videos:', validClipUrls.length, 'clips')
        const mergeRes = await fetch('https://queue.fal.run/fal-ai/ffmpeg-api/merge-videos', {
          method: 'POST',
          headers: { 'Authorization': `Key ${api_keys.fal}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ video_urls: validClipUrls }),
        })
        const mergeData = await mergeRes.json()
        console.log('[Recreate] 6A — merge response:', JSON.stringify(mergeData).slice(0, 300))

        if (!mergeRes.ok) {
          throw new Error(`fal.ai merge-videos HTTP ${mergeRes.status}: ${mergeData.detail || mergeData.error || JSON.stringify(mergeData)}`)
        }

        const statusUrl = mergeData.status_url
        const responseUrl = mergeData.response_url
        if (!statusUrl || !responseUrl) {
          // Réponse synchrone — l'URL est déjà dans la réponse
          finalUrl = mergeData.video_url || mergeData.output?.video_url || mergeData.url
          if (!finalUrl) throw new Error('merge-videos: pas de status_url/response_url ni de video_url dans la réponse')
        } else {
          // Réponse async — poll status_url, puis GET response_url
          finalUrl = await pollFalQueue(statusUrl, responseUrl, 'Concaténation')
        }

        if (!finalUrl) throw new Error('merge-videos: URL vidéo introuvable dans le résultat')
        console.log('[Recreate] 6A — vidéo mergée:', finalUrl.slice(0, 80))
      } catch (err) {
        console.error('[Recreate] 6A — Erreur merge-videos:', err.message)
        await updateStepLabel(6, `Erreur concaténation : ${err.message} — fallback 1er clip`)
        finalUrl = validClipUrls[0]
      }
    } else if (validClipUrls.length === 1) {
      finalUrl = validClipUrls[0]
    }

    // 6B — Mix audio original (si demandé et vidéo source dispo)
    const sourceAudioUrl = analysisData.video_download_url || null
    if (keep_audio && finalUrl && sourceAudioUrl) {
      await updateStepLabel(6, 'Mixage audio original...')
      try {
        console.log('[Recreate] 6B — merge-audio-video | audio:', sourceAudioUrl.slice(0, 80))
        const mixRes = await fetch('https://queue.fal.run/fal-ai/ffmpeg-api/merge-audio-video', {
          method: 'POST',
          headers: { 'Authorization': `Key ${api_keys.fal}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ video_url: finalUrl, audio_url: sourceAudioUrl }),
        })
        const mixData = await mixRes.json()
        console.log('[Recreate] 6B — mix response:', JSON.stringify(mixData).slice(0, 300))

        if (!mixRes.ok) {
          throw new Error(`fal.ai merge-audio-video HTTP ${mixRes.status}: ${mixData.detail || mixData.error || JSON.stringify(mixData)}`)
        }

        const mixStatusUrl = mixData.status_url
        const mixResponseUrl = mixData.response_url
        let mixedUrl = null
        if (!mixStatusUrl || !mixResponseUrl) {
          mixedUrl = mixData.video_url || mixData.output?.video_url || mixData.url
        } else {
          mixedUrl = await pollFalQueue(mixStatusUrl, mixResponseUrl, 'Mixage audio')
        }

        if (mixedUrl) {
          finalUrl = mixedUrl
          console.log('[Recreate] 6B — vidéo avec audio:', finalUrl.slice(0, 80))
        } else {
          console.warn('[Recreate] 6B — pas d\'URL dans le résultat, on garde la vidéo sans audio')
        }
      } catch (err) {
        console.error('[Recreate] 6B — Erreur merge-audio-video:', err.message)
        // Fallback : garder la vidéo mergée sans audio
      }
    } else if (keep_audio && !sourceAudioUrl) {
      console.warn('[Recreate] 6B — Audio demandé mais video_download_url absent, skip mix audio')
    }

    // Upload vidéo finale sur Cloudinary pour stockage permanent
    if (finalUrl) {
      try {
        console.log('[Recreate] Upload vidéo finale sur Cloudinary...')
        const uploadResult = await cloudinary.uploader.upload(finalUrl, {
          resource_type: 'video',
          folder: 'idb-recreations',
          public_id: `recreation-${jobId.slice(0, 8)}`,
        })
        const cloudinaryUrl = uploadResult.secure_url
        console.log('[Recreate] Cloudinary URL finale:', cloudinaryUrl)
        finalUrl = cloudinaryUrl
      } catch (err) {
        console.error('[Recreate] Upload Cloudinary finale échoué:', err.message, '— on garde l\'URL fal.ai')
      }
    }

    await updateJob('assembling', 6, finalUrl ? 'Assemblage terminé' : 'Aucun clip valide', finalUrl ? 'done' : 'error')

    // ─── Final : marquer done ───
    // Extraire tag audio source si dispo dans l'analyse
    const audioInfo = analysisData.analysis?.audio_design || analysisData.analysis?.audio_analysis || {}
    const sourceAudioTag = audioInfo.music_title || audioInfo.song_name || audioInfo.track_name || null

    await supabase.from('recreation_jobs').update({
      status: finalUrl ? 'done' : 'error',
      clips_urls: clipsUrls,
      final_video_url: finalUrl,
      error_message: finalUrl ? null : 'Certains clips ont échoué',
      source_audio_tag: sourceAudioTag,
      progress_data: { steps: stepsLog },
    }).eq('id', jobId)

    console.log(`[Recreate ${jobId.slice(0, 8)}] Pipeline terminé — ${validClipUrls.length} clips, audio=${keep_audio && !!sourceAudioUrl}`)
  } catch (err) {
    console.error(`[Recreate ${jobId.slice(0, 8)}] Erreur pipeline:`, err.message)
    stepsLog.push({ step: 0, label: `Erreur : ${err.message}`, status: 'error' })
    await supabase.from('recreation_jobs').update({
      status: 'error', error_message: err.message,
      progress_data: { steps: stepsLog },
    }).eq('id', jobId).catch(() => {})
  }
})

// ─── Route GET /api/recreate/status — Polling du statut d'un job ───
app.get('/api/recreate/status', async (req, res) => {
  const { job_id, supabase_url, supabase_key } = req.query
  if (!job_id || !supabase_url || !supabase_key) {
    return res.status(400).json({ error: 'job_id, supabase_url et supabase_key requis.' })
  }

  try {
    const { createClient } = await import('@supabase/supabase-js')
    const supabase = createClient(supabase_url, supabase_key)
    const { data, error } = await supabase.from('recreation_jobs').select('status, progress_data, clips_urls, final_video_url, error_message').eq('id', job_id).single()
    if (error || !data) return res.status(404).json({ error: 'Job introuvable.' })
    res.json(data)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ─── Route POST /api/brand-proposals — Génère 3 pistes créatives pour le mode Marque ───
app.post('/api/brand-proposals', async (req, res) => {
  const { video_analysis_id, tiktok_url, brand_profile, target_language, gemini_key, supabase_url, supabase_key } = req.body
  console.log('[Brand] POST reçu —', { brand: brand_profile?.brand_name, target_language })

  if (!brand_profile?.brand_name) {
    return res.status(400).json({ error: 'Nom de la marque requis.' })
  }
  if (!gemini_key) return res.status(400).json({ error: 'Clé Gemini requise.' })
  if (!supabase_url || !supabase_key) return res.status(400).json({ error: 'Supabase non configuré.' })

  try {
    // 1. Charger l'analyse depuis Supabase
    const { createClient } = await import('@supabase/supabase-js')
    const supabase = createClient(supabase_url, supabase_key)

    let analysisData = null
    if (video_analysis_id && video_analysis_id !== 'none') {
      const { data } = await supabase.from('video_analyses').select('*').eq('id', video_analysis_id).single()
      analysisData = data
    }
    if (!analysisData && tiktok_url) {
      const { data } = await supabase.from('video_analyses').select('*').eq('tiktok_url', tiktok_url).order('updated_at', { ascending: false }).limit(1).single()
      analysisData = data
    }
    if (!analysisData) return res.status(404).json({ error: 'Analyse introuvable. Lancez d\'abord une analyse Gemini.' })

    // 2. Extraire les données pour le prompt
    const analysis = analysisData.analysis || {}
    const cloning = analysisData.cloning || {}
    const summary = analysisData.summary || ''
    const clips = cloning.clips || cloning.cloning_prompts || []
    const meta = analysisData.video_metadata || {}
    const duration = meta.duration || meta.videoMeta?.duration || 0

    // Construire les blocs texte
    const auditBlock = summary || JSON.stringify(analysis, null, 2).slice(0, 3000)
    const technicalBlock = JSON.stringify({
      audio_design: analysis.audio_design,
      visual_composition: analysis.visual_composition,
      narrative_structure: analysis.narrative_structure,
      editing_rhythm: analysis.editing_rhythm,
      engagement_retention: analysis.engagement_retention,
      hook_analysis: analysis.hook_analysis,
    }, null, 2).slice(0, 4000)
    const promptsBlock = clips.map((c, i) => `Clip ${i + 1} (${c.start_time_sec ?? 0}s → ${c.end_time_sec ?? 0}s): ${c.i2v_prompt_canonical_en || c.main_prompt || ''}`).join('\n')

    // Log qualité des rapports injectés
    console.log(`[Brand] Audit du buzz (${auditBlock.length} chars): ${auditBlock.slice(0, 500)}`)
    console.log(`[Brand] Rapport technique (${technicalBlock.length} chars): ${technicalBlock.slice(0, 500)}`)
    console.log(`[Brand] Prompts originaux (${promptsBlock.length} chars): ${promptsBlock.slice(0, 500)}`)
    if (!auditBlock || auditBlock === '{}') console.warn('[Brand] ⚠️ RAPPORT MANQUANT: audit du buzz')
    if (!technicalBlock || technicalBlock === '{}') console.warn('[Brand] ⚠️ RAPPORT MANQUANT: rapport technique')
    if (!promptsBlock) console.warn('[Brand] ⚠️ RAPPORT MANQUANT: prompts originaux')

    const LANG_LABELS = { fr: 'français', en: 'English', es: 'español', de: 'Deutsch', pt: 'português', it: 'italiano' }
    const langLabel = LANG_LABELS[target_language] || target_language || 'français'

    // 3. Construire le mega-prompt
    const prompt = BRAND_PROMPT_TEMPLATE
      .replaceAll('{{AUDIT_DU_BUZZ}}', auditBlock)
      .replaceAll('{{RAPPORT_TECHNIQUE}}', technicalBlock)
      .replaceAll('{{PROMPTS_ORIGINAUX}}', promptsBlock)
      .replaceAll('{{NOM_MARQUE}}', brand_profile.brand_name)
      .replaceAll('{{SECTEUR}}', brand_profile.sector || 'Non précisé')
      .replaceAll('{{ADN_VALEURS}}', brand_profile.values || 'Non précisé')
      .replaceAll('{{TON_COMMUNICATION}}', brand_profile.tone || 'Non précisé')
      .replaceAll('{{COULEURS}}', brand_profile.colors || 'Non précisé')
      .replaceAll('{{MASCOTTE}}', brand_profile.mascot || 'Aucune')
      .replaceAll('{{CIBLE}}', brand_profile.target || 'Non précisé')
      .replaceAll('{{LISTE_PHOTOS}}', (brand_profile.photo_urls || []).map((p, i) => {
        const url = typeof p === 'string' ? p : p.url
        const instr = typeof p === 'object' ? p.instruction : ''
        return `Asset ${i + 1}: ${url}${instr ? ` — Instruction: "${instr}"` : ''}`
      }).join('\n') || 'Aucun')
      .replaceAll('{{CONTRAINTES}}', brand_profile.constraints || 'Aucune')
      .replaceAll('{{LANGUE_CIBLE}}', langLabel)
      .replaceAll('{{DUREE_SOURCE}}', String(duration || 'inconnue'))

    console.log(`[Brand] Prompt construit — ${prompt.length} chars`)

    // 4. Appeler Gemini
    const result = await callGemini(gemini_key, {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.7, maxOutputTokens: 16384, responseMimeType: 'application/json' },
    }, { maxRetries: 1, label: 'Brand-proposals' })

    console.log(`[Brand] Gemini response length: ${result.length} chars`)
    console.log(`[Brand] Réponse Gemini brute (500 chars): ${result.slice(0, 500)}`)

    // 5. Parser le JSON avec nettoyage robuste (même fonction que l'étape 4B)
    let parsed
    try {
      parsed = parseGeminiJson(result)
    } catch (e) {
      console.error('[Brand] JSON invalide:', e.message)
      return res.status(500).json({ error: 'Gemini a retourné un JSON invalide.', raw: result.slice(0, 200) })
    }

    if (!parsed.proposals || !Array.isArray(parsed.proposals)) {
      return res.status(500).json({ error: 'Réponse Gemini invalide : pas de proposals.', raw: result.slice(0, 500) })
    }

    console.log(`[Brand] ${parsed.proposals.length} pistes générées`)
    res.json(parsed)
  } catch (err) {
    console.error('[Brand] Erreur:', err.message)
    res.status(500).json({ error: err.message })
  }
})

// ─── Persistance .env (workaround Replit qui vide localStorage entre redémarrages) ───
const ENV_KEYS = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'APIFY_TOKEN', 'GEMINI_KEY', 'KIE_KEY', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET', 'FAL_KEY']
const envPath = join(__dirname, '.env')

app.post('/api/save-env', (req, res) => {
  const { key, value } = req.body || {}
  if (!ENV_KEYS.includes(key)) return res.status(400).json({ error: 'Invalid key' })
  let lines = []
  try { lines = readFileSync(envPath, 'utf8').split('\n').filter(l => l.trim()) } catch { /* fichier inexistant */ }
  lines = lines.filter(l => !l.startsWith(key + '='))
  lines.push(key + '=' + value)
  writeFileSync(envPath, lines.join('\n') + '\n')
  res.json({ success: true })
})

app.get('/api/load-env', (_req, res) => {
  const result = {}
  try {
    const lines = readFileSync(envPath, 'utf8').split('\n')
    for (const line of lines) {
      const idx = line.indexOf('=')
      if (idx > 0) {
        const k = line.substring(0, idx).trim()
        const v = line.substring(idx + 1).trim()
        if (ENV_KEYS.includes(k)) result[k] = v
      }
    }
  } catch { /* fichier inexistant */ }
  res.json(result)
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
