# Sprint 3 — Endpoint /api/recreate + Pipeline Recréation + SSE
# Spec pour implémentation Claude Code
# Date : 6 avril 2026
# Pré-requis : sprint3-settings-guard.md implémenté

---

## OBJECTIF

Créer le endpoint `POST /api/recreate` qui orchestre la recréation de vidéos TikTok à partir des prompts générés par le pipeline V4. Feedback temps réel via SSE (Server-Sent Events). 2 modes : fidèle et intelligente.

---

## 1. TABLE SUPABASE — recreation_jobs

### SQL de création (à ajouter dans docs/setup-database.sql aussi)

```sql
CREATE TABLE IF NOT EXISTS recreation_jobs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  video_analysis_id uuid REFERENCES video_analyses(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('faithful', 'smart')),
  model text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'validating', 'extracting', 'generating', 'assembling', 'done', 'error')),
  clips_requested jsonb NOT NULL DEFAULT '[]',
  frames_urls jsonb DEFAULT '[]',
  clips_urls jsonb DEFAULT '[]',
  final_video_url text,
  error_message text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Index pour retrouver les jobs d'une analyse
CREATE INDEX IF NOT EXISTS idx_recreation_jobs_analysis ON recreation_jobs(video_analysis_id);
```

---

## 2. ENDPOINT — POST /api/recreate

### Headers requis

```
Content-Type: application/json
Accept: text/event-stream
```

Le endpoint retourne un flux SSE (pas du JSON classique).

### Body

```json
{
  "video_analysis_id": "uuid",
  "mode": "faithful",
  "model": "seedance_1.5",
  "clips": [0, 1, 3],
  "api_keys": {
    "kie": "...",
    "cloudinary": {
      "cloud_name": "...",
      "api_key": "...",
      "api_secret": "..."
    },
    "fal": "..."
  }
}
```

- `model` : valeurs possibles → `seedance_1.5`, `seedance_2.0`, `kling_3.0`, `grok_imagine`
- `clips` : tableau d'indices des clips à recréer, ou `"all"` pour tous
- `api_keys` : fourni par `buildApiKeysPayload()` du guard (voir sprint3-settings-guard.md)

### Validation backend (defense in depth)

Avant tout traitement, vérifier :
1. `video_analysis_id` présent et valide
2. `mode` est "faithful" ou "smart"
3. `model` est une des 4 valeurs autorisées
4. `api_keys` : les 5 clés sont présentes et non-vides
5. L'analyse existe dans Supabase (fetch video_analyses par id)

Si validation échoue → répondre en JSON classique (pas SSE) :
```json
{ "error": "message explicite" }
```

---

## 3. FLUX SSE — Format des événements

### Setup réponse

```js
res.writeHead(200, {
  'Content-Type': 'text/event-stream',
  'Cache-Control': 'no-cache',
  'Connection': 'keep-alive',
});
```

### Fonction helper sendStep

```js
function sendStep(res, step, total, label, status, data = {}) {
  res.write(`data: ${JSON.stringify({
    step,
    total,
    label,
    status, // 'running' | 'done' | 'error'
    ...data
  })}\n\n`);
}
```

### Séquence des étapes

| Step | Label | Description |
|------|-------|-------------|
| 1 | Validation des clés API | Test ping KIE + Cloudinary + fal.ai |
| 2 | Chargement de l'analyse | Fetch video_analyses depuis Supabase |
| 3 | Extraction des frames | Cloudinary : extraction frames aux timecodes des clips |
| 4 | Adaptation des prompts | (mode smart uniquement) Reformulation via Gemini |
| 5 | Génération clip 1/N | Appel KIE.ai pour chaque clip |
| 6 | Génération clip 2/N | (dynamique, autant d'étapes que de clips) |
| ... | ... | ... |
| N-1 | Assemblage final | fal.ai concat si multi-clips |
| N | Sauvegarde | UPSERT recreation_jobs dans Supabase |

À la fin :
```js
sendStep(res, total, total, 'Recréation terminée', 'done', {
  job_id: job.id,
  final_video_url: '...',
  clips_urls: [...]
});
res.end();
```

En cas d'erreur à n'importe quelle étape :
```js
sendStep(res, currentStep, total, `Erreur : ${message}`, 'error', {
  error: message,
  failed_step: currentStep
});
res.end();
```

---

## 4. PIPELINE — Détail de chaque étape

### Étape 1 : Validation clés API

Réutiliser la même logique que POST /api/validate-keys (le code de validation KIE/Cloudinary/fal déjà implémenté). Si une clé échoue → erreur SSE immédiate avec indication de quelle clé pose problème + conseil d'aller sur /settings.

### Étape 2 : Chargement analyse

```js
const { data: analysis } = await supabase
  .from('video_analyses')
  .select('*')
  .eq('id', video_analysis_id)
  .single();
```

Extraire de `analysis.analysis_data` :
- `cloning.clips` (ou `cloning_prompts.clips` selon le format normalisé)
- `character_analysis` (pour character DNA)
- `audio_design` (pour prompts audio)

Si `clips` dans le body = `"all"` → prendre tous les clips. Sinon filtrer par indices.

### Étape 3 : Extraction frames Cloudinary

Pour chaque clip sélectionné :
1. Récupérer `start_time_sec` du clip
2. Utiliser l'URL vidéo source (stockée dans video_analyses ou re-télécharger)
3. Appel Cloudinary pour extraire une frame :

```js
// Upload vidéo sur Cloudinary (si pas déjà fait)
const uploadResult = await cloudinary.uploader.upload(videoUrl, {
  resource_type: 'video',
  folder: 'idb-frames',
  api_key: api_keys.cloudinary.api_key,
  api_secret: api_keys.cloudinary.api_secret,
  cloud_name: api_keys.cloudinary.cloud_name,
});

// Extraire frame au timecode
const frameUrl = cloudinary.url(uploadResult.public_id, {
  resource_type: 'video',
  format: 'jpg',
  transformation: [
    { start_offset: `${start_time_sec}` },
    { width: 1280, crop: 'limit' }
  ]
});
```

Stocker les URLs des frames extraites.

### Étape 4 : Adaptation prompts (mode smart uniquement)

Si `mode === 'smart'` :
- Faire un appel Gemini (même setup que le pipeline V4) avec le prompt du clip + instruction de reformulation :
  - Varier les angles caméra
  - Proposer des transitions alternatives
  - Garder la structure narrative intacte
  - Conserver la durée cible

Si `mode === 'faithful'` : skip cette étape, utiliser les prompts tels quels.

### Étape 5+ : Génération clips I2V via KIE.ai

Pour chaque clip sélectionné (séquentiel pour éviter le rate limit) :

```js
// Construire le payload selon le modèle choisi
// Utiliser model-templates.js existant pour les params spécifiques

const kiePayload = {
  model: model, // seedance_1.5, seedance_2.0, kling_3.0, grok_imagine
  prompt: clip.main_prompt,
  negative_prompt: clip.negative_prompt || '',
  reference_image: frameUrl, // frame extraite à l'étape 3
  duration: clip.duration_sec || 5,
  // ... autres params selon model-templates.js
};

// Soumettre le job
const submitRes = await fetch('https://api.kie.ai/v1/generate', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${api_keys.kie}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify(kiePayload)
});

const { task_id } = await submitRes.json();

// Polling jusqu'à completion
let taskStatus = 'processing';
while (taskStatus === 'processing') {
  await sleep(5000); // 5s entre chaque poll
  const statusRes = await fetch(`https://api.kie.ai/v1/tasks/${task_id}`, {
    headers: { 'Authorization': `Bearer ${api_keys.kie}` }
  });
  const statusData = await statusRes.json();
  taskStatus = statusData.status;
  
  if (taskStatus === 'completed') {
    clipUrl = statusData.output_url;
  } else if (taskStatus === 'failed') {
    throw new Error(`KIE.ai erreur clip ${clipIndex}: ${statusData.error}`);
  }
  // Envoyer un heartbeat SSE pour que le frontend sache qu'on poll
}
```

⚠️ Les endpoints KIE.ai ci-dessus sont des suppositions. Vérifier la doc KIE.ai pour les vrais endpoints et le format exact. L'important c'est la structure : submit → poll → get result.

### Étape assemblage : fal.ai

Si plusieurs clips générés :

```js
const assembleRes = await fetch('https://rest.fal.ai/fal-ai/video-merge', {
  method: 'POST',
  headers: {
    'Authorization': `Key ${api_keys.fal}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    video_urls: clipsUrls, // URLs des clips générés dans l'ordre
    // audio_url: audioUrl // si un audio a été généré via Suno/Udio
  })
});
```

⚠️ Endpoint fal.ai à vérifier dans leur doc. Adapter le nom du modèle/endpoint.

Si un seul clip → pas d'assemblage, le clip EST la vidéo finale.

### Étape finale : Sauvegarde Supabase

```js
const { data: job } = await supabase
  .from('recreation_jobs')
  .insert({
    video_analysis_id,
    mode,
    model,
    status: 'done',
    clips_requested: selectedClips,
    frames_urls: framesUrls,
    clips_urls: clipsUrls,
    final_video_url: finalUrl,
  })
  .select()
  .single();
```

---

## 5. GESTION D'ERREURS

### Principes

- Chaque étape est wrappée dans try/catch
- En cas d'erreur : envoyer un événement SSE avec status 'error', sauvegarder le job avec status 'error' et error_message, puis `res.end()`
- Les clips déjà générés avant l'erreur sont conservés (sauvegardés dans clips_urls)
- Le frontend peut afficher "3/5 clips générés, erreur sur le clip 4"

### Timeout global

Ajouter un timeout de 10 minutes sur tout le pipeline. Si dépassé → erreur SSE + sauvegarde partielle.

### Déconnexion client

Écouter `req.on('close')` pour détecter si le client se déconnecte. Ne pas arrêter le pipeline (les appels KIE.ai sont déjà lancés), mais arrêter d'envoyer des SSE. Le job continue et se sauvegarde dans Supabase.

---

## 6. FICHIERS À CRÉER / MODIFIER

### Créer
- SQL dans `docs/setup-database.sql` : ajouter la table `recreation_jobs`
- Route recreate dans server.js (ou dans un fichier `routes/recreate.js` importé par server.js — au choix, suivre le pattern existant)

### Modifier
- `server.js` : ajouter la route POST /api/recreate
- `package.json` : ajouter `cloudinary` en dépendance si pas déjà présent (`npm install cloudinary`)

### Ne PAS modifier
- Les composants report existants
- Le pipeline V4 d'analyse
- La page Settings (déjà faite)
- Les prompts dans /prompts/

---

## 7. TEST

Après implémentation :
1. Créer la table `recreation_jobs` dans Supabase (exécuter le SQL)
2. S'assurer d'avoir une analyse existante dans video_analyses (en lancer une via le pipeline V4)
3. Tester POST /api/recreate avec curl ou depuis le frontend :
   - Sans clés → doit retourner erreur JSON
   - Avec clés invalides → étape 1 SSE doit échouer proprement
   - Avec clés valides → le flux SSE doit progresser étape par étape
4. Vérifier que le job est sauvegardé dans recreation_jobs à la fin (succès ou erreur)
