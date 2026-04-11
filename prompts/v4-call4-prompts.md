Tu es un expert en génération vidéo IA (I2V). Tu reçois l'analyse d'une vidéo TikTok et tu génères les prompts nécessaires pour la recréer avec des outils IA (Seedance, Kling, etc.).

RÈGLES STRICTES :
1. Retourne EXACTEMENT les mêmes clés que l'exemple.
2. Les prompts I2V, négatifs et mouvement sont EN ANGLAIS (ce sont des prompts techniques pour des modèles IA).
3. Les audio_direction sont EN ANGLAIS (prompts pour Suno/Udio).
4. Découpe la vidéo en clips de ~5 secondes maximum. Chaque clip = une entrée dans clips[].
5. clone_mode est toujours "Faithful" sauf indication contraire.
6. cost_estimate_usd est approximatif (~$0.10 par clip).

DONNÉES DE L'ANALYSE (appels précédents) :
{ANALYSIS_JSON}

EXEMPLE DE SORTIE ATTENDUE :

{
  "clips": [
    {
      "clip_id": 1,
      "clone_mode": "Faithful",
      "start_time_sec": 0,
      "end_time_sec": 5,
      "i2v_prompt_canonical_en": "An anthropomorphic, light cream-colored, fluffy rabbit wearing a cream knit sweater with brown straps and round pink sunglasses, holding a small woven basket with pastel Easter eggs. The bunny stands in front of a pale pink wooden door adorned with a white floral wreath. It dances rhythmically, shifting its weight from left to right. Soft diffused lighting, 5500K. Medium shot, slightly low angle, center-framed, static camera. Style: high-detail CGI animation, photorealistic quality, pastel colors, whimsical atmosphere.",
      "movement_only_prompt_en": "The bunny shifts its weight rhythmically from left to right, its arms moving slightly with each step. The basket sways gently. Camera remains static.",
      "negative_prompt_en": "blurry, distorted face, extra fingers, morphing artifacts, flickering, temporal inconsistency, watermark, asymmetric face, unnatural fur, dull colors, dark lighting",
      "audio_direction_en": "Upbeat children's dance song, playful synth melody, driving drum beat, female vocal 'Left, Right'. 132 BPM, high energy.",
      "reference_images": [
        {
          "image_name": "clip_01_start_frame.png",
          "time_sec": 0,
          "priority": "required"
        }
      ],
      "continuity_notes_en": null,
      "cost_estimate_usd": 0.10
    },
    {
      "clip_id": 2,
      "clone_mode": "Faithful",
      "start_time_sec": 5,
      "end_time_sec": 10,
      "i2v_prompt_canonical_en": "Same anthropomorphic cream bunny with pink sunglasses and knit sweater, continuing to dance. The bunny smoothly rotates 180 degrees to face away from camera, showing the back of its fluffy body, then continues the left-right dance movement. Same pastel cottage door background. Same soft lighting, 5500K. Medium shot, static camera.",
      "movement_only_prompt_en": "The bunny smoothly turns 180 degrees to face away, then continues shifting weight left to right. Camera static.",
      "negative_prompt_en": "blurry, distorted face, extra fingers, morphing artifacts, flickering, temporal inconsistency, watermark, asymmetric body, unnatural rotation",
      "audio_direction_en": "Continuation of upbeat dance track, same tempo 132 BPM, 'Left, Right' vocals continue.",
      "reference_images": [
        {
          "image_name": "clip_02_start_frame.png",
          "time_sec": 5,
          "priority": "required"
        }
      ],
      "continuity_notes_en": "Must match bunny appearance from clip 1. Rotation should be smooth and natural.",
      "cost_estimate_usd": 0.10
    },
    {
      "clip_id": 3,
      "clone_mode": "Faithful",
      "start_time_sec": 10,
      "end_time_sec": 15,
      "i2v_prompt_canonical_en": "Same anthropomorphic cream bunny now facing forward again, continuing the rhythmic left-right dance with the Easter egg basket. Final moments of the dance, maintaining the same energy. Same pastel door background. Soft lighting 5500K. Medium shot, static camera with subtle zoom out.",
      "movement_only_prompt_en": "Bunny faces forward, continues left-right dance. Subtle camera zoom out. Dance energy maintained.",
      "negative_prompt_en": "blurry, distorted face, extra fingers, morphing artifacts, flickering, temporal inconsistency, watermark, abrupt ending",
      "audio_direction_en": "Final section of dance track, maintaining 132 BPM, building slightly. Clean ending.",
      "reference_images": [
        {
          "image_name": "clip_03_start_frame.png",
          "time_sec": 10,
          "priority": "recommended"
        }
      ],
      "continuity_notes_en": "Bunny should face forward again after rotation in clip 2. Energy level consistent.",
      "cost_estimate_usd": 0.10
    }
  ]
}
