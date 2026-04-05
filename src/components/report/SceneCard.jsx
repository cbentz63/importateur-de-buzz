import { useState } from 'react'
import ConfidenceBadge from './ConfidenceBadge'
import KelvinGauge from './KelvinGauge'
import ColorPalette from './ColorPalette'

/**
 * SceneCard — Carte scène avec gradient palette, Kelvin, couleurs.
 *
 * Props :
 *   scene : objet depuis analysis.visual_composition.scene_descriptions[]
 *   index : number (0-based)
 */
export default function SceneCard({ scene, index }) {
  const [expanded, setExpanded] = useState(false)

  if (!scene) return null

  const s = scene
  const colors = s.dominant_colors || []
  const desc = s.description_fr || s.description_en || s.location_description_en || ''
  const camera = s.camera_position_fr || s.camera_position_en || ''
  const kelvin = s.lighting_kelvin_estimate
  const isLong = desc.length > 250

  // Gradient subtil à partir des couleurs dominantes
  const gradientBg = colors.length >= 2
    ? `linear-gradient(135deg, ${colors[0]}0F, ${colors[1]}08)`
    : colors.length === 1
    ? `linear-gradient(135deg, ${colors[0]}0F, transparent)`
    : undefined

  return (
    <div
      className="bg-rp-bg2 rounded-2xl p-6 border border-rp-border animate-fade-in-up"
      style={gradientBg ? { background: gradientBg } : undefined}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-base">🎬</span>
          <h4 className="font-rp font-bold text-sm text-rp-text">
            Scène {String(index + 1).padStart(2, '0')}
          </h4>
          {s.label_fr && <span className="text-xs text-rp-text2">— {s.label_fr}</span>}
        </div>
        <ConfidenceBadge level={s.confidence} />
      </div>

      {/* Description */}
      {desc && (
        <div className="mb-3">
          <p className={`text-sm text-rp-text2 leading-relaxed ${!expanded && isLong ? 'line-clamp-4' : ''}`}>
            {desc}
          </p>
          {isLong && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-xs text-rp-accent font-rp font-medium mt-1 hover:underline"
            >
              {expanded ? 'Voir moins' : 'Voir plus...'}
            </button>
          )}
        </div>
      )}

      {/* Caméra */}
      {camera && (
        <p className="text-sm text-rp-muted mb-3">📷 {camera}</p>
      )}

      {/* Kelvin compact */}
      {kelvin && (
        <div className="mb-3">
          <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-1">🌡️ Température lumière</p>
          <KelvinGauge kelvin={kelvin} compact />
        </div>
      )}

      {/* Palette couleurs */}
      {colors.length > 0 && (
        <ColorPalette colors={colors} label="Palette" />
      )}
    </div>
  )
}
