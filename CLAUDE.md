# IMPORTATEUR DE BUZZ — Projet NANAKIA

## Contexte
App web React qui détecte les tendances TikTok, analyse les vidéos virales, les clone via IA, et publie sur TikTok.
Formation pédagogique pour les apprenants NANAKIA. Modèle BYOK (l'apprenant porte ses clés API).

## Stack
- React 18 + Tailwind CSS (config custom dans tailwind.config.js)
- Node.js backend (Express)
- Supabase (PostgreSQL) — schéma dans docs/setup-database.sql
- Hébergement Replit

## Design System — "The Kinetic Curator"
- Détails complets dans docs/DESIGN.md
- Couleurs : primary #E85D22, secondary #924a2e, fond #F9FAFB, cartes #FFFFFF
- Typographie : Plus Jakarta Sans (titres/body), JetBrains Mono (code/technique)
- Tokens Tailwind : `bg-rp-*`, `text-rp-*`, `border-rp-*`, `font-rp`, `font-rp-mono`, `shadow-rp`
- NO-LINE RULE : jamais de bordures 1px, séparer par surfaces/couleurs/ombres
- Cartes : 12px radius, ombre douce `shadow-rp`
- Ghost borders (inputs) : 1px outline_variant 15% opacité, focus 2px primary 40%
- Icônes : Lucide React (20px, 1.5 stroke)
- Animations : fade-in-up, scale-in, pulse-badge, glow-pulse, count-up
- PAS de système de compte : pas d'avatar, pas de cloche, pas d'auth

## Architecture
- 15 écrans : voir docs/IDB_MEGA_PROMPT_CLAUDE_CODE.md pour le détail complet
- Layout : sidebar sombre gauche (240px) + contenu clair
- Onboarding : 4 écrans plein écran (pas de sidebar)
- Radar : 3 onglets (Hashtags / Mots-clés / Import URL)
- Résultat commun : liste vidéos scorées + Sound Radar
- Actions : Analyser (Gemini) + Cloner (3 modes) + Publier (UploadPost)

## Pipeline V4 — Analyse Gemini
- 5 appels Gemini focalisés (Audio+Hook | Visuels+Personnages | Narration+Montage | Prompts I2V | Autopsie)
- Appels 1-3+5 en parallèle (`Promise.all`), Appel 4 séquentiel (dépend des résultats 1-3)
- Chaque prompt a un exemple JSON complet inline → structure fixe
- Normalizer (`src/utils/normalize-analysis.js`) gère les formats V3 et V4
- Rapport en 3 onglets : Autopsie du Buzz | Rapport Technique | Prompts de Recréation
- 12 composants report premium (ViralityScore, TensionArc, AudioCard, etc.)
- Prompts dans le dossier `prompts/` (v4-call1 à v4-call4 + autopsie)

## Pipeline Recréation (Sprint 3)
- Endpoint `POST /api/recreate` avec feedback SSE temps réel
- Guard clés API : vérification frontend (useApiKeyGuard) + backend (defense in depth)
- Page Settings (`/settings`) pour configurer les clés API
- 2 modes : fidèle (prompts tels quels) + intelligente (reformulation Gemini)
- 4 modèles : Seedance 1.5 / Seedance 2.0 / Kling 3.0 / Grok Imagine
- Pipeline : validation clés → chargement analyse → extraction frames Cloudinary → adaptation prompts → génération clips KIE.ai → assemblage fal.ai → sauvegarde Supabase
- Table `recreation_jobs` pour le suivi des jobs

## APIs externes
- Apify : clockworks/tiktok-scraper, tiktok-trends-scraper, tiktok-sound-scraper
- Gemini Flash 2.5 : analyse vidéo (gratuit 500 req/jour)
- KIE.ai : Seedance 1.5 Pro, Seedance 2.0, Kling 3.0, Grok Imagine
- Cloudinary : stockage + extraction frames
- Fal.ai : assemblage vidéo
- UploadPost : publication TikTok
- OpenRouter (optionnel) : Claude/GPT

## Scoring
- Priority Score vidéos (100pts) : views 25 + shares 20 + saves 25 + overperform 20 + engagement 10
- Trend Score hashtags (100pts) : rank 15 + momentum 25 + freshness 20 + volume 15 + quality 25

## Développement par slices
1. Fondations : SQL auto, onboarding, settings, layout, HelpButton, Hub
2. Radar : 3 onglets, Sound Radar, enrichissement profils, compteur crédits
3. Vidéos + Analyse : tableau scoré, keep/discard, rapport Gemini, OpenRouter
4. Clone : 3 modes, audio, génération clips, prompts copiables
5. Publication : UploadPost, tips, programmation

## Règles
- Composants modulaires : 1 écran = 1 composant
- Supabase via @supabase/supabase-js
- État : React hooks (pas de Redux)
- Desktop-first
- Pas de bordures 1px (No-Line Rule)
- **Règle Supabase** : chaque fois qu'un ALTER TABLE, CREATE TABLE ou modification de schéma est effectué, mettre à jour `docs/setup-database.sql` pour que le script d'onboarding reste synchronisé avec le schéma en production.
- **Langue** : tous les commentaires, labels UI et documentation du projet sont en français. Les prompts techniques (Gemini, KIE.ai) restent en anglais.