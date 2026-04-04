# DÉCISIONS SESSION 3 AVRIL 2026 — Analyse, Clone, Audio

## 1. DEUX ANALYSES GEMINI DISTINCTES

### Analyse marketing (Rapport — optionnel)
- Déclenchée par le bouton "Analyser" sur une vidéo
- Gemini Flash 2.5 par défaut (gratuit, 500 req/jour)
- Option OpenRouter pour analyse plus poussée avec Claude/GPT (clé API optionnelle dans Settings)
- Produit : rapport 12 sections JSON + résumé "Autopsie du Buzz" en français
- Téléchargeable en MD/TXT
- Réutilisable dans un Gem Gemini ou GPT custom
- N'EST PAS obligatoire avant le clone

### Analyse technique (Clone — automatique)
- Déclenchée automatiquement quand l'apprenant clique "Lancer le clonage"
- Toujours Gemini Flash 2.5
- Prompt 2 enrichi avec techniques 2026 : Character DNA, 8 couches de contrôle
- Produit : characters, scenes, clip_plan avec ai_video_prompt par séquence de 5-6s
- Règles : max 6s par clip, 8-12 clips pour ~48s, max 7 refs images combinées

## 2. LES 3 MODES DE CLONAGE

### Mode 1 — Clone fidèle
- Reproduit quasi identique, seule modif = traduction langue
- Entrée : langue cible uniquement

### Mode 2 — Clone intelligent
- Même structure, contenu créatif différent
- Entrée : langue cible + descriptif créatif libre
- Prompts séquentiels = livrable principal (copiables, téléchargeables)

### Mode 3 — Adaptation marque
- Même mécanique virale, au service du produit
- Entrée : langue cible + photo produit + description produit

## 3. GESTION AUDIO — SÉPARATION PISTE AUDIO / PISTE VIDÉO

### Interface simplifiée
☐ Conserver l'audio original de la vidéo TikTok (musique, voix off, sons)
Si décoché : l'IA génère l'audio des clips

### Disponible pour les 3 modes
- Clone fidèle + audio original → copie quasi parfaite
- Clone intelligent + audio original → nouveaux visuels MAIS musique de la trend conservée
- Adaptation marque + audio original → visuels marque MAIS musique de la trend conservée
- N'importe quel mode sans audio → audio IA généré

### Pourquoi garder l'audio est important
Quand le Sound Radar détecte une trend musicale, garder l'audio original permet à la vidéo clonée d'être associée au même son dans l'algo TikTok. Changer la musique = perdre le boost algorithmique.

## 4. MODÈLES IA DISPONIBLES (V1 — KIE.ai)

| Modèle | Coût/clip | Images ref max | Consistency |
|---|---|---|---|
| Seedance 1.5 Pro (recommandé) | ~$0.10 | 2 images | Bonne |
| Kling 3.0 | ~$0.60 | 5 images | Très bonne |
| Grok Imagine | ~$0.10 | 7 images | Correcte |

Nouveaux modèles ajoutés quand disponibles sur KIE.ai.

## 5. PIPELINE TECHNIQUE DU CLONE

Étape A — Analyse technique Gemini (~30s)
Étape B — Extraction frames via Cloudinary (~10s)
Étape C — Génération clips via KIE.ai (~2-5min)
Étape D — Assemblage via fal.ai (~30s) + merge audio si coché
Étape E — Résultat : preview + téléchargement + prompts copiables

## 6. TECHNIQUES DE PROMPTING 2026

### 8 couches de contrôle
1. Sujet/Scène
2. Arc émotionnel
3. Optique (focale exacte, profondeur de champ)
4. Mouvement caméra (vecteurs précis)
5. Éclairage (températures Kelvin)
6. Style/Look
7. Audio/Mood
8. Ancres de continuité

### Character DNA
Bloc texte hyper-spécifique par personnage, copié dans chaque prompt.

### I2V : ne pas re-décrire l'image
Prompt = mouvement uniquement quand on part d'une frame extraite.

### Negative prompts systématiques
"No face morphing, stable wardrobe, no texture drift"

## 7. FLOW COMPLET DE L'APP

RADAR (3 entrées) → ÉCRAN VIDÉOS (Priority Score + Sound Radar + Analyser/Cloner) → ÉCRAN CLONE (mode + audio + langue + recommandations + modèle) → RÉSULTAT (vidéo + prompts + régénération clip)

## 8. PROCHAINES ÉTAPES
- Schéma SQL Supabase complet
- Maquettes Stitch
- P4 Publication (UploadPost)
- Prompts V3 et Prompt 2 optimisés 2026
