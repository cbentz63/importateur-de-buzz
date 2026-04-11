# SYNTHÈSE SESSION — IMPORTATEUR DE BUZZ
# 5 avril 2026 (soir) — Sprint 1 + 1.5
# Pour relancer une conversation Claude ou injecter dans docs/ du projet

---

## RÉALISATIONS DE LA SESSION

### 1. Pipeline V3 Technique — 2 appels Gemini chaînés
- ✅ Appel 1 — Analyse technique (12 sections avec confidence badges)
- ✅ Appel 2 — Prompts de recréation (i2v 8 couches, movement-only, negative, brand adaptation)
- ✅ Autopsie du Buzz (Appel 3 — prompt FR, inchangé)
- ✅ Schema JSON strict abandonné (trop de states pour Gemini) → guidage par prompt seul + `responseMimeType: "application/json"` + `JSON.parse()` côté backend
- ✅ Retry exponential backoff (3 tentatives, gestion 429)
- ✅ Appel 2 non-bloquant (si échoue → analysis quand même retournée)

### 2. Stepper 8 étapes
- ✅ 1. Téléchargement vidéo (Apify)
- ✅ 2. Upload Gemini
- ✅ 3. Traitement vidéo (polling)
- ✅ 4. Analyse technique IA (Appel 1)
- ✅ 5. Prompts de recréation (Appel 2)
- ✅ 6. Autopsie du Buzz (Appel 3)
- ✅ 7. Adaptation modèles (frontend)
- ✅ 8. Rapport prêt

### 3. Rapport technique — 3 onglets
- ✅ Onglet "Autopsie du Buzz" — fond compatible dark mode
- ✅ Onglet "Rapport technique" — sections collapsibles avec badges ✅⚠️🔍
- ✅ Onglet "Prompts de recréation"
- ✅ Sections affichées : Audio, Stratégie de recréation, Plans, Personnages (Character DNA), Scènes (Kelvin, palette hex), Narrative, Composition visuelle, Engagement triggers, Rétention, Qualité & incertitudes, TikTok video analysis

### 4. Renommage "Recréer"
- ✅ Menu sidebar : "Clone" → "Recréer"
- ✅ Bouton principal : "🚀 Recréer le Buzz"
- ✅ Onglet : "Prompts de recréation"
- ✅ Section : "Stratégie de recréation"

### 5. Persistence Supabase (Sprint 1.5)
- ✅ Table `video_analyses` créée (SQL exécuté manuellement)
- ✅ Sauvegarde automatique après pipeline réussi
- ✅ Chargement depuis cache si URL déjà analysée
- ✅ Bandeau vert "Analyse chargée depuis le cache" + bouton "Relancer l'analyse"

### 6. Templates modèles I2V (frontend)
- ✅ Config statique 5 modèles : Seedance 1.5 Pro, 2.0, 2.0 Fast, Kling 3.0, Grok Imagine
- ✅ `adaptPromptForModel()` — filtre images ref, tronque prompt, gère audio, negative prompt suffix
- ✅ `generateAllModelVariants()` — 5 variantes en un appel
- ✅ Système de warnings (images droppées, audio non supporté, last frame non supporté)

---

## ARCHITECTURE PIPELINE V3

```
Frontend (localhost:3000)
  │
  POST /api/analyze
  │
Backend (localhost:3001, server.js)
  ├── ÉTAPE 1 : Download MP4 (Apify)
  ├── ÉTAPE 2 : Upload resumable → Gemini File API
  ├── ÉTAPE 3 : Polling file → ACTIVE
  ├── ÉTAPE 4 : Appel 1 — Analyse technique (12 sections, prompt seul, pas de schema)
  ├── ÉTAPE 5 : Appel 2 — Prompts de recréation (JSON Appel 1 injecté en contexte)
  ├── ÉTAPE 6 : Autopsie du Buzz (prompt FR, inchangé)
  └── Sauvegarde Supabase (video_analyses)

Réponse API : { analysis, cloning, cloningError, summary, error }
```

---

## DÉCISIONS TECHNIQUES CLÉS

### responseSchema abandonné
- Gemini 2.5 Flash refuse les schemas JSON complexes (erreur "too many states")
- Suppression de tous les `enum`, `minItems`, `maxItems` → encore trop complexe
- Solution finale : `responseMimeType: "application/json"` SANS `responseSchema`, le prompt guide la structure
- Les fichiers schema JSON restent dans `/prompts/` comme documentation

### Structure JSON libre
- Gemini retourne des clés variables selon la vidéo analysée
- Le frontend affiche dynamiquement toutes les sections reçues
- Sprint 2 : mapper les clés connues vers des composants visuels dédiés

### Free tier Gemini confirmé
- Gemini 2.5 Flash : 10 RPM, 250 RPD, 250K TPM
- 2 appels par analyse → 125 analyses/jour en free tier
- Risque : limites effectives parfois inférieures aux heures de pointe

---

## FICHIERS CRÉÉS/MODIFIÉS

### Nouveaux fichiers
- `prompts/gemini-v3-call1-schema.json` — Schema documentation Appel 1
- `prompts/gemini-v3-call1-prompt.md` — System prompt Appel 1
- `prompts/gemini-v3-call2-schema.json` — Schema documentation Appel 2
- `prompts/gemini-v3-call2-prompt.md` — System prompt Appel 2
- `src/config/model-templates.js` — Templates adaptation modèles I2V
- `docs/create-video-analyses.sql` — Script SQL table Supabase

### Fichiers modifiés
- `server.js` — Pipeline 2 appels chaînés + sauvegarde Supabase
- `src/utils/gemini.js` — Stepper 8 étapes + retour { analysis, cloning, summary }
- `src/pages/Analysis.jsx` — 3 onglets, sections collapsibles, badges confiance, cache bandeau

---

## TABLE SUPABASE

```sql
video_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tiktok_url text NOT NULL,
  tiktok_video_id text,
  account_name text,
  video_metadata jsonb,
  analysis jsonb,
  cloning jsonb,
  summary text,
  priority_score integer,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz
)
-- Index sur tiktok_url et created_at
```

---

## CE QUI RESTE À FAIRE

### Sprint 2 — Design & UX du rapport (PRIORITÉ)
1. ❌ Labels en français (AUDIO_TYPE → "Type audio", BPM_ESTIMATE → "BPM estimé", etc.)
2. ❌ Couleurs hex → carrés colorés visuels cliquables
3. ❌ Kelvin → jauge visuelle chaud/froid
4. ❌ Cartes Personnages (avatar frame, DNA copiable en 1 clic, arc émotionnel timeline, tenues en vignettes)
5. ❌ Cartes Scènes (gradient palette en background, preview frame, mood en tag coloré)
6. ❌ Audio — lecteur stylisé avec BPM pulsant, boutons copier Suno/Udio avec icônes
7. ❌ Hook — score en cercle animé, timeline 3 premières secondes
8. ❌ Rétention — courbe de tension, drop-off en rouge, mécaniques en tags timeline
9. ❌ Stratégie de recréation — cartes flip ✅/❌, adaptations e-commerce en cartes numérotées
10. ❌ Badges confiance — animés, tooltip explicatif au survol
11. ❌ Dark mode cohérent sur tout le rapport
12. ❌ Micro-animations subtiles (effet premium pour vidéo de vente)

### Sprint 3 — Recréation KIE.ai
13. ❌ Connecter prompts de recréation avec l'API KIE.ai
14. ❌ Extraction frames via Cloudinary
15. ❌ Assemblage fal.ai
16. ❌ 3 modes de recréation (fidèle, intelligente, marque)

### Sprint 4 — Publication
17. ❌ UploadPost → poster sur TikTok

### Améliorations futures
- ❌ Bouton "Relancer avec OpenRouter" (choix du modèle pour l'Autopsie)
- ❌ Keep/Discard vidéos → sauvegarde selected_videos Supabase
- ❌ Triangulation GPT/Gemini sur le rapport (optionnel)

---

## POUR RELANCER LA CONVERSATION

Copier-coller ce bloc au début d'une nouvelle conversation :

---

Je continue le développement de l'app "Importateur de Buzz" pour NANAKIA.

**NotebookLM** : Notebook "Projet - Tunnel Importateur de Buzz" ID `a081e70b-373b-465b-be6b-5dcb931f35ab`

**Projet VS Code** : `D:\06 - Claude Code\importateur-de-buzz-setup\idb-setup\` — React+Tailwind+Node.js+Express+Supabase

**État actuel** :
- Pipeline V3 opérationnel : 2 appels Gemini chaînés (Analyse 12 sections + Prompts de recréation) + Autopsie du Buzz
- Pas de responseSchema (trop complexe pour Gemini) → guidage par prompt seul
- Persistence Supabase (table video_analyses) avec cache + bandeau + bouton Relancer
- Templates modèles I2V en place (Seedance 1.5/2.0, Kling 3.0, Grok Imagine)
- Renommage "Recréer le Buzz" effectué partout
- 2 serveurs : frontend (npm run dev, port 3000) + backend (npm run server, port 3001)

**Prochaine étape** : Sprint 2 — Design & UX du rapport technique. Objectif : transformer l'affichage brut (labels snake_case, données en vrac) en un rapport premium visuellement impressionnant pour la vidéo de vente. Priorités : labels FR, couleurs visuelles, cartes Personnages/Scènes, audio stylisé, hook score animé, courbe de rétention, micro-animations, dark mode cohérent. La spec complète est dans la synthèse session du 5 avril 2026 soir et dans le NotebookLM.

---
