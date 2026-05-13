# AUDIT COMPLET — Importateur de Buzz v1.1

**Date :** 11 mai 2026 (mis à jour)  
**Projet :** NANAKIA — Importateur de Buzz  
**Stack :** React 18 + Tailwind CSS + Node.js/Express + Supabase + Vite  

---

## 1. Arborescence du projet

```
idb-setup/
├── server.js                          # Backend Express (~1830 lignes)
├── package.json                       # Dépendances & scripts npm
├── vite.config.js                     # Config Vite (proxy /api → :3001)
├── tailwind.config.js                 # Design system tokens (rp-*, font-rp)
├── postcss.config.js                  # PostCSS + Tailwind
├── index.html                         # Point d'entrée HTML
├── .env.example                       # Variables d'environnement modèle
├── CLAUDE.md                          # Instructions Claude Code
├── AUDIT-IDB.md                       # Ce fichier — audit technique complet
│
├── src/
│   ├── main.jsx                       # Point d'entrée React (StrictMode)
│   ├── App.jsx                        # Router (10 routes, incl. /restore)
│   ├── index.css                      # CSS variables + animations Tailwind
│   │
│   ├── pages/
│   │   ├── Onboarding.jsx             # Wizard 4 étapes
│   │   ├── Hub.jsx                    # Page communauté NANAKIA
│   │   ├── Radar.jsx                  # 3 onglets (Hashtags/Mots-clés/URL)
│   │   ├── Videos.jsx                 # 2 onglets (Trend/Mes analyses)
│   │   ├── Analysis.jsx               # Rapport Gemini 3 onglets
│   │   ├── Clone.jsx                  # Config recréation (3 modes)
│   │   ├── CloneProgress.jsx          # Suivi pipeline (polling)
│   │   ├── CloneResult.jsx            # Résultat final
│   │   ├── Settings.jsx               # Gestion clés API
│   │   ├── Restore.jsx                # Restauration clés depuis .env (Replit)
│   │   └── Publication.jsx            # Publication TikTok (non câblé)
│   │
│   ├── components/
│   │   ├── Layout.jsx                 # Sidebar + Outlet
│   │   ├── Sidebar.jsx                # Nav (Radar/Vidéos/Recréer/Settings)
│   │   ├── HelpButton.jsx             # Modal aide contextuelle + Vimeo
│   │   ├── MissingKeysToast.jsx       # Toast clés manquantes
│   │   ├── ScoreCircle.jsx            # Badge score circulaire
│   │   ├── Sparkline.jsx              # Sparkline mini-graphe
│   │   └── report/
│   │       ├── ViralityScore.jsx      # Score viral animé SVG
│   │       ├── TensionArc.jsx         # Courbe de tension bézier
│   │       ├── AudioCard.jsx          # Carte audio (BPM, mood, genre)
│   │       ├── CharacterCard.jsx      # Carte personnage DNA
│   │       ├── SceneCard.jsx          # Carte scène
│   │       ├── StrategyCard.jsx       # Carte stratégie (copier/éviter)
│   │       ├── ClonePromptsPanel.jsx  # Panel prompts I2V
│   │       ├── RecreatePanel.jsx      # Panel recréation (legacy)
│   │       ├── ColorPalette.jsx       # Palette couleurs cliquable
│   │       ├── KelvinGauge.jsx        # Jauge température Kelvin
│   │       ├── ConfidenceBadge.jsx    # Badge confiance
│   │       └── CopyToast.jsx          # Toast copie clipboard
│   │
│   ├── utils/
│   │   ├── apify.js                   # Intégration Apify (scrape/poll/dataset)
│   │   ├── gemini.js                  # Pipeline analyse Gemini V4
│   │   ├── api-keys.js                # Gestion clés localStorage
│   │   ├── cache.js                   # Cache scans localStorage
│   │   ├── scoring.js                 # Calcul Priority Score + Trend Score
│   │   └── normalize-analysis.js      # Normalisation JSON Gemini V3/V4
│   │
│   ├── config/
│   │   ├── label-mappings.js          # Labels FR + icônes (200+ champs)
│   │   └── model-templates.js         # Configs 5 modèles KIE.ai
│   │
│   ├── hooks/
│   │   └── useApiKeyGuard.js          # Guard clés API avant recréation
│   │
│   └── lib/
│       ├── supabase.js                # Client Supabase (init/get/test)
│       └── sqlScript.js               # Script SQL d'installation inline
│
├── prompts/
│   ├── v4-call1-audio-hook.md         # Prompt Gemini V4 : audio + hook
│   ├── v4-call2-visuals.md            # Prompt Gemini V4 : visuels + personnages
│   ├── v4-call3-narrative.md          # Prompt Gemini V4 : narration + montage
│   ├── v4-call4-prompts.md            # Prompt Gemini V4 : prompts I2V
│   ├── brand-proposals.md             # Mega-prompt mode Marque (3 pistes)
│   ├── gemini-v3-call1-prompt.md      # Archivé — prompt V3
│   ├── gemini-v3-call1-schema.json    # Archivé — schema V3
│   ├── gemini-v3-call2-prompt.md      # Archivé — prompt V3
│   └── gemini-v3-call2-schema.json    # Archivé — schema V3
│
├── docs/
│   ├── setup-database.sql             # Script SQL complet (10 tables)
│   ├── migration-fix-recreation-jobs.sql # Migration idempotente (fix types colonnes)
│   ├── DESIGN.md                      # Design system "Kinetic Curator"
│   ├── IDB_MEGA_PROMPT_CLAUDE_CODE.md # Spec complète 15 écrans
│   ├── sprint3-recreate-pipeline.md   # Spec pipeline recréation
│   ├── sprint3-settings-guard.md      # Spec guard clés API
│   ├── sprint3-recreate-ui.md         # Spec UI recréation
│   ├── sprint3-fix-kie-api.md         # Spec fix KIE.ai
│   └── ...                            # Autres docs/archives
│
└── public/
    └── nanakia-logo.png               # Logo NANAKIA
```

---

## 2. Statut de chaque fichier

### Pages (src/pages/)

| Fichier | Rôle | Statut | Lignes |
|---------|------|--------|--------|
| Onboarding.jsx | Wizard 4 étapes (Welcome → Supabase → API Keys → Ready) | **Fonctionnel** — HelpButton retiré, bulk save .env au clic final, lien /restore sur écran Welcome | ~766 |
| Hub.jsx | Page communauté (liens tutos, Discord, WhatsApp, affiliation) | **Minimal** — contenu statique | ~120 |
| Radar.jsx | 3 onglets trend (Hashtags/Mots-clés/Import URL) + Sound Radar + cache | **Fonctionnel** | ~1300 |
| Videos.jsx | 2 onglets (Vidéos Trend depuis Radar + Mes analyses depuis Supabase) | **Fonctionnel** | ~590 |
| Analysis.jsx | Rapport Gemini 3 onglets (Autopsie/Technique/Prompts) + export MD | **Fonctionnel** — erreurs classifiées (RATE_LIMIT/INVALID_KEY/TIMEOUT), bandeau rouge si pas d'analyse, bandeau jaune si cloning seul échoué, countdown 60s rate limit | ~756 |
| Clone.jsx | Config recréation 3 modes (Fidèle/Intelligent/Marque) + brief marque | **Fonctionnel** | ~580 |
| CloneProgress.jsx | Suivi pipeline par polling Supabase + stepper temps réel | **Fonctionnel** | ~290 |
| CloneResult.jsx | Affichage résultat (vidéo + prompts + coût) | **Partiellement câblé** — route existe mais non navigué | ~190 |
| Settings.jsx | Gestion 5 clés API + préférences pays/enrichissement | **Fonctionnel** — saveToEnv() après chaque setItem pour persistance .env | ~501 |
| Restore.jsx | Restauration clés depuis .env (Replit wake-up) | **Fonctionnel** — appelle /api/load-env, restaure localStorage, redirige vers /radar | ~130 |
| Publication.jsx | UI publication TikTok (caption, programmation, tips) | **Non câblé** — route supprimée, fichier orphelin | ~240 |

### Composants (src/components/)

| Fichier | Rôle | Statut |
|---------|------|--------|
| Layout.jsx | Wrapper sidebar + contenu | **Fonctionnel** |
| Sidebar.jsx | Navigation 3 items + Settings + logo cliquable | **Fonctionnel** |
| HelpButton.jsx | Modal aide contextuelle avec Vimeo embed | **Fonctionnel** |
| MissingKeysToast.jsx | Toast warning clés manquantes | **Fonctionnel** |
| ScoreCircle.jsx | Badge score circulaire animé | **Fonctionnel** |
| Sparkline.jsx | Mini sparkline SVG | **Fonctionnel** |
| report/ViralityScore.jsx | Score viral cercle SVG animé | **Fonctionnel** |
| report/TensionArc.jsx | Courbe tension bézier SVG | **Fonctionnel** |
| report/AudioCard.jsx | Carte audio BPM/mood | **Fonctionnel** |
| report/CharacterCard.jsx | Carte personnage DNA | **Fonctionnel** |
| report/SceneCard.jsx | Carte scène | **Fonctionnel** |
| report/StrategyCard.jsx | Carte stratégie flip | **Fonctionnel** |
| report/ClonePromptsPanel.jsx | Panel prompts I2V multi-modèles | **Fonctionnel** |
| report/RecreatePanel.jsx | Panel recréation | **Dead code** — supprimé d'Analysis, fichier reste |
| report/ColorPalette.jsx | Palette couleurs cliquable | **Fonctionnel** |
| report/KelvinGauge.jsx | Jauge température Kelvin | **Fonctionnel** |
| report/ConfidenceBadge.jsx | Badge confiance (high/medium/low) | **Fonctionnel** |
| report/CopyToast.jsx | Hook + toast copie clipboard | **Fonctionnel** |

### Utilitaires (src/utils/)

| Fichier | Rôle | APIs externes | Statut |
|---------|------|---------------|--------|
| apify.js | Scraping TikTok (trends, search, download) | `api.apify.com/v2/*` | **Fonctionnel** |
| gemini.js | Pipeline analyse V4 (download → backend → save) | `/api/analyze` (local) | **Fonctionnel** — timer 45s (mode séquentiel), retourne errorCode |
| api-keys.js | Gestion clés localStorage (legacy + unifié) + saveToEnv() | `/api/save-env` | **Fonctionnel** — helper fire-and-forget pour persistance .env |
| cache.js | Cache scans localStorage avec âge | Aucun | **Fonctionnel** |
| scoring.js | Priority Score (100pts) + Trend Score (100pts) | Aucun | **Fonctionnel** |
| normalize-analysis.js | Normalisation V3↔V4 Gemini | Aucun | **Fonctionnel** |

### Backend (server.js)

| Endpoint | Méthode | Rôle | Statut |
|----------|---------|------|--------|
| `/api/analyze` | POST | Pipeline Gemini V4 : download MP4 → upload → 5 appels → autopsie | **Fonctionnel** — classifyGeminiError() pour codes erreur typés |
| `/api/upload-brand-photo` | POST | Upload image Cloudinary (mode Marque) | **Fonctionnel** |
| `/api/validate-keys` | POST | Validation clés KIE/Cloudinary/fal | **Fonctionnel** |
| `/api/recreate` | POST | Crée un job + pipeline arrière-plan (8 étapes) | **Fonctionnel** — détection schema mismatch améliorée |
| `/api/recreate/status` | GET | Polling statut job depuis recreation_jobs | **Fonctionnel** |
| `/api/brand-proposals` | POST | Génère 3 pistes créatives via Gemini | **Fonctionnel** |
| `/api/save-env` | POST | Sauvegarde clé API dans .env (persistance Replit) | **Fonctionnel** — whitelist ENV_KEYS |
| `/api/load-env` | GET | Charge toutes les clés .env → JSON (restauration Replit) | **Fonctionnel** |

**Pipeline /api/recreate — 8 étapes :**
1. Validation clés API (KIE, Cloudinary, fal)
2. Chargement analyse Supabase (par UUID ou tiktok_url)
3. Extraction frames Cloudinary (ou assets marque)
4. Adaptation prompts (smart = Gemini rewrite, brand = prompts piste)
4B. Traduction batch paroles (Gemini, si target ≠ anglais)
4.7. Asset Zéro — Character Bible (Nano Banana 2)
4.8. Substitution directe personnage (brand fidélité haute)
5. Génération clips KIE.ai (avec Quality Gate + chaînage frame)
6. Assemblage fal.ai (merge-videos + merge-audio-video)
7. Upload vidéo finale Cloudinary
8. Sauvegarde recreation_jobs

---

## 3. Dépendances npm

### Production
| Package | Version | Usage |
|---------|---------|-------|
| react | ^18.3.1 | Framework UI |
| react-dom | ^18.3.1 | Rendu DOM |
| react-router-dom | ^6.26.0 | Routing SPA |
| lucide-react | ^0.441.0 | Icônes (20px, 1.5 stroke) |
| @supabase/supabase-js | ^2.45.0 | Client Supabase |
| express | ^5.2.1 | Backend HTTP |
| cors | ^2.8.6 | Middleware CORS |
| cloudinary | ^2.9.0 | SDK Cloudinary (upload, transformations) |

### Développement
| Package | Version | Usage |
|---------|---------|-------|
| vite | ^5.4.2 | Build tool + dev server |
| @vitejs/plugin-react | ^4.3.1 | Plugin React pour Vite |
| tailwindcss | ^3.4.10 | CSS utilitaire |
| postcss | ^8.4.41 | Processeur CSS |
| autoprefixer | ^10.4.20 | Préfixes CSS auto |

---

## 4. Variables d'environnement / clés requises

**Toutes les clés sont stockées dans localStorage** (pas de .env en runtime) :

| Clé localStorage | Service | Obligatoire | Utilisé par |
|------------------|---------|-------------|-------------|
| `supabase_url` | Supabase | Oui | Toute l'app |
| `supabase_anon_key` | Supabase | Oui | Toute l'app |
| `apify_token` | Apify | Oui | Radar (scraping TikTok) |
| `gemini_key` | Google Gemini | Oui | Analysis + traduction + brand proposals |
| `kie_key` | KIE.ai | Oui | Recréation (génération clips) |
| `cloudinary_cloud_name` | Cloudinary | Oui | Recréation (frames + upload) |
| `cloudinary_api_key` | Cloudinary | Oui | Recréation |
| `cloudinary_api_secret` | Cloudinary | Oui | Recréation |
| `fal_key` | fal.ai | Oui | Recréation (assemblage) |
| `idb_api_keys` | Unifié (JSON) | Non | Guard recréation (fusion legacy) |
| `idb_brand_profile` | Local | Non | Persistance brief marque |

---

## 5. APIs externes — endpoints exacts

### Apify
| Endpoint | Usage |
|----------|-------|
| `POST https://api.apify.com/v2/acts/clockworks~tiktok-trends-scraper/runs` | Scrape hashtags trending |
| `POST https://api.apify.com/v2/acts/clockworks~tiktok-scraper/runs` | Scrape vidéos (hashtag/search) |
| `POST https://api.apify.com/v2/acts/apihours~tiktok-video-downloader/runs` | Download vidéo MP4 (input: `{url}`, output: `fileUrl`) |
| `GET https://api.apify.com/v2/actor-runs/{runId}` | Poll statut run |
| `GET https://api.apify.com/v2/datasets/{datasetId}/items` | Récupérer résultats |
| `GET https://api.apify.com/v2/users/me` | Validation token + usage |

### Google Gemini
| Endpoint | Usage |
|----------|-------|
| `POST https://generativelanguage.googleapis.com/upload/v1beta/files` | Upload vidéo (resumable) |
| `GET https://generativelanguage.googleapis.com/v1beta/files/{name}` | Poll upload status |
| `POST https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` | Analyse vidéo (5 appels) + traduction + brand proposals |
| `GET https://generativelanguage.googleapis.com/v1beta/models` | Validation clé |

### KIE.ai
| Endpoint | Usage |
|----------|-------|
| `GET https://api.kie.ai/api/v1/chat/credit` | Validation clé + crédits |
| `POST https://api.kie.ai/api/v1/jobs/createTask` | Lancer génération vidéo/image |
| `GET https://api.kie.ai/api/v1/jobs/recordInfo?taskId=xxx` | Poll statut génération |
| `POST https://api.kie.ai/api/v1/common/download-url` | Obtenir URL download permanente |

### Cloudinary
| Endpoint | Usage |
|----------|-------|
| `POST https://api.cloudinary.com/v1_1/{cloud}/image/upload` | Upload photos marque |
| `POST https://api.cloudinary.com/v1_1/{cloud}/video/upload` | Upload vidéos (frames/chain) |
| `GET https://api.cloudinary.com/v1_1/{cloud}/usage` | Validation clés |
| `https://res.cloudinary.com/{cloud}/video/upload/so_X,.../{id}.jpg` | Extraction frame |

### fal.ai
| Endpoint | Usage |
|----------|-------|
| `POST https://queue.fal.run/fal-ai/ffmpeg-api/merge-videos` | Concaténation clips |
| `POST https://queue.fal.run/fal-ai/ffmpeg-api/merge-audio-video` | Mixage audio original |
| `GET {status_url}` | Poll statut job |
| `GET {response_url}` | Récupérer résultat |

---

## 6. Base de données Supabase — 10 tables

| Table | Rôle | Utilisée activement |
|-------|------|---------------------|
| `app_settings` | Config app (pays, enrichissement) | Oui |
| `help_content` | Articles aide + 8 Vimeo URLs (onboarding, radar, analyse, clone) | Oui |
| `trend_history` | Historique trends (sparklines) | Non utilisée directement |
| `search_trends` | Jobs scraping trends Apify | Non utilisée directement |
| `search_topics` | Jobs scraping recherche Apify | Non utilisée directement |
| `trend_candidates` | Candidats trends détectés | Non utilisée directement |
| `video_candidates` | Candidats vidéos scrapées | Non utilisée directement |
| `selected_videos` | Vidéos sélectionnées (legacy) | Quasi inutilisée |
| **`video_analyses`** | Analyses Gemini complètes + `video_download_url` (MP4 pour recréation) | **Table principale** — UNIQUE sur tiktok_url |
| **`recreation_jobs`** | Jobs recréation (17 colonnes incl. brand_brief, asset_zero_url, source_audio_tag) | **Table principale** |

**Migration** : `docs/migration-fix-recreation-jobs.sql` — script idempotent PL/pgSQL pour bases existantes (détecte colonnes en mauvais type INTEGER→JSONB, ajoute colonnes manquantes).

---

## 6B. Helpers internes server.js

| Helper | Rôle |
|--------|------|
| `classifyGeminiError(errDetails)` | Classe les erreurs Gemini en 4 codes : `RATE_LIMIT`, `INVALID_KEY`, `TIMEOUT`, `UNKNOWN`. Retourne `{error, code, details?}` |
| `GeminiQuotaError` (classe) | Exception avec `retryAfterSec` parsé depuis les headers 429 |
| `runSequential()` | Fallback quand `Promise.all` échoue (rate limit free tier) — 15s entre chaque appel |
| `ENV_KEYS` (whitelist) | Liste des 9 clés autorisées pour `/api/save-env` : `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `APIFY_TOKEN`, `GEMINI_KEY`, `KIE_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `FAL_KEY` |

---

## 7. Bugs et TODOs identifiés

### Code mort / fichiers orphelins
| Fichier | Raison |
|---------|--------|
| `src/pages/Publication.jsx` | Route supprimée, fichier non supprimé |
| `src/pages/CloneResult.jsx` | Route existe mais jamais navigué (CloneProgress affiche le résultat) |
| `src/components/report/RecreatePanel.jsx` | Retiré d'Analysis.jsx, fichier reste |
| `docs/MissingKeysToast.jsx` | Copie de documentation, pas du code actif |
| `docs/Settings.jsx` | Copie de documentation |
| `docs/api-keys.js` | Copie de documentation |
| `docs/useApiKeyGuard.js` | Copie de documentation |
| `docs/validate-keys.js` | Copie de documentation |
| `prompts/gemini-v3-*` | Prompts V3 archivés (remplacés par V4) |

### Mai 2026 — Swap downloader
L'ancien actor `dltik~tiktok-video-downloader` retournait des datasets vides trop fréquemment. Remplacé par `apihours~tiktok-video-downloader` (ID `zz22pdGA1LAyck4h6`). Feature flag `USE_LEGACY_DOWNLOADER` dans `src/utils/apify.js` pour rollback rapide. Note : les short links `vm.tiktok.com` ne sont pas supportés par le nouvel actor (rejetés côté front avec message explicite).

### .env.example obsolète
Le fichier `.env.example` référence `VITE_UPLOADPOST_API_KEY` et `VITE_OPENROUTER_API_KEY` — ces services ont été supprimés.

### Bugs corrigés (mai 2026)
| Bug | Fix |
|-----|-----|
| KIE.ai test 404 sur `/user/credits` | Corrigé → `/chat/credit` avec `body.code==200` |
| Bandeau erreur rouge + analyse visible en même temps | Rouge seulement si pas d'analyse, jaune si cloning seul échoué |
| Timer progress 30s trop rapide en mode séquentiel | Passé à 45s |
| HelpButton dans onboarding (pas de Supabase) | Retiré des étapes 2 et 3 |
| saveToEnv individuel causait boucle navigation | Remplacé par bulk save au clic final "Lancer le Radar" |
| Colonnes recreation_jobs en INTEGER au lieu de JSONB | Migration script + message d'erreur amélioré |

### Tables Supabase sous-utilisées
Les tables `trend_history`, `search_trends`, `search_topics`, `trend_candidates`, `video_candidates`, `selected_videos` sont dans le schéma mais pas directement utilisées par le code actuel (le Radar utilise Apify + localStorage cache, pas ces tables).

---

## 8. Résumé fonctionnel

| Module | Statut | Détail |
|--------|--------|--------|
| **P1 Radar** | **100% fonctionnel** | 3 onglets, Sound Radar, cache, scoring |
| **P2 Analyse** | **100% fonctionnel** | Pipeline V4 (5 appels Gemini), 3 onglets rapport, export MD |
| **P3 Clone — Fidèle** | **100% fonctionnel** | Prompts originaux + traduction + audio + assemblage |
| **P3 Clone — Intelligent** | **100% fonctionnel** | Reformulation Gemini + traduction + audio |
| **P3 Clone — Marque** | **100% fonctionnel** | Brief marque → 3 pistes → Asset Zéro → substitution → génération |
| **P3 Pipeline complet** | **100% fonctionnel** | Validation → frames → traduction → Asset Zéro → génération → Quality Gate → chaînage → assemblage → audio mix → Cloudinary |
| **P4 Publication** | **Non implémenté** | Route supprimée, fichier orphelin |
| **Onboarding** | **100% fonctionnel** | 4 étapes, SQL copy, test connexion, bulk save .env au final, lien /restore |
| **Settings** | **100% fonctionnel** | 5 services, test clés, préférences, saveToEnv auto |
| **Restore** | **100% fonctionnel** | Page dédiée /restore — charge .env → localStorage → redirect /radar |
| **Hub** | **Minimal** | Liens statiques, pas de contenu dynamique |
| **Persistance Replit** | **100% fonctionnel** | /api/save-env + /api/load-env + /restore page — contourne le vidage localStorage au sleep Replit |
| **Gestion erreurs Gemini** | **100% fonctionnel** | Classification (RATE_LIMIT/INVALID_KEY/TIMEOUT/UNKNOWN), countdown 60s, navigation Settings |

---

## 11. Bugs connus à fixer

### Analyses non sauvegardées dans Supabase
- **Symptôme** : `/videos > Mes analyses` affiche `0 vidéos analysées` après refresh, même après plusieurs analyses réussies dans la session courante.
- **Hypothèse** : `saveAnalysisToSupabase()` dans [src/utils/gemini.js](src/utils/gemini.js) est fire-and-forget avec `.warn` non bloquant — l'erreur passe silencieusement et l'utilisateur ne voit rien côté UI. Causes possibles : RLS policy sur `video_analyses` qui bloque l'insert anon, `userId` non passé, ou contrainte SQL violée.
- **Reproduction** : 1) Analyser une vidéo (succès visible dans le rapport). 2) Hard refresh (Ctrl+Shift+R) ou navigation `/restore`. 3) Aller dans `/videos > Mes analyses` → vide.
- **Priorité** : Medium — UX dégradée mais l'analyse fonctionne pleinement dans la session courante. Le cache Supabase n'est pas critique pour le pipeline de recréation (qui passe par l'URL TikTok directement).
- **Action de diagnostic** : ouvrir la console Chrome F12 pendant une analyse et chercher `[Analyse] Sauvegarde Supabase échouée` ou tout warn/error contenant `supabase`. Vérifier ensuite les RLS policies de `video_analyses` dans Supabase Studio.
