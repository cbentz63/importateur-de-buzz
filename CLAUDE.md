# IMPORTATEUR DE BUZZ — Projet NANAKIA

## Contexte
App web React qui détecte les tendances TikTok, analyse les vidéos virales, les clone via IA, et publie sur TikTok.
Formation pédagogique pour les apprenants NANAKIA. Modèle BYOK (l'apprenant porte ses clés API).

## Stack
- React 18 + Tailwind CSS (config custom dans tailwind.config.js)
- Node.js backend (Express)
- Supabase (PostgreSQL) — schéma dans docs/IDB_SUPABASE_SCHEMA_V1.sql
- Hébergement Replit

## Design System — "The Kinetic Curator"
- Détails complets dans docs/DESIGN.md
- Couleurs : primary #E85D22, secondary #924a2e, fond #F5F5F3, cards #FFFFFF
- Typographie : Montserrat Black 900 (titres), Inter (body)
- NO-LINE RULE : jamais de bordures 1px, séparer par surfaces/couleurs
- Cards : 12px radius, ombre ambiante 4px 12px 32px rgba(17,28,45,0.06)
- Ghost borders (inputs) : 1px outline_variant 15% opacity, focus 2px primary 40%
- Icônes : Lucide React (20px, 1.5 stroke)
- PAS de système de compte : pas d'avatar, pas de cloche, pas d'auth

## Architecture
- 15 écrans : voir docs/IDB_MEGA_PROMPT_CLAUDE_CODE.md pour le détail complet
- Layout : sidebar sombre gauche (240px) + contenu clair
- Onboarding : 4 écrans plein écran (pas de sidebar)
- Radar : 3 onglets (Hashtags / Mots-clés / Import URL)
- Résultat commun : liste vidéos scorées + Sound Radar
- Actions : Analyser (Gemini) + Cloner (3 modes) + Publier (UploadPost)

## APIs externes
- Apify : clockworks/tiktok-scraper, tiktok-trends-scraper, tiktok-sound-scraper
- Gemini Flash 2.5 : analyse vidéo (gratuit 500 req/jour)
- KIE.ai : Seedance 1.5 Pro, Kling 3.0, Grok Imagine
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
