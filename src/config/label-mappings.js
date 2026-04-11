/**
 * LABEL MAPPINGS — Importateur de Buzz
 *
 * Mapping JSON snake_case → labels FR lisibles + icônes
 * pour le rapport d'analyse premium.
 *
 * Usage :
 *   import { getLabel, getIcon, getSectionConfig } from './label-mappings'
 *   getLabel('audio_design')  → 'Design Audio'
 *   getIcon('audio_design')   → '🎵'
 */

// ─── Sections principales (analysis.*) ───
// Ordre : 1-5 = composants dédiés (ViralityScore, TensionArc, Audio, Visual, Characters)
// 6+ = sections dynamiques dans cet ordre de lecture
const SECTIONS = {
  // Composants dédiés (rendus en JSX, pas en dynamique)
  audio_design:          { label: 'Design Audio',                icon: '🎵', order: 3 },
  visual_composition:    { label: 'Composition Visuelle',        icon: '🎨', order: 4 },
  character_analysis:    { label: 'Personnages (Character DNA)', icon: '🤖', order: 5 },
  // Sections dynamiques (ordre de lecture dans le rapport)
  editing_rhythm:        { label: 'Rythme & Montage',            icon: '✂️', order: 6 },
  narrative_structure:   { label: 'Structure Narrative',         icon: '📖', order: 7 },
  text_overlay:          { label: 'Texte & Typographie',         icon: '✏️', order: 8 },
  engagement_retention:  { label: 'Engagement & Rétention',      icon: '📊', order: 9 },
  clone_strategy:        { label: 'Stratégie de Recréation',     icon: '🎯', order: 11 },

  // Clés alternatives (ancien format / variantes Gemini)
  overview:              { label: 'Vue d\'ensemble',             icon: '📋', order: 1 },
  video_overview:        { label: 'Vue d\'ensemble',             icon: '📋', order: 1 },
  hook_analysis:         { label: 'Analyse du Hook',             icon: '⚡', order: 1 },
  hook:                  { label: 'Analyse du Hook',             icon: '⚡', order: 1 },
  characters:            { label: 'Personnages',                 icon: '🤖', order: 5 },
  character_bible:       { label: 'Personnages',                 icon: '🤖', order: 5 },
  scenes:                { label: 'Scènes',                      icon: '🎬', order: 4 },
  scene_breakdown:       { label: 'Découpage des scènes',        icon: '🎬', order: 4 },
  shot_breakdown:        { label: 'Plans',                       icon: '📷', order: 6 },
  shots:                 { label: 'Plans',                       icon: '📷', order: 6 },
  shot_list:             { label: 'Plans',                       icon: '📷', order: 6 },
  audio_direction:       { label: 'Direction Audio',             icon: '🎵', order: 3 },
  audio_analysis:        { label: 'Audio',                       icon: '🎵', order: 3 },
  rhythm_editing:        { label: 'Rythme & Montage',            icon: '✂️', order: 6 },
  retention_mechanics:   { label: 'Rétention',                   icon: '📊', order: 9 },
  retention:             { label: 'Rétention',                   icon: '📊', order: 9 },
  engagement_levers:     { label: 'Engagement',                  icon: '💬', order: 9 },
  engagement_drivers:    { label: 'Engagement',                  icon: '💬', order: 9 },
  cloning_strategy:      { label: 'Stratégie de Recréation',     icon: '🎯', order: 11 },
  quality_uncertainties: { label: 'Qualité & Incertitudes',      icon: '🔍', order: 10 },
  quality:               { label: 'Qualité & Incertitudes',      icon: '🔍', order: 10 },
  creator_intent:        { label: 'Intention du Créateur',        icon: '💡', order: 12 },
  creator_intent_en:     { label: 'Intention du Créateur (EN)',   icon: '💡', order: 12 },
  creator_intent_fr:     { label: 'Intention du Créateur',        icon: '💡', order: 12 },
  brand_adaptation:      { label: 'Adaptation Marque',           icon: '🏷️', order: 11 },
}

// ─── Champs internes (analysis.section.field) ───
const FIELDS = {
  // Audio
  audio_type:              { label: 'Type audio' },
  bpm_estimate:            { label: 'BPM estimé' },
  bpm_confidence:          { label: 'Confiance BPM' },
  music_mood_fr:           { label: 'Ambiance musicale' },
  music_genre_fr:          { label: 'Genre musical' },
  suno_prompt_en:          { label: 'Prompt Suno' },
  udio_prompt_en:          { label: 'Prompt Udio' },
  is_copyrighted_likely:   { label: 'Risque copyright' },
  audio_presence:          { label: 'Audio présent' },

  // Personnages
  character_id:            { label: 'ID personnage' },
  character_dna_en:        { label: 'ADN du personnage (Character DNA)' },
  best_frame_sec_estimate: { label: 'Meilleure frame (sec)' },
  frame_search_window_sec: { label: 'Fenêtre de recherche' },
  extraction_confidence:   { label: 'Confiance extraction' },

  // Personnages — apparitions
  action_fr:               { label: 'Action' },
  action_en:               { label: 'Action (EN)' },
  outfit_fr:               { label: 'Tenue / Costume' },
  outfit_en:               { label: 'Tenue (EN)' },
  start_time_sec:          { label: 'Début (sec)' },
  end_time_sec:            { label: 'Fin (sec)' },
  start_sec:               { label: 'Début (sec)' },
  end_sec:                 { label: 'Fin (sec)' },

  // Composition visuelle
  aesthetic_fr:            { label: 'Esthétique' },
  visual_style_fr:         { label: 'Style visuel' },
  dominant_colors:         { label: 'Couleurs dominantes' },
  lighting_kelvin_estimate:{ label: 'Température lumière (Kelvin)' },
  background_description_fr:{ label: 'Décor / Arrière-plan' },
  number_of_scenes:        { label: 'Nombre de scènes' },

  // Scènes
  description_fr:          { label: 'Description' },
  camera_position_fr:      { label: 'Position caméra' },
  camera_position_en:      { label: 'Position caméra' },
  location_description_en: { label: 'Description du lieu' },
  lighting_description_en: { label: 'Éclairage' },
  mood_fr:                 { label: 'Ambiance' },
  mood_en:                 { label: 'Ambiance' },
  label_fr:                { label: 'Nom de la scène' },
  scene_id:                { label: 'ID scène' },
  location_type_en:        { label: 'Type de lieu' },

  // Montage
  shot_count:              { label: 'Nombre de plans' },
  total_shots:             { label: 'Nombre de plans' },
  editing_pace_fr:         { label: 'Rythme de montage' },
  transitions_fr:          { label: 'Transitions' },
  visual_effects_fr:       { label: 'Effets visuels' },
  framing_en:              { label: 'Cadrage' },
  movement_en:             { label: 'Mouvement caméra' },
  camera_movement_en:      { label: 'Mouvement caméra' },
  duration_sec:            { label: 'Durée (sec)' },
  avg_shot_duration_sec:   { label: 'Durée moyenne plan (sec)' },
  pacing_fr:               { label: 'Rythme' },
  cuts_per_minute:         { label: 'Cuts par minute' },
  editing_style_en:        { label: 'Style de montage' },
  sync_audio_visual:       { label: 'Sync audio/visuel' },

  // Narration
  narrative_arc_fr:        { label: 'Arc narratif' },
  emotional_arc_fr:        { label: 'Arc émotionnel' },
  storytelling_elements_fr:{ label: 'Éléments de storytelling' },
  skeleton_abstract_fr:    { label: 'Formule narrative' },
  skeleton_abstract_en:    { label: 'Formule narrative (EN)' },
  tension_curve_fr:        { label: 'Courbe de tension' },
  loop_potential:          { label: 'Potentiel de loop' },
  narrative_model:         { label: 'Modèle narratif' },
  payoff_type:             { label: 'Type de payoff' },

  // Texte overlay
  visible_text_fr:         { label: 'Texte visible' },
  font_style_fr:           { label: 'Style typographique' },
  text_location_fr:        { label: 'Position du texte' },
  text_content:            { label: 'Contenu du texte' },
  style_en:                { label: 'Style' },
  purpose_fr:              { label: 'Objectif du texte' },

  // Stratégie
  copy_this_fr:            { label: '✅ À reproduire' },
  avoid_this_fr:           { label: '❌ À éviter' },
  ecommerce_adaptations:   { label: '🛒 Adaptations e-commerce' },

  // Engagement / Rétention
  hook_score:              { label: 'Score du Hook' },
  hook_type:               { label: 'Type de hook' },
  hook_mechanic_fr:        { label: 'Mécanisme du hook' },
  scroll_stop_element_fr:  { label: 'Élément scroll-stop' },
  retention_score:         { label: 'Score de rétention' },
  engagement_score:        { label: 'Score d\'engagement' },
  rewatch_triggers_fr:     { label: 'Déclencheurs de revisionnage' },
  comment_drivers_fr:      { label: 'Déclencheurs commentaires' },
  share_drivers_fr:        { label: 'Déclencheurs partages' },
  save_drivers_fr:         { label: 'Déclencheurs saves' },

  // Hook
  hook_start_sec:          { label: 'Début du hook (sec)' },
  hook_end_sec:            { label: 'Fin du hook (sec)' },
  hook_description_fr:     { label: 'Description du hook' },
  scroll_stop_elements_fr: { label: 'Éléments scroll-stop' },

  // Engagement/Rétention
  estimated_completion_rate: { label: 'Taux de complétion estimé' },
  rewatch_potential_fr:    { label: 'Potentiel de re-visionnage' },
  retention_drivers_fr:    { label: 'Moteurs de rétention' },
  engagement_triggers_fr:  { label: 'Déclencheurs d\'engagement' },

  // Montage
  editing_pace_fr:         { label: 'Rythme de montage' },
  shot_id:                 { label: 'Plan n°' },
  framing_fr:              { label: 'Cadrage' },
  movement_fr:             { label: 'Mouvement caméra' },
  camera_movement_fr:      { label: 'Mouvement caméra' },
  camera_position_fr:      { label: 'Position caméra' },

  // Narration
  creator_intent_fr:       { label: 'Intention du créateur' },
  storytelling_elements_fr:{ label: 'Éléments de storytelling' },

  // Visuels
  aesthetic_fr:            { label: 'Esthétique' },
  number_of_scenes:        { label: 'Nombre de scènes' },
  scene_id:                { label: 'Scène n°' },
  appearance_id:           { label: 'Apparence n°' },
  scene_id_ref:            { label: 'Scène associée' },

  // Audio
  voice_over_present:      { label: 'Voix off présente' },
  voice_over_text:         { label: 'Texte voix off' },
  voice_over_language:     { label: 'Langue voix off' },
  sound_effects_present:   { label: 'Effets sonores' },
  text_animation_fr:       { label: 'Animation du texte' },

  // Qualité
  overall_analysis_confidence: { label: 'Confiance globale' },
  video_quality_assessment:    { label: 'Qualité vidéo source' },
  limitations_fr:              { label: 'Limitations' },

  // Prompts de recréation (cloning.clips[])
  clip_id:                 { label: 'ID du clip' },
  clone_mode:              { label: 'Mode de recréation' },
  i2v_prompt_canonical_en: { label: 'Prompt principal I2V' },
  movement_only_prompt_en: { label: 'Prompt mouvement seul' },
  negative_prompt_en:      { label: 'Prompt négatif' },
  audio_direction_en:      { label: 'Direction audio' },
  reference_images:        { label: 'Images de référence' },
  cost_estimate_usd:       { label: 'Coût estimé ($)' },
  continuity_notes_en:     { label: 'Notes de continuité' },
  prompt_confidence:       { label: 'Confiance du prompt' },

  // Méta
  confidence:              { label: 'Confiance' },
  title_fr:                { label: 'Titre' },
  summary_fr:              { label: 'Résumé' },
  summary_en:              { label: 'Résumé (EN)' },
  dominant_engine_fr:      { label: 'Moteur dominant' },
  dominant_engine_en:      { label: 'Moteur dominant (EN)' },
  video_type:              { label: 'Type de vidéo' },
  estimated_production_level: { label: 'Niveau de production' },
  recommended_clone_model: { label: 'Modèle recommandé' },
  audio_strategy:          { label: 'Stratégie audio' },
  role_fr:                 { label: 'Rôle' },
  appearance_en:           { label: 'Apparence' },
  voice_type_fr:           { label: 'Type de voix' },
  tone_fr:                 { label: 'Tonalité' },
  transcript_excerpt:      { label: 'Extrait transcription' },
  tts_direction_en:        { label: 'Direction TTS' },
  genre_en:                { label: 'Genre' },
  instruments_en:          { label: 'Instruments' },
  energy_curve_fr:         { label: 'Courbe d\'énergie' },
  is_trending_sound:       { label: 'Son tendance' },
  is_original_sound:       { label: 'Son original' },
  difficulty:              { label: 'Difficulté' },
  description_fr:          { label: 'Description' },
}

// ─── Clés métadonnées (pas des sections — ne pas afficher en section) ───
export const META_KEYS = [
  'video_id', 'analysis_date', 'video_length_sec',
  'number_of_scenes', 'number_of_shots',
  'sections_requiring_human_review',
  'editing_rhythm_confidence', 'duration_sec',
  'confidence',
  'video_metadata', 'tiktok_video_analysis',
  'content_type', 'description_fr', 'description_en', // déjà dans Autopsie
]

// ─── Clés rendues par composant dédié OU routées vers un autre onglet ───
export const RENDERED_KEYS = [
  // Composants dédiés (onglet Rapport Technique)
  'hook_analysis',
  'character_analysis', 'characters', 'character_bible',
  'visual_composition', 'scenes', 'scene_breakdown',
  'dominant_colors', 'lighting_kelvin_estimate',
  'audio_design', 'audio_direction', 'audio_analysis',
  'narrative_structure',
  // Routées vers l'onglet Autopsie du Buzz
  'engagement_retention',
  'clone_strategy', 'cloning_strategy',
  'target_audience', 'marketing_strategy', 'virality_potential',
  'platform_suitability',
  // Créateur → Autopsie
  'creator_intent_fr', 'creator_intent_en', 'creator_intent',
]

/**
 * Filtre les clés EN quand la version FR existe dans un objet.
 * Retourne les entries filtrées.
 */
export function filterDuplicateEnFr(entries) {
  const keys = entries.map(([k]) => k)
  return entries.filter(([key]) => {
    // Si c'est une clé _en, vérifier si la version _fr existe
    if (key.endsWith('_en')) {
      const frKey = key.replace(/_en$/, '_fr')
      if (keys.includes(frKey)) return false // FR existe → skip EN
    }
    return true
  })
}

// ─── Fonctions d'accès ───

export function getLabel(key) {
  return FIELDS[key]?.label || SECTIONS[key]?.label || key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).replace(/ (Fr|En)$/, '')
}

export function getIcon(key) {
  return SECTIONS[key]?.icon || ''
}

export function getSectionConfig(key) {
  return SECTIONS[key] || { label: getLabel(key), icon: '', order: 99 }
}

export function getSectionOrder(key) {
  return SECTIONS[key]?.order || 99
}

/**
 * Préfère la version _fr d'une valeur si disponible.
 * Ex: si l'objet a creator_intent_fr ET creator_intent_en, retourne _fr.
 */
export function preferFr(obj, baseKey) {
  if (!obj) return null
  if (obj[`${baseKey}_fr`] !== undefined) return obj[`${baseKey}_fr`]
  if (obj[baseKey] !== undefined) return obj[baseKey]
  if (obj[`${baseKey}_en`] !== undefined) return obj[`${baseKey}_en`]
  return null
}

export default { SECTIONS, FIELDS, META_KEYS, getLabel, getIcon, getSectionConfig, getSectionOrder, preferFr }
