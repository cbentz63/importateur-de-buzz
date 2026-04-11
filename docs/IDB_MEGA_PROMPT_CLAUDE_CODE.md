# MÉGA-PROMPT — IMPORTATEUR DE BUZZ
# Brief complet pour Claude Code
# Date : 3 avril 2026

Tu es le développeur principal de l'application "Importateur de Buzz" pour NANAKIA. Ce document contient TOUT le contexte nécessaire pour coder l'application. Lis-le entièrement avant de commencer.

---

## 1. VISION PRODUIT

L'Importateur de Buzz est une app web qui détecte les tendances TikTok mondiales, analyse les vidéos virales, les clone via IA, et publie sur TikTok. C'est un outil pédagogique destiné aux apprenants de la formation NANAKIA.

**Flow principal** : Détecter → Analyser → Cloner → Publier

---

## 2. STACK TECHNIQUE

- **Frontend** : React + Tailwind CSS
- **Backend** : Node.js (dans Replit)
- **Base de données** : Supabase (PostgreSQL, plan gratuit 500 Mo)
- **Hébergement** : Replit mode preview (gratuit)
- **Clés API** : Replit Secrets (chiffré natif)
- **Modèle** : BYOK — l'apprenant porte toutes ses clés API

---

## 3. TAILWIND CONFIG (extrait de Stitch)

```javascript
tailwind.config = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        "surface-container": "#f0f0f0",
        "inverse-primary": "#ffb59b",
        "on-tertiary": "#ffffff",
        "background": "#F5F5F3",
        "surface-tint": "#E85D22",
        "on-tertiary-container": "#fdfcff",
        "surface-container-low": "#F5F5F3",
        "on-primary-fixed-variant": "#812900",
        "on-error": "#ffffff",
        "on-primary": "#ffffff",
        "on-secondary-fixed": "#380d00",
        "secondary-container": "#fea17f",
        "outline": "#8d7167",
        "tertiary-fixed": "#cde5ff",
        "surface-dim": "#e0e0e0",
        "on-tertiary-fixed": "#001d32",
        "surface": "#F5F5F3",
        "on-secondary-container": "#78361c",
        "on-surface-variant": "#595959",
        "error-container": "#ffdad6",
        "on-primary-fixed": "#380d00",
        "error": "#ba1a1a",
        "on-secondary": "#ffffff",
        "surface-bright": "#ffffff",
        "on-tertiary-fixed-variant": "#004b74",
        "on-surface": "#1a1a1a",
        "tertiary-fixed-dim": "#94ccff",
        "primary-container": "#E85D22",
        "tertiary-container": "#007abb",
        "inverse-surface": "#2d2d2d",
        "secondary-fixed-dim": "#ffb59b",
        "surface-variant": "#eeeeee",
        "tertiary": "#006195",
        "on-secondary-fixed-variant": "#75331a",
        "secondary": "#924a2e",
        "primary-fixed": "#ffdbcf",
        "secondary-fixed": "#ffdbcf",
        "surface-container-highest": "#e0e0e0",
        "surface-container-lowest": "#ffffff",
        "on-background": "#1a1a1a",
        "surface-container-high": "#ebebeb",
        "inverse-on-surface": "#f5f5f5",
        "on-primary-container": "#fffbff",
        "primary": "#E85D22",
        "on-error-container": "#93000a",
        "primary-fixed-dim": "#ffb59b",
        "outline-variant": "#d0d0d0"
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        lg: "0.5rem",
        xl: "12px",
        full: "9999px"
      },
      fontFamily: {
        headline: ["Montserrat", "sans-serif"],
        body: ["Inter", "sans-serif"],
        label: ["Inter", "sans-serif"]
      }
    }
  }
}
```

---

## 4. DESIGN SYSTEM — "THE KINETIC CURATOR"

### Règles fondamentales
- **No-Line Rule** : JAMAIS de bordures 1px pour séparer. Utiliser les changements de surface/couleur.
- **Titres** : Montserrat Black 900, letter-spacing -0.02em
- **Body** : Inter 400/500/600
- **Cards** : 12px radius, padding 1.5-2rem, ombre ambiante 4px 12px 32px rgba(17,28,45,0.06)
- **Ghost Borders** (inputs) : 1px outline_variant à 15% opacity. Au focus : 2px primary à 40%
- **Glassmorphism** (modales) : surface 80% opacity + backdrop-blur 12-20px
- **Boutons** : Primary = #E85D22 fond + blanc texte + 8px radius. Secondary = #924a2e. Tertiary = texte seul.
- **Pas de système de compte** : pas d'avatar, pas de cloche, pas de déconnexion

### Layout de base (tous les écrans sauf onboarding)
- **Sidebar gauche sombre** (240px, fond #1A1A2E) : Logo NANAKIA (→ Hub), nav (Radar/Vidéos/Clone/Publication), compteur crédits Apify en bas, Settings en bas
- **Zone contenu** : fond #F5F5F3, cards blanches #FFFFFF
- **Footer** : "NANAKIA — Importateur de Buzz v1.0"

---

## 5. LES 15 ÉCRANS

### ONBOARDING (plein écran, pas de sidebar)

**Écran 1 — Bienvenue** : Card centrée, logo NANAKIA (nanakia-logo.png transparent 500x117), titre "Bienvenue dans l'Importateur de Buzz", sous-titre, CTA orange "Commencer l'installation", "Durée estimée : 10 minutes"

**Écran 2 — Connexion Supabase** : Stepper 1/3, 2 champs (URL projet + clé anon), pill "Comment faire ?", bouton "Connecter et installer" → exécute le script SQL auto, pastille verte/rouge statut, "← Retour"

**Écran 3 — Clés API** : Stepper 2/3, liste 7 services avec pastille statut + bouton (?) aide + Configurer/Modifier. OpenRouter marqué optionnel.

**Écran 4 — C'est prêt** : Stepper 3/3, check vert, récap, CTA "Lancer le Radar", liens secondaires

### RADAR (sidebar, 3 onglets)

**Écran 5 — Hashtags** : Paramètres (Pays + Nombre), "Scanner les trends", liste hashtags (Rang | Sparkline 7j | Score cercle | Explorer), fraîcheur + rafraîchir

**Écran 6 — Mots-clés** : Champ recherche + 4 filtres (Pays/Tri/Période/Nombre) + "Rechercher". État vide.

**Écran 7 — Import URL** : Champ URL + "Importer". Preview vidéo + hashtags (recommandé/déconseillé). "Explorer #hashtag" / "Importer sans explorer"

### VIDÉOS

**Écran 8 — Liste vidéos + Sound Radar** : Tableau (Miniature | Compte+abonnés | Vues | Likes | Partages | Saves | Score | Analyser+Cloner). Scores non enrichis = "67~". Sound Radar en bas.

### ANALYSE

**Écran 9 — Rapport** : 4 sections (Hook/Structure/Rythme/Autopsie du Buzz). Télécharger MD. Relancer avec OpenRouter.

### CLONE

**Écran 10 — Configuration** : 3 modes cards (Fidèle/Intelligent/Marque). Checkbox audio. Paramètres adaptatifs. 3 modèles IA. CTA "Lancer le clonage".

**Écran 11 — Résultat** : 2 colonnes : prompts séquentiels (copiables) + preview 9:16 (Télécharger/Publier).

**Écran 14 — En cours** : Stepper 5 étapes (vert/orange/gris) + barre progression + temps estimé.

### PUBLICATION

**Écran 12 — TikTok** : Tips (tag musique), description+hashtags, slider vignette, programmation, options, preview TikTok. CTA "Publier".

### SYSTÈME

**Écran 13 — Settings** : Paramètres radar + services connectés + À propos + lien Hub

**Écran 15 — Hub NANAKIA** : 6 cards (Tutoriels/nanakia.fr/Discord/WhatsApp/Affiliation/Fidélité 25%)

---

## 6. SCHÉMA SQL SUPABASE

8 tables : app_settings, help_content, trend_history, search_trends, search_topics, trend_candidates, video_candidates, selected_videos

Le script SQL complet est dans le fichier IDB_SUPABASE_SCHEMA_V1.sql (disponible dans le projet).

Relations clés :
- search_trends (1) → (N) trend_candidates
- search_trends (1) → (N) video_candidates (exploration hashtag)
- search_topics (1) → (N) video_candidates (recherche mot-clé)
- video_candidates (1) → (N) selected_videos (PAS de duplication de champs)
- trend_history : standalone, consolidation UPSERT

---

## 7. API EXTERNES

### Apify
- **TikTok Scraper** (clockworks/tiktok-scraper, ID: GdWCkxBtKWOsKjdch) : search, hashtags, profiles, video URLs
- **Trends Scraper** (clockworks/tiktok-trends-scraper, ID: sDvA9jM4WRTDX4Syr) : hashtags/sounds/creators/videos trending
- **Sound Scraper** (clockworks/tiktok-sound-scraper) : vidéos par musicId
- **Profile Scraper** (via tiktok-scraper mode profiles) : enrichissement followers

### Gemini Flash 2.5 (gratuit, 500 req/jour)
- Prompt V3 : analyse marketing 12 sections JSON
- Prompt 2 : analyse clone (characters, scenes, clip_plan avec ai_video_prompt)

### KIE.ai : Seedance 1.5 Pro ($0.10/clip), Kling 3.0 ($0.60/clip), Grok Imagine ($0.10/clip)
### Cloudinary : stockage + extraction frames
### Fal.ai : assemblage vidéo + merge audio
### UploadPost : publication TikTok (caption, hashtags, vignette, programmation, label IA)
### OpenRouter (optionnel) : Claude/GPT pour analyse marketing avancée

---

## 8. FORMULES DE SCORING

### Priority Score (vidéos, max 100)
```javascript
engagementRate = ((likes + comments + shares + saves) / views) * 100
viewsScore = min(views / 100000, 1) * 25
sharesScore = min(shares / 1000, 1) * 20
savesScore = min(saves / 1000, 1) * 25
overperformScore = followers > 0 ? min((views / followers) / 10, 1) * 20 : 10
engagementScore = min(engagementRate / 10, 1) * 10
priorityScore = viewsScore + sharesScore + savesScore + overperformScore + engagementScore
```

### Trend Score (hashtags, max 100)
- Rank 15pts + Momentum/rankDiff 25pts + Freshness/markedAsNew 20pts + Volume/viewCount 15pts + Quality/viewsPerVideo 25pts
- Multiplicateurs : acceleration (lastValue/avg3firstDays) + spikeScore (avg2last - avg5first)
- Sparkline couleurs : rouge=spike >5x, vert=forte, bleu=normal, gris=obsolète

---

## 9. SLICES DE DÉVELOPPEMENT

1. **Fondations** : SQL auto, onboarding 4 écrans, settings, layout, HelpButton, Hub NANAKIA
2. **Radar** : 3 onglets + Sound Radar + enrichissement profils + compteur crédits
3. **Vidéos + Analyse** : liste scorée + keep/discard + analyse Gemini + rapport MD + OpenRouter
4. **Clone** : 3 modes + audio + génération clips + assemblage + prompts copiables
5. **Publication** : UploadPost + tips + programmation

---

## 10. RÈGLES DE DÉVELOPPEMENT

1. React + Tailwind avec les tokens du config section 3
2. Composants modulaires : 1 écran = 1 composant, sections = sous-composants
3. Supabase client via @supabase/supabase-js
4. État : React hooks (useState, useEffect, useContext). Pas de Redux.
5. API calls : wrapper fetch avec gestion d'erreur systématique
6. Desktop-first (mobile secondaire)
7. No-Line Rule : JAMAIS de bordures 1px
8. Icônes : Lucide React (20px, 1.5 stroke)
9. Fonts : Google Fonts — Montserrat 900, Inter 400/500/600
10. Pas de système de compte : pas d'auth, pas de profil
