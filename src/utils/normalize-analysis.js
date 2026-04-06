/**
 * Normalise les réponses Gemini vers une structure unique.
 *
 * Gemini retourne des structures différentes selon les analyses :
 * - Format A (direct) : { audio_design, character_analysis, visual_composition, ... }
 * - Format B (wrapped) : { tiktok_video_analysis: { audio_analysis, character_extraction, scene_analysis, ... } }
 *
 * Ce normalizer unwrap et mappe vers le format attendu par les composants.
 */

/**
 * Normalise l'objet analysis.
 */
export function normalizeAnalysis(raw) {
  if (!raw || typeof raw !== 'object') return raw

  // Unwrap si enveloppé sous tiktok_video_analysis
  let a = raw
  if (raw.tiktok_video_analysis && typeof raw.tiktok_video_analysis === 'object') {
    // Fusionner les clés top-level (video_id, confidence, duration_sec) avec le contenu unwrappé
    const { tiktok_video_analysis, ...topLevel } = raw
    a = { ...topLevel, ...tiktok_video_analysis }
    console.log('[Normalize] Unwrapped tiktok_video_analysis, clés:', Object.keys(a))
  }

  const out = { ...a }

  // ─── Durée ───
  if (!out.duration_sec && out.video_length_sec) out.duration_sec = out.video_length_sec

  // ─── Audio : audio_analysis → audio_design ───
  if (!out.audio_design && out.audio_analysis) {
    out.audio_design = out.audio_analysis
    delete out.audio_analysis
  }

  // ─── Personnages : character_extraction → character_analysis ───
  if (!out.character_analysis && out.character_extraction) {
    // character_extraction peut être un array direct ou un objet avec .characters
    const chars = Array.isArray(out.character_extraction)
      ? out.character_extraction
      : out.character_extraction?.characters || [out.character_extraction]
    out.character_analysis = { characters: chars, confidence: out.character_extraction?.confidence }
    delete out.character_extraction
  }

  // ─── Scènes : scene_analysis → visual_composition.scene_descriptions ───
  if (!out.visual_composition && out.scene_analysis) {
    const scenes = Array.isArray(out.scene_analysis)
      ? out.scene_analysis
      : out.scene_analysis?.scenes || [out.scene_analysis]
    out.visual_composition = {
      scene_descriptions: scenes,
      dominant_colors: out.scene_analysis?.dominant_colors || findFirstColors(scenes),
      lighting_kelvin_estimate: out.scene_analysis?.lighting_kelvin_estimate || findFirstKelvin(scenes),
      aesthetic_fr: out.scene_analysis?.aesthetic_fr,
      visual_style_fr: out.scene_analysis?.visual_style_fr,
      confidence: out.scene_analysis?.confidence,
    }
    delete out.scene_analysis
  }

  // ─── Montage : narrative_editing → editing_rhythm ───
  if (!out.editing_rhythm && out.narrative_editing) {
    out.editing_rhythm = out.narrative_editing
    delete out.narrative_editing
  }

  // ─── Shot breakdown : peut être top-level ou dans editing_rhythm ───
  if (out.shot_breakdown && !out.editing_rhythm?.shot_breakdown) {
    if (!out.editing_rhythm) out.editing_rhythm = {}
    if (Array.isArray(out.shot_breakdown)) {
      out.editing_rhythm.shot_breakdown = out.shot_breakdown
    } else if (out.shot_breakdown?.shots) {
      out.editing_rhythm.shot_breakdown = out.shot_breakdown.shots
      out.editing_rhythm.total_shots = out.shot_breakdown.total_shots
      out.editing_rhythm.avg_shot_duration_sec = out.shot_breakdown.avg_shot_duration_sec
    }
  }

  // ─── Narration : s'assurer que emotional_arc existe ───
  if (out.narrative_structure) {
    if (!out.narrative_structure.emotional_arc_fr && out.narrative_structure.emotional_arc_en) {
      out.narrative_structure.emotional_arc_fr = out.narrative_structure.emotional_arc_en
    }
    if (!out.narrative_structure.emotional_arc_fr && out.narrative_structure.narrative_arc_fr) {
      out.narrative_structure.emotional_arc_fr = out.narrative_structure.narrative_arc_fr
    }
  }
  // emotional_arc_fr/en peut être top-level
  if (!out.narrative_structure?.emotional_arc_fr) {
    const arc = out.emotional_arc_fr || out.emotional_arc_en || out.engagement_retention?.emotional_arc_fr || out.engagement_retention?.emotional_arc_en
    if (arc) {
      if (!out.narrative_structure) out.narrative_structure = {}
      out.narrative_structure.emotional_arc_fr = arc
    }
  }

  // Debug visual_composition
  console.log('[Normalize] visual_composition:', out.visual_composition ? 'présent' : 'ABSENT', '| scene_descriptions:', out.visual_composition?.scene_descriptions?.length || 0)

  // ─── Engagement : engagement_and_retention / engagement_triggers → engagement_retention ───
  if (!out.engagement_retention) {
    out.engagement_retention = out.engagement_and_retention || out.engagement_triggers || out.retention_and_engagement || null
    delete out.engagement_and_retention
    delete out.engagement_triggers
    delete out.retention_and_engagement
  }

  // ─── Text overlay : text_and_typography → text_overlay ───
  if (!out.text_overlay && out.text_and_typography) {
    out.text_overlay = out.text_and_typography
    delete out.text_and_typography
  }

  // ─── Creator intent : préférer FR sur EN ───
  if (!out.creator_intent_fr && out.creator_intent_en) {
    out.creator_intent_fr = out.creator_intent_en
  }

  console.log('[Normalize] Résultat final, clés:', Object.keys(out))
  return out
}

/**
 * Normalise l'objet cloning.
 */
export function normalizeCloning(raw) {
  if (!raw || typeof raw !== 'object') return raw

  const out = { ...raw }

  // cloning_prompts → clips (les composants acceptent les deux mais harmonisons)
  if (out.cloning_prompts && !out.clips) {
    out.clips = out.cloning_prompts.map(normalizeClip)
    // Garder cloning_prompts aussi pour compatibilité
  }
  if (out.clips && !out.cloning_prompts) {
    out.cloning_prompts = out.clips.map(normalizeClip)
  }

  return out
}

function normalizeClip(clip) {
  if (!clip) return clip
  const c = { ...clip }
  // Harmoniser les timecodes
  if (c.start_time_sec !== undefined && c.start_sec === undefined) c.start_sec = c.start_time_sec
  if (c.end_time_sec !== undefined && c.end_sec === undefined) c.end_sec = c.end_time_sec
  if (c.start_sec !== undefined && c.start_time_sec === undefined) c.start_time_sec = c.start_sec
  if (c.end_sec !== undefined && c.end_time_sec === undefined) c.end_time_sec = c.end_sec
  // clip_id fallback
  if (!c.clip_id && c.shot_number) c.clip_id = `clip_${String(c.shot_number).padStart(2, '0')}`
  return c
}

// ─── Helpers ───

function findFirstColors(scenes) {
  if (!Array.isArray(scenes)) return null
  for (const s of scenes) {
    if (s.dominant_colors?.length > 0) return s.dominant_colors
  }
  return null
}

function findFirstKelvin(scenes) {
  if (!Array.isArray(scenes)) return null
  for (const s of scenes) {
    if (s.lighting_kelvin_estimate) return s.lighting_kelvin_estimate
  }
  return null
}
