/**
 * KelvinGauge — Jauge visuelle de température lumière.
 *
 * Props :
 *   kelvin  : number (ex: 5000)
 *   compact : boolean — version réduite pour cartes scènes
 */

const MIN_K = 1800
const MAX_K = 10000

function getKelvinLabel(k) {
  if (k < 3000) return 'Ambiance chaude / intime'
  if (k < 4500) return 'Éclairage chaud'
  if (k < 5500) return 'Lumière naturelle'
  if (k < 6500) return 'Lumière du jour'
  return 'Lumière froide / clinique'
}

export default function KelvinGauge({ kelvin, compact = false }) {
  if (!kelvin || kelvin < 100) return null

  const pct = Math.max(0, Math.min(100, ((kelvin - MIN_K) / (MAX_K - MIN_K)) * 100))
  const label = getKelvinLabel(kelvin)

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <span className="font-rp-mono text-xs text-rp-text font-medium">{kelvin}K</span>
        <div className="flex-1 relative">
          <div
            className="h-1.5 rounded-full"
            style={{ background: 'linear-gradient(to right, #FF8C00, #FFD700, #FFFFFF, #ADD8E6, #4169E1)' }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-[1.5px] border-rp-text bg-rp-bg2 shadow-rp"
            style={{ left: `calc(${pct}% - 6px)` }}
          />
        </div>
        <span className="text-[10px] font-rp text-rp-muted">{label}</span>
      </div>
    )
  }

  return (
    <div>
      <div className="relative mt-2">
        <div className="relative h-5 mb-1">
          <span
            className="absolute font-rp-mono text-xs text-rp-text font-medium -translate-x-1/2"
            style={{ left: `${pct}%` }}
          >
            {kelvin}K
          </span>
        </div>
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="text-sm shrink-0">🔥</span>
            <div className="flex-1 relative">
              <div
                className="h-3 rounded-full"
                style={{ background: 'linear-gradient(to right, #FF8C00, #FFD700, #FFFFFF, #ADD8E6, #4169E1)' }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-rp-text bg-rp-bg2 shadow-rp transition-all duration-500"
                style={{ left: `calc(${pct}% - 10px)` }}
              />
            </div>
            <span className="text-sm shrink-0">❄️</span>
          </div>
        </div>
        <p className="text-center text-xs font-rp text-rp-text2 mt-2">{label}</p>
      </div>
    </div>
  )
}
