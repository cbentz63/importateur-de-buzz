# Sprint 3 — Correction API KIE.ai (vrais endpoints)
# Spec pour implémentation Claude Code
# Date : 6 avril 2026
# Pré-requis : sprint3-recreate-pipeline.md déjà implémenté

---

## OBJECTIF

Corriger le code du pipeline `/api/recreate` dans server.js pour utiliser les vrais endpoints de l'API KIE.ai. Le code actuel utilise des endpoints supposés (`/v1/generate`, `/v1/tasks/{id}`) qui n'existent pas.

---

## 1. API KIE.ai — Résumé des endpoints

Base URL : `https://api.kie.ai`
Auth : `Authorization: Bearer {API_KEY}`

### 1.1 Créer une tâche (tous les modèles)

```
POST https://api.kie.ai/api/v1/jobs/createTask
```

Le body change selon le modèle, mais l'endpoint est toujours le même.

Réponse succès :
```json
{
  "code": 200,
  "msg": "success",
  "data": { "taskId": "task_xxxxx" }
}
```

### 1.2 Vérifier le statut d'une tâche (polling)

```
GET https://api.kie.ai/api/v1/jobs/recordInfo?taskId={taskId}
```

Réponse :
```json
{
  "code": 200,
  "msg": "success",
  "data": {
    "taskId": "task_xxxxx",
    "model": "bytedance/seedance-1.5-pro",
    "state": "success",
    "resultJson": "{\"resultUrls\":[\"https://tempfile.xxx/video.mp4\"]}",
    "failCode": "",
    "failMsg": "",
    "costTime": 15000
  }
}
```

**States possibles** : `waiting` → `queuing` → `generating` → `success` | `fail`

Le champ `resultJson` est un **string JSON** à parser. Il contient `{ resultUrls: ["url1", "url2"] }`.

### 1.3 Obtenir un lien de téléchargement

```
POST https://api.kie.ai/api/v1/common/download-url
Body : { "url": "https://tempfile.xxx/video.mp4" }
```

Les URLs dans `resultUrls` sont temporaires. Il faut appeler cet endpoint pour obtenir un lien de download valide 20 minutes.

### 1.4 Vérifier les crédits

```
GET https://api.kie.ai/api/v1/chat/credit
```

Réponse : `{ "code": 200, "data": 100 }` (nombre de crédits restants)

---

## 2. Payloads par modèle (I2V = Image to Video)

### 2.1 Seedance 1.5 Pro

```json
{
  "model": "bytedance/seedance-1.5-pro",
  "input": {
    "prompt": "...",
    "input_urls": ["https://frame-url.jpg"],
    "aspect_ratio": "9:16",
    "resolution": "720p",
    "duration": 8,
    "fixed_lens": false,
    "generate_audio": false
  }
}
```

- `input_urls` : 0-2 images (first frame, optionnel last frame)
- `duration` : 4, 8, ou 12
- `aspect_ratio` : "1:1", "4:3", "3:4", "16:9", "9:16", "21:9"
- `resolution` : "480p", "720p", "1080p"

### 2.2 Seedance 2.0

```json
{
  "model": "bytedance/seedance-2",
  "input": {
    "prompt": "...",
    "first_frame_url": "https://frame-url.jpg",
    "aspect_ratio": "9:16",
    "resolution": "720p",
    "duration": 8,
    "generate_audio": false,
    "web_search": false
  }
}
```

- `first_frame_url` : URL de la première frame (pas un tableau)
- `last_frame_url` : optionnel
- `reference_image_urls` : optionnel, tableau d'URLs (max 9)
- `duration` : 4-15 secondes
- `aspect_ratio` : "1:1", "4:3", "3:4", "16:9", "9:16", "21:9", "adaptive"
- `web_search` : obligatoire (mettre false)

### 2.3 Kling 3.0

```json
{
  "model": "kling-3.0/video",
  "input": {
    "prompt": "...",
    "image_urls": ["https://frame-url.jpg"],
    "sound": false,
    "duration": "5",
    "aspect_ratio": "9:16",
    "mode": "pro",
    "multi_shots": false,
    "multi_prompt": []
  }
}
```

- `image_urls` : tableau, index 0 = first frame, index 1 = last frame (optionnel)
- `duration` : string "3" à "15"
- `mode` : "std" (720p) ou "pro" (1080p)
- `aspect_ratio` : "16:9", "9:16", "1:1"
- `multi_shots` / `multi_prompt` : pour multi-shot (mettre false/[] pour single shot)
- `kling_elements` : optionnel, pour références d'éléments

### 2.4 Grok Imagine (I2V)

```json
{
  "model": "grok-imagine/image-to-video",
  "input": {
    "image_urls": ["https://frame-url.jpg"],
    "prompt": "...",
    "mode": "normal",
    "duration": "6",
    "resolution": "480p",
    "aspect_ratio": "9:16"
  }
}
```

- `image_urls` : max 7 images
- `mode` : "fun", "normal", "spicy" (spicy pas dispo avec images externes)
- `duration` : string, 6-30 secondes
- `resolution` : "480p", "720p"

---

## 3. Corrections à appliquer dans server.js

### 3.1 Validation des clés — endpoint correct

Remplacer l'endpoint de validation KIE.ai :
```js
// ANCIEN (faux)
const r = await fetch('https://api.kie.ai/v1/user/info', ...);

// NOUVEAU (vrai)
const r = await fetch('https://api.kie.ai/api/v1/chat/credit', {
  headers: { 'Authorization': `Bearer ${api_keys.kie}` }
});
// Succès si r.ok ET data.code === 200
```

### 3.2 Soumission d'un job — endpoint correct

```js
// ANCIEN (faux)
const submitRes = await fetch('https://api.kie.ai/v1/generate', ...);

// NOUVEAU (vrai)
const submitRes = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${api_keys.kie}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(payload) // payload selon le modèle (voir section 2)
});

const submitData = await submitRes.json();
if (submitData.code !== 200) {
  throw new Error(`KIE.ai erreur: ${submitData.msg}`);
}
const taskId = submitData.data.taskId;
```

### 3.3 Polling du statut — endpoint correct

```js
// ANCIEN (faux)
const statusRes = await fetch(`https://api.kie.ai/v1/tasks/${task_id}`, ...);

// NOUVEAU (vrai)
const statusRes = await fetch(
  `https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${taskId}`,
  { headers: { 'Authorization': `Bearer ${api_keys.kie}` } }
);
const statusData = await statusRes.json();
const state = statusData.data.state;

// States : waiting, queuing, generating → continuer à poll
// success → récupérer resultUrls
// fail → throw error

if (state === 'success') {
  const result = JSON.parse(statusData.data.resultJson);
  const videoUrl = result.resultUrls[0]; // URL temporaire
  
  // Obtenir le lien de download permanent (20min)
  const dlRes = await fetch('https://api.kie.ai/api/v1/common/download-url', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${api_keys.kie}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ url: videoUrl })
  });
  const dlData = await dlRes.json();
  clipUrl = dlData.data; // URL downloadable
  
} else if (state === 'fail') {
  throw new Error(`KIE.ai échec: ${statusData.data.failMsg}`);
}

// Intervalle de polling : 5 secondes, exponential backoff recommandé
```

### 3.4 Construction du payload selon le modèle

Créer une fonction `buildKiePayload(model, prompt, frameUrl, durationSec)` qui retourne le bon body selon le modèle :

```js
function buildKiePayload(model, prompt, frameUrl, durationSec) {
  const aspectRatio = '9:16'; // TikTok = vertical
  
  switch (model) {
    case 'seedance_1.5':
      return {
        model: 'bytedance/seedance-1.5-pro',
        input: {
          prompt,
          input_urls: frameUrl ? [frameUrl] : [],
          aspect_ratio: aspectRatio,
          resolution: '720p',
          duration: Math.min(Math.max(Math.round(durationSec), 4), 12),
          fixed_lens: false,
          generate_audio: false,
        }
      };
      
    case 'seedance_2.0':
      return {
        model: 'bytedance/seedance-2',
        input: {
          prompt,
          first_frame_url: frameUrl || undefined,
          aspect_ratio: aspectRatio,
          resolution: '720p',
          duration: Math.min(Math.max(Math.round(durationSec), 4), 15),
          generate_audio: false,
          web_search: false,
        }
      };
      
    case 'kling_3.0':
      return {
        model: 'kling-3.0/video',
        input: {
          prompt,
          image_urls: frameUrl ? [frameUrl] : [],
          sound: false,
          duration: String(Math.min(Math.max(Math.round(durationSec), 3), 15)),
          aspect_ratio: aspectRatio,
          mode: 'pro',
          multi_shots: false,
          multi_prompt: [],
        }
      };
      
    case 'grok_imagine':
      return {
        model: 'grok-imagine/image-to-video',
        input: {
          prompt,
          image_urls: frameUrl ? [frameUrl] : [],
          mode: 'normal',
          duration: String(Math.min(Math.max(Math.round(durationSec), 6), 30)),
          resolution: '720p',
          aspect_ratio: aspectRatio,
        }
      };
      
    default:
      throw new Error(`Modèle inconnu: ${model}`);
  }
}
```

### 3.5 Validation fal.ai — endpoint à vérifier

L'endpoint fal.ai dans validate-keys.js est aussi une supposition. Vérifier si `https://rest.fal.ai/tokens/current` existe. Si non, un simple appel à un endpoint quelconque de fal.ai avec le header auth suffit pour valider la clé.

---

## 4. Fichiers à modifier

- **server.js** : corriger les 3 endpoints KIE.ai (createTask, recordInfo, download-url), ajouter `buildKiePayload()`, corriger la logique de polling (parser `resultJson` comme string JSON)
- **routes/validate-keys.js** (ou dans server.js) : corriger l'endpoint de validation KIE.ai vers `/api/v1/chat/credit`

## Ne PAS modifier

- Le flux SSE (il est correct)
- Le RecreatePanel (il est correct)
- La page Settings (elle est correcte)
- Le pipeline V4

---

## 5. Test

Après correction :
1. Aller sur /settings → renseigner la clé KIE.ai → cliquer "Tester" → doit afficher ✓ (vérifie les crédits)
2. Lancer une recréation sur une analyse existante → le stepper SSE doit progresser :
   - Étape 1 : validation clés ✅
   - Étape 2 : chargement analyse ✅
   - Étape 3 : extraction frames (Cloudinary)
   - Étape 5 : génération clip → soumission à KIE.ai → polling → récupération URL → download
3. Vérifier que les URLs des clips générés sont bien des liens downloadables (pas des tempfile expirés)
