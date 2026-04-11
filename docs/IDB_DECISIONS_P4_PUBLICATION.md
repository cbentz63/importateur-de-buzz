# DÉCISION — P4 Publication TikTok + Tips contextuels

Date : 3 avril 2026

## PUBLICATION = TIKTOK UNIQUEMENT (V1)
Multi-plateforme (Instagram, YouTube, etc.) sera une formation séparée.

## CAPACITÉS UPLOADPOST / API TIKTOK
Ce qu'on peut faire via API :
- Caption avec #hashtags
- Vignette : video_cover_timestamp_ms (frame précise comme couverture)
- Programmation : scheduled_date (date + heure)
- Confidentialité : public, amis, privé
- Engagement : commentaires, duets, stitch (activer/désactiver)
- Label IA : isAIGenerated (déclarer contenu IA)

Ce qu'on NE PEUT PAS faire via API :
- Taguer un son/musique spécifique — bibliothèque de sons = exclusivité in-app TikTok
- auto_add_music existe mais ajoute une musique recommandée automatiquement, PAS un son choisi

## SOLUTION POUR LE SON TRENDING
L'audio de la trend est embarqué dans le fichier MP4 (via fal.ai merge au moment du clone).
Quand UploadPost envoie le MP4 à TikTok, TikTok détecte le son via fingerprinting audio.
Si la détection échoue → l'apprenant tague manuellement dans l'app TikTok.
L'app affiche un TIPS contextuel pour rappeler cette étape.

## ÉCRAN PUBLICATION
- Preview vidéo
- Tips contextuel intelligent (musique, IA, hashtags, durée)
- Description pré-remplie avec hashtags de la source
- Slider vignette (choix de la frame de couverture)
- Programmation : maintenant ou date/heure
- Options : label IA (recommandé coché), commentaires, duets, stitchs
- Boutons : Télécharger MP4 / Publier sur TikTok

## SYSTÈME DE TIPS CONTEXTUELS
Même composant HelpButton que dans le reste de l'app, mais en mode proactif.
Les tips s'affichent en fonction du contexte :
- Audio original conservé → rappel tag musique in-app
- Label IA pas coché → warning détection TikTok
- Vidéo > 60s → info Creator Rewards Program
- Pas de hashtags → rappel SEO
- Lien vers vidéo Vimeo d'aide pour chaque tips

## FLOW COMPLET APP — VUE FINALE

RADAR (3 entrées)
├── Hashtags trending → Trend Score + sparklines
├── Recherche mots-clés → vidéos scorées
└── Import URL → contexte hashtag + vidéo
         ↓
ÉCRAN VIDÉOS
├── Tableau vidéos : Priority Score + métriques
├── Sound Radar : sons détectés
├── [Analyser] → Rapport marketing (Gemini/OpenRouter)
└── [Cloner] → Écran de clonage
         ↓
ÉCRAN CLONE
├── Mode : Fidèle / Intelligent / Marque
├── Audio : ☐ Conserver l'audio original TikTok
├── Langue + recommandations créatives + photo produit
├── Modèle IA : Seedance 1.5 Pro / Kling 3.0 / Grok
└── [Lancer le clonage]
         ↓
RÉSULTAT CLONE
├── Preview vidéo + prompts séquentiels
├── Régénération clip individuel
└── [Télécharger MP4] ou [Publier]
         ↓
PUBLICATION TIKTOK
├── Description + hashtags (pré-remplis)
├── Vignette (slider frame)
├── Programmation (maintenant / date-heure)
├── Options (IA, commentaires, duets, stitchs)
├── Tips contextuels (musique, IA, SEO)
└── [Publier sur TikTok]
