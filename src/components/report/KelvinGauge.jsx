/**
 * KelvinGauge — Jauge visuelle de température lumière.
 *
 * Props :
 *   kelvin : number (ex: 5000)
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

export default function KelvinGauge({ kelvin }) {
  if (!kelvin || kelvin < 100) return null

  // Position du curseur en % (clampé entre 0 et 100)
  const pct = Math.max(0, Math.min(100, ((kelvin - MIN_K) / (MAX_K - MIN_K)) * 100))
  const label = getKelvinLabel(kelvin)

  return (
    <div>
      {/* Barre gradient avec curseur */}
      <div className="relative mt-2">
        {/* Valeur au-dessus du curseur */}
        <div className="relative h-5 mb-1" style={{ paddingLeft: `${pct}%` }}>
          <span
            className="absolute font-rp-mono text-xs text-rp-text font-medium -translate-x-1/2"
            style={{ left: `${pct}%` }}
          >
            {kelvin}K
          </span>
        </div>

        {/* Barre */}
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="text-sm shrink-0">🔥</span>
            <div className="flex-1 relative">
              <div
                className="h-3 rounded-full"
                style={{ background: 'linear-gradient(to right, #FF8C00, #FFD700, #FFFFFF, #ADD8E6, #4169E1)' }}
              />
              {/* Curseur */}
              <div
                className="absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-rp-text bg-rp-bg2 shadow-rp transition-all duration-500"
                style={{ left: `calc(${pct}% - 10px)` }}
              />
            </div>
            <span className="text-sm shrink-0">❄️</span>
          </div>
        </div>

        {/* Label contextuel */}
        <p className="text-center text-xs font-rp text-rp-text2 mt-2">{label}</p>
      </div>
    </div>
  )
}
