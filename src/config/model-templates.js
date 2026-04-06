/**
 * MODEL TEMPLATES — Importateur de Buzz
 * 
 * Adapte les prompts canoniques (générés par Gemini) aux contraintes
 * spécifiques de chaque modèle I2V disponible via KIE.ai.
 * 
 * Usage côté frontend :
 *   import { adaptPromptForModel } from './model-templates'
 *   const adapted = adaptPromptForModel(canonicalPrompt, negativePrompt, referenceImages, 'seedance_1_5_pro')
 */

export const MODEL_CONFIGS = {
  seedance_1_5_pro: {
    id: 'seedance_1_5_pro',
    label: 'Seedance 1.5 Pro',
    badge: '💰 Meilleur rapport qualité/prix',
    cost_per_clip_usd: 0.10,
    max_reference_images: 2,
    supports_audio: false,
    supports_first_last_frame: false,
    supports_video_ref: false,
    max_prompt_words: 200,
    // Negative prompt additions specific to this model
    negative_prompt_suffix: 'watermark, logo, text overlay, subtitle burn-in',
    // What to strip from canonical prompt for this model
    prompt_adaptations: {
      remove_audio_references: true,
      simplify_camera_movement: false,
      max_characters_described: 2,
    },
    notes_fr: 'Recommandé pour la majorité des cas. Limité à 2 images de référence — prioriser character_ref + first_frame.',
  },

  seedance_2_0: {
    id: 'seedance_2_0',
    label: 'Seedance 2.0',
    badge: '🎬 Ultra qualité',
    cost_per_clip_usd: 0.90,
    max_reference_images: 9,
    supports_audio: false,
    supports_first_last_frame: true,
    supports_video_ref: true,
    max_prompt_words: 300,
    negative_prompt_suffix: 'watermark, overexposed highlights, crushed blacks',
    prompt_adaptations: {
      remove_audio_references: true,
      simplify_camera_movement: false,
      max_characters_described: 5,
      // Seedance 2.0 specific: can specify first AND last frame
      add_first_last_frame_instruction: true,
    },
    notes_fr: 'Supporte first/last frame pour une continuité parfaite entre clips. Jusqu\'à 9 images de référence. Utiliser pour les plans critiques (hook, climax).',
  },

  seedance_2_0_fast: {
    id: 'seedance_2_0_fast',
    label: 'Seedance 2.0 Fast',
    badge: '⚡ Rapide + qualité',
    cost_per_clip_usd: 0.83,
    max_reference_images: 9,
    supports_audio: false,
    supports_first_last_frame: true,
    supports_video_ref: true,
    max_prompt_words: 300,
    negative_prompt_suffix: 'watermark, overexposed highlights, crushed blacks',
    prompt_adaptations: {
      remove_audio_references: true,
      simplify_camera_movement: false,
      max_characters_described: 5,
      add_first_last_frame_instruction: true,
    },
    notes_fr: 'Version rapide de Seedance 2.0. Même qualité, génération plus rapide. Légèrement moins cher.',
  },

  kling_3_0: {
    id: 'kling_3_0',
    label: 'Kling 3.0',
    badge: '🎯 Consistency native',
    cost_per_clip_usd: 0.60,
    max_reference_images: 5,
    supports_audio: false,
    supports_first_last_frame: false,
    supports_video_ref: false,
    max_prompt_words: 250,
    negative_prompt_suffix: 'blurry background, shallow depth of field artifacts, face morphing',
    prompt_adaptations: {
      remove_audio_references: true,
      simplify_camera_movement: false,
      max_characters_described: 4,
      // Kling excels at character consistency — emphasize character refs
      prioritize_character_refs: true,
    },
    notes_fr: 'Excellente consistency des personnages entre les plans. Idéal pour les vidéos avec un personnage récurrent. 4-5 photos de référence.',
  },

  grok_imagine: {
    id: 'grok_imagine',
    label: 'Grok Imagine',
    badge: '🔊 Audio natif',
    cost_per_clip_usd: 0.10,
    max_reference_images: 7,
    supports_audio: true,
    supports_first_last_frame: false,
    supports_video_ref: false,
    max_prompt_words: 200,
    negative_prompt_suffix: 'muffled audio, echo, audio desync, lip sync mismatch',
    prompt_adaptations: {
      remove_audio_references: false, // Grok USES audio direction
      simplify_camera_movement: true, // Grok less precise on camera
      max_characters_described: 3,
      // Grok-specific: append audio direction to main prompt
      integrate_audio_in_prompt: true,
    },
    notes_fr: 'Seul modèle avec audio natif (dialogue + musique + SFX intégrés). Idéal pour les talking heads et les vidéos avec voix. Jusqu\'à 7 images de référence.',
  },
};


/**
 * Adapte un prompt canonique aux contraintes d'un modèle spécifique.
 * 
 * @param {string} canonicalPrompt - Le prompt I2V canonique (8 layers, English)
 * @param {string} movementOnlyPrompt - Le prompt movement-only
 * @param {string} negativePrompt - Le negative prompt de base
 * @param {string} audioDirection - La direction audio du clip
 * @param {Array} referenceImages - Les images de référence demandées
 * @param {string} modelId - ID du modèle cible
 * @returns {Object} Prompt adapté avec toutes les infos pour ce modèle
 */
export function adaptPromptForModel(
  canonicalPrompt,
  movementOnlyPrompt,
  negativePrompt,
  audioDirection,
  referenceImages,
  modelId
) {
  const config = MODEL_CONFIGS[modelId];
  if (!config) {
    throw new Error(`Unknown model: ${modelId}`);
  }

  // 1. Filter reference images by model capacity
  const filteredImages = filterReferenceImages(referenceImages, config);

  // 2. Adapt the main prompt
  let adaptedPrompt = canonicalPrompt;

  // Remove audio references if model doesn't support audio
  if (config.prompt_adaptations.remove_audio_references) {
    adaptedPrompt = removeAudioReferences(adaptedPrompt);
  }

  // Integrate audio direction into prompt for Grok
  if (config.prompt_adaptations.integrate_audio_in_prompt && audioDirection) {
    adaptedPrompt += `\n\nAudio: ${audioDirection}`;
  }

  // Add first/last frame instruction for Seedance 2.0
  if (config.prompt_adaptations.add_first_last_frame_instruction) {
    const hasFirstFrame = filteredImages.some(img => img.image_role === 'first_frame');
    const hasLastFrame = filteredImages.some(img => img.image_role === 'last_frame');
    if (hasFirstFrame && hasLastFrame) {
      adaptedPrompt += '\n\n[First frame and last frame are provided as reference — ensure smooth transition between them]';
    }
  }

  // Truncate if over word limit
  const words = adaptedPrompt.split(/\s+/);
  if (words.length > config.max_prompt_words) {
    adaptedPrompt = words.slice(0, config.max_prompt_words).join(' ') + '...';
  }

  // 3. Build negative prompt with model-specific suffix
  const fullNegativePrompt = `${negativePrompt}, ${config.negative_prompt_suffix}`;

  // 4. Adapt movement-only prompt (no changes needed per model currently)
  const adaptedMovementOnly = movementOnlyPrompt;

  return {
    model: config,
    prompt: adaptedPrompt,
    movement_only_prompt: adaptedMovementOnly,
    negative_prompt: fullNegativePrompt,
    audio_direction: config.supports_audio ? audioDirection : null,
    reference_images: filteredImages,
    warnings: generateWarnings(config, referenceImages, filteredImages),
  };
}


/**
 * Filtre et priorise les images de référence selon la capacité du modèle.
 */
function filterReferenceImages(images, config) {
  if (!images || images.length === 0) return [];

  // Priority order for image selection when we need to cut
  const priorityOrder = {
    critical: 0,
    recommended: 1,
    optional: 2,
  };

  const rolePriority = config.prompt_adaptations.prioritize_character_refs
    ? { first_frame: 0, character_ref: 1, scene_ref: 2, last_frame: 3, style_ref: 4 }
    : { first_frame: 0, scene_ref: 1, character_ref: 2, last_frame: 3, style_ref: 4 };

  // Sort by extraction_priority first, then by role priority
  const sorted = [...images].sort((a, b) => {
    const priorityDiff = (priorityOrder[a.extraction_priority] || 2) - (priorityOrder[b.extraction_priority] || 2);
    if (priorityDiff !== 0) return priorityDiff;
    return (rolePriority[a.image_role] || 5) - (rolePriority[b.image_role] || 5);
  });

  // Filter last_frame if model doesn't support it
  const filtered = config.supports_first_last_frame
    ? sorted
    : sorted.filter(img => img.image_role !== 'last_frame');

  // Limit to model capacity
  return filtered.slice(0, config.max_reference_images);
}


/**
 * Remove audio-related sentences from a prompt (for models that don't support audio).
 */
function removeAudioReferences(prompt) {
  return prompt
    .split(/[.!]\s+/)
    .filter(sentence => {
      const lower = sentence.toLowerCase();
      const audioTerms = ['audio', 'sound', 'music', 'voice', 'dialogue', 'sfx', 'soundtrack', 'beat', 'bpm'];
      // Keep sentence if it's not primarily about audio
      const audioWordCount = audioTerms.filter(term => lower.includes(term)).length;
      return audioWordCount < 2; // Only remove if 2+ audio terms (likely audio-focused sentence)
    })
    .join('. ')
    .trim();
}


/**
 * Generate warnings about what was adapted/lost for this model.
 */
function generateWarnings(config, originalImages, filteredImages) {
  const warnings = [];

  if (filteredImages.length < originalImages.length) {
    const dropped = originalImages.length - filteredImages.length;
    warnings.push({
      type: 'images_dropped',
      message_fr: `${dropped} image(s) de référence supprimée(s) — ${config.label} supporte max ${config.max_reference_images} images.`,
      severity: 'warning',
    });
  }

  if (!config.supports_audio) {
    warnings.push({
      type: 'no_audio',
      message_fr: `${config.label} ne supporte pas l'audio natif. L'audio devra être ajouté en post-production.`,
      severity: 'info',
    });
  }

  if (!config.supports_first_last_frame) {
    const hadLastFrame = originalImages.some(img => img.image_role === 'last_frame');
    if (hadLastFrame) {
      warnings.push({
        type: 'no_last_frame',
        message_fr: `${config.label} ne supporte pas le last frame. La continuité entre clips devra être gérée manuellement.`,
        severity: 'warning',
      });
    }
  }

  return warnings;
}


/**
 * Generate all model variants for a single clip's prompts.
 * Returns an object with all 5 model adaptations.
 */
export function generateAllModelVariants(clipPrompts) {
  const variants = {};

  for (const modelId of Object.keys(MODEL_CONFIGS)) {
    variants[modelId] = adaptPromptForModel(
      clipPrompts.i2v_prompt_canonical_en,
      clipPrompts.movement_only_prompt_en,
      clipPrompts.negative_prompt_en,
      clipPrompts.audio_direction_en,
      clipPrompts.reference_images,
      modelId
    );
  }

  return variants;
}
