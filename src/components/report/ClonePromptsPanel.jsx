import { useState } from 'react'
import { Copy, Check, XCircle } from 'lucide-react'
import { useCopyToClipboard } from './CopyToast'
import { MODEL_CONFIGS, adaptPromptForModel } from '../../config/model-templates'

/**
 * ClonePromptsPanel — Onglet complet "Prompts de recréation"
 *
 * Props :
 *   cloning : objet { clips[], brand_adaptation, export_metadata }
 */

const MODEL_KEYS = Object.keys(MODEL_CONFIGS)

function PromptBlock({ icon, label, text }) {
  const { copy, toast } = useCopyToClipboard()
  if (!text) return null
  return (
    <div className="bg-rp-bg rounded-xl p-4 border border-rp-border relative">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider flex items-center gap-1.5">
          <span>{icon}</span> {label}
        </p>
        <button
          onClick={() => copy(text, `${label} copié !`)}
          className="text-rp-muted hover:text-rp-accent transition-colors"
          title={`Copier ${label}`}
        >
          <Copy size={14} />
        </button>
      </div>
      <pre className="font-rp-mono text-sm text-rp-text2 whitespace-pre-wrap break-words leading-relaxed">{text}</pre>
      {toast}
    </div>
  )
}

function ModelVariantTabs({ clip }) {
  const [activeModel, setActiveModel] = useState(MODEL_KEYS[0])
  const { copy, toast } = useCopyToClipboard()

  // Adapter le prompt pour le modèle sélectionné
  let adapted = null
  let warnings = []
  try {
    adapted = adaptPromptForModel(
      clip.i2v_prompt_canonical_en || '',
      clip.movement_only_prompt_en || '',
      clip.negative_prompt_en || '',
      clip.audio_direction_en || '',
      clip.reference_images || [],
      activeModel
    )
    warnings = adapted.warnings || []
  } catch {
    // adaptPromptForModel peut échouer si le clip n'a pas les bons champs
  }

  return (
    <div className="mt-4">
      <div className="flex items-center gap-1 border-b border-rp-border mb-3 overflow-x-auto">
        <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mr-2 shrink-0">Variantes</p>
        {MODEL_KEYS.map(key => (
          <button
            key={key}
            onClick={() => setActiveModel(key)}
            className={`px-3 py-1.5 text-xs font-rp font-medium whitespace-nowrap transition-colors ${
              activeModel === key
                ? 'text-rp-accent border-b-2 border-rp-accent'
                : 'text-rp-muted hover:text-rp-text2'
            }`}
          >
            {MODEL_CONFIGS[key].label}
          </button>
        ))}
      </div>

      {adapted && (
        <div className="space-y-2">
          {adapted.prompt && (
            <div className="bg-rp-bg rounded-xl p-4 border border-rp-border relative">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[10px] font-rp text-rp-muted">
                  {MODEL_CONFIGS[activeModel].label} — max {MODEL_CONFIGS[activeModel].max_prompt_words} mots, {MODEL_CONFIGS[activeModel].max_reference_images} images ref
                </p>
                <button onClick={() => copy(adapted.prompt, `Prompt ${MODEL_CONFIGS[activeModel].label} copié !`)} className="text-rp-muted hover:text-rp-accent transition-colors">
                  <Copy size={13} />
                </button>
              </div>
              <pre className="font-rp-mono text-xs text-rp-text2 whitespace-pre-wrap break-words leading-relaxed">{adapted.prompt}</pre>
            </div>
          )}

          {/* Warnings */}
          {warnings.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              {warnings.map((w, i) => (
                <span key={i} className="bg-rp-warning/20 text-rp-warning text-[10px] font-rp rounded-full px-2.5 py-0.5">
                  ⚠️ {w.message_fr}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {toast}
    </div>
  )
}

export default function ClonePromptsPanel({ cloning }) {
  const clips = cloning?.clips || cloning?.cloning_prompts || []

  if (clips.length === 0 && !cloning?.cloningError) {
    return (
      <div className="bg-rp-bg2 rounded-2xl p-8 text-center border border-rp-border">
        <p className="text-rp-muted font-rp text-sm">Prompts de recréation non disponibles.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {cloning?.cloningError && (
        <div className="bg-rp-warning/10 border border-rp-warning/20 rounded-xl p-4 flex items-center gap-2">
          <XCircle size={16} className="text-rp-warning shrink-0" />
          <p className="text-sm text-rp-warning font-rp">{cloning.cloningError}</p>
        </div>
      )}

      {/* Export metadata */}
      {cloning?.export_metadata && (
        <div className="flex items-center gap-4 flex-wrap">
          {cloning.export_metadata.total_clips && (
            <span className="bg-rp-bg3 rounded-full px-3 py-1 font-rp text-xs text-rp-text2">
              🎬 {cloning.export_metadata.total_clips} clips
            </span>
          )}
          {cloning.export_metadata.total_reference_images_needed && (
            <span className="bg-rp-bg3 rounded-full px-3 py-1 font-rp text-xs text-rp-text2">
              🖼️ {cloning.export_metadata.total_reference_images_needed} images ref
            </span>
          )}
          {cloning.export_metadata.estimated_total_cost_faithful_usd && (
            <span className="bg-rp-bg3 rounded-full px-3 py-1 font-rp-mono text-xs text-rp-text2">
              💲 {cloning.export_metadata.estimated_total_cost_faithful_usd}
            </span>
          )}
        </div>
      )}

      {clips.map((clip, i) => (
        <div key={i} className="bg-rp-bg2 rounded-2xl p-6 border border-rp-border animate-fade-in-up" style={{ animationDelay: `${i * 0.08}s`, animationFillMode: 'both' }}>
          {/* Header clip */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h4 className="font-rp font-bold text-sm text-rp-text">
                Clip {clip.clip_id || clip.shot_number || i + 1}
              </h4>
              {clip.clone_mode && (
                <span className="bg-rp-accent/20 text-rp-accent text-[10px] font-rp font-medium rounded-full px-2.5 py-0.5">
                  {clip.clone_mode}
                </span>
              )}
              {(clip.start_sec != null && clip.end_sec != null) && (
                <span className="font-rp-mono text-xs text-rp-muted">{clip.start_sec}s → {clip.end_sec}s</span>
              )}
            </div>
            {clip.cost_estimate_usd && (
              <span className="font-rp-mono text-sm text-rp-muted">💲 ~{clip.cost_estimate_usd}</span>
            )}
          </div>

          {/* 4 blocs prompt */}
          <div className="space-y-3">
            <PromptBlock icon="📝" label="Prompt Principal I2V" text={clip.i2v_prompt_canonical_en} />
            <PromptBlock icon="🎬" label="Prompt Mouvement" text={clip.movement_only_prompt_en} />
            <PromptBlock icon="🚫" label="Prompt Négatif" text={clip.negative_prompt_en} />
            <PromptBlock icon="🎵" label="Direction Audio" text={clip.audio_direction_en} />
          </div>

          {/* Images de référence */}
          {clip.reference_images?.length > 0 && (
            <div className="mt-4">
              <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-2">🖼️ Images de référence</p>
              <div className="flex flex-wrap gap-2">
                {clip.reference_images.map((img, j) => (
                  <span
                    key={j}
                    className={`text-[10px] font-rp px-2.5 py-1 rounded-full border ${
                      img.extraction_priority === 'critical' || img.priority === 'critical'
                        ? 'bg-rp-danger/20 text-rp-danger border-rp-danger/30'
                        : (img.extraction_priority || img.priority) === 'recommended'
                        ? 'bg-rp-warning/20 text-rp-warning border-rp-warning/30'
                        : 'bg-rp-bg3 text-rp-muted border-rp-border'
                    }`}
                  >
                    {img.image_role || img.image_name || `Ref ${j + 1}`}
                    {(img.source_timestamp_sec != null || img.time_sec != null) && (
                      <span className="font-rp-mono ml-1">@{img.source_timestamp_sec ?? img.time_sec}s</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Continuité */}
          {clip.continuity_notes_en && (
            <p className="text-xs text-rp-muted font-rp mt-3">🔗 <strong>Continuité :</strong> {clip.continuity_notes_en}</p>
          )}

          {/* Variantes par modèle */}
          <div className="mt-4 pt-4 border-t border-rp-border">
            <ModelVariantTabs clip={clip} />
          </div>
        </div>
      ))}

      {/* Brand adaptation */}
      {cloning?.brand_adaptation && (
        <div className="bg-rp-bg2 rounded-2xl p-6 border border-rp-border">
          <h4 className="font-rp font-bold text-sm text-rp-text mb-4">🏷️ Adaptation Marque (3 modes)</h4>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              { key: 'faithful_clone_fr', label: '🎯 Fidèle', accent: 'rp-accent' },
              { key: 'smart_clone_fr', label: '💡 Intelligent', accent: 'rp-accent2' },
              { key: 'brand_clone_fr', label: '🏪 Marque', accent: 'rp-cyan' },
            ].map(({ key, label }) => {
              const mode = cloning.brand_adaptation[key]
              if (!mode) return null
              return (
                <div key={key} className="bg-rp-bg3/50 rounded-xl p-4 border border-rp-border">
                  <p className="font-rp font-semibold text-sm text-rp-text mb-1">{label}</p>
                  <p className="text-xs text-rp-text2">{mode.description_fr}</p>
                  {mode.difficulty && (
                    <span className="inline-block mt-2 text-[10px] font-rp text-rp-muted bg-rp-bg3 rounded-full px-2 py-0.5">
                      {mode.difficulty}
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
