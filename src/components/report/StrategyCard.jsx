import { useState } from 'react'
import ConfidenceBadge from './ConfidenceBadge'

/**
 * StrategyCard — Stratégie de recréation avec cartes flip.
 *
 * Props :
 *   strategy : objet analysis.clone_strategy
 */

function FlipCard({ text, borderColor = 'border-rp-success' }) {
  const [flipped, setFlipped] = useState(false)
  const shortText = text.length > 80 ? text.slice(0, 80) + '...' : text
  const isLong = text.length > 80

  return (
    <div
      className="cursor-pointer"
      style={{ perspective: '800px' }}
      onClick={() => isLong && setFlipped(!flipped)}
    >
      <div
        className={`relative transition-transform duration-500 ${flipped ? '[transform:rotateY(180deg)]' : ''}`}
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Face avant */}
        <div
          className={`bg-rp-bg3 rounded-xl p-4 border-l-[3px] ${borderColor} ${flipped ? 'invisible' : ''}`}
          style={{ backfaceVisibility: 'hidden' }}
        >
          <p className="text-sm text-rp-text2 font-rp leading-relaxed">{shortText}</p>
          {isLong && <p className="text-[10px] text-rp-muted mt-1 font-rp">Cliquer pour voir tout →</p>}
        </div>

        {/* Face arrière */}
        {isLong && (
          <div
            className={`absolute inset-0 bg-rp-bg rounded-xl p-4 border-l-[3px] ${borderColor} ${!flipped ? 'invisible' : ''} [transform:rotateY(180deg)]`}
            style={{ backfaceVisibility: 'hidden' }}
          >
            <p className="text-sm text-rp-text2 font-rp leading-relaxed">{text}</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function StrategyCard({ strategy }) {
  if (!strategy) return null
  const s = strategy

  return (
    <div className="bg-rp-bg2 rounded-2xl p-6 border border-rp-border animate-fade-in-up hover:-translate-y-0.5 hover:shadow-xl hover:border-rp-border-active transition-all duration-200">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <span className="text-base">🎯</span>
          <h4 className="font-rp font-bold text-sm text-rp-text">Stratégie de Recréation</h4>
        </div>
        <ConfidenceBadge level={s.confidence} />
      </div>

      {/* À reproduire */}
      {s.copy_this_fr?.length > 0 && (
        <div className="mb-5">
          <p className="text-xs font-rp font-semibold text-rp-success uppercase tracking-wider mb-3">✅ À reproduire</p>
          <div className="space-y-2">
            {s.copy_this_fr.map((item, i) => (
              <FlipCard key={i} text={item} borderColor="border-rp-success" />
            ))}
          </div>
        </div>
      )}

      {/* À éviter */}
      {s.avoid_this_fr?.length > 0 && (
        <div className="mb-5">
          <p className="text-xs font-rp font-semibold text-rp-danger uppercase tracking-wider mb-3">❌ À éviter</p>
          <div className="space-y-2">
            {s.avoid_this_fr.map((item, i) => (
              <FlipCard key={i} text={item} borderColor="border-rp-danger" />
            ))}
          </div>
        </div>
      )}

      {/* Adaptations e-commerce */}
      {s.ecommerce_adaptations?.length > 0 && (
        <div>
          <p className="text-xs font-rp font-semibold text-rp-accent uppercase tracking-wider mb-3">🛒 Adaptations e-commerce</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {s.ecommerce_adaptations.map((adapt, i) => (
              <div key={i} className="relative bg-rp-bg3/50 rounded-xl p-4 border border-rp-border overflow-hidden">
                {/* Numéro en arrière-plan */}
                <span className="absolute top-2 left-3 text-3xl font-rp font-bold text-rp-accent opacity-[0.15] select-none">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="relative z-10 pt-4">
                  {adapt.title_fr && <p className="font-rp font-semibold text-sm text-rp-text mb-1">{adapt.title_fr}</p>}
                  <p className="text-sm text-rp-text2 font-rp leading-relaxed">{adapt.description_fr || adapt}</p>
                  {adapt.difficulty && (
                    <span className="inline-block mt-2 text-[10px] font-rp text-rp-muted bg-rp-bg3 rounded-full px-2 py-0.5">{adapt.difficulty}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
