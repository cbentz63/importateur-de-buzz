import { useMemo } from 'react'

/**
 * TensionArc — Courbe de tension narrative + timeline segmentée.
 *
 * Props :
 *   emotionalArc   : string (ex: "Anticipation → Surprise → Joie")
 *   shotBreakdown  : array of { start_time_sec, end_time_sec, duration_sec }
 *   totalDuration  : number (seconds)
 */

const PHASE_COLORS = [
  { bg: 'rgba(99,102,241,0.2)', text: 'text-rp-accent', stroke: 'var(--accent-primary)' },
  { bg: 'rgba(139,92,246,0.2)', text: 'text-rp-accent2', stroke: 'var(--accent-secondary)' },
  { bg: 'rgba(6,182,212,0.2)', text: 'text-rp-cyan', stroke: 'var(--accent-cyan)' },
  { bg: 'rgba(16,185,129,0.2)', text: 'text-rp-success', stroke: 'var(--accent-success)' },
  { bg: 'rgba(245,158,11,0.2)', text: 'text-rp-warning', stroke: 'var(--accent-warning)' },
]

// Génère des hauteurs de tension plausibles pour chaque phase
function generateTensionCurve(phaseCount) {
  if (phaseCount <= 1) return [0.5, 0.8]
  if (phaseCount === 2) return [0.3, 0.9, 0.7]
  if (phaseCount === 3) return [0.2, 0.5, 0.9, 0.7]
  if (phaseCount === 4) return [0.2, 0.4, 0.8, 0.95, 0.6]
  // 5+ phases
  const points = [0.15]
  for (let i = 1; i < phaseCount; i++) {
    const peak = i === phaseCount - 2 // avant-dernière phase = climax
    points.push(peak ? 0.95 : 0.2 + (i / phaseCount) * 0.6 + Math.random() * 0.15)
  }
  points.push(0.65) // fin
  return points
}

// Construit un path SVG bézier lisse à partir de points
function buildSmoothPath(points, width, height, padding = 20) {
  const usableW = width - padding * 2
  const usableH = height - padding * 2
  const coords = points.map((y, i) => ({
    x: padding + (i / (points.length - 1)) * usableW,
    y: padding + (1 - y) * usableH,
  }))

  if (coords.length < 2) return ''

  let d = `M ${coords[0].x} ${coords[0].y}`
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1]
    const curr = coords[i]
    const cpx1 = prev.x + (curr.x - prev.x) * 0.4
    const cpx2 = curr.x - (curr.x - prev.x) * 0.4
    d += ` C ${cpx1} ${prev.y}, ${cpx2} ${curr.y}, ${curr.x} ${curr.y}`
  }
  return d
}

// Path pour le fill (ferme en bas)
function buildFillPath(linePath, width, height, padding = 20) {
  const usableW = width - padding * 2
  return `${linePath} L ${padding + usableW} ${height} L ${padding} ${height} Z`
}

export default function TensionArc({ emotionalArc, shotBreakdown, totalDuration }) {
  const phases = useMemo(() => {
    if (!emotionalArc) return []
    return emotionalArc.split('→').map(s => s.trim()).filter(Boolean)
  }, [emotionalArc])

  const tensionPoints = useMemo(() => generateTensionCurve(phases.length), [phases.length])

  if (phases.length === 0 && (!shotBreakdown || shotBreakdown.length === 0)) return null

  const W = 600
  const H = 200
  const PAD = 20
  const duration = totalDuration || 15

  const linePath = buildSmoothPath(tensionPoints, W, H, PAD)
  const fillPath = buildFillPath(linePath, W, H, PAD)

  // Points de transition sur la courbe
  const transitionPoints = tensionPoints.map((y, i) => ({
    x: PAD + (i / (tensionPoints.length - 1)) * (W - PAD * 2),
    y: PAD + (1 - y) * (H - PAD * 2),
  }))

  // Calcul de la longueur approximative du path pour l'animation
  const pathLength = (tensionPoints.length - 1) * 150

  return (
    <div className="animate-fade-in-up">
      <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-3">📈 Arc de Tension</p>

      {/* Courbe SVG */}
      <div className="bg-rp-bg3/50 rounded-2xl p-4 border border-rp-border">
        {/* Label axe Y */}
        <div className="flex items-start gap-3">
          <span className="text-[10px] font-rp text-rp-muted writing-vertical rotate-180 shrink-0 mt-4" style={{ writingMode: 'vertical-lr' }}>
            Tension
          </span>

          <div className="flex-1">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: '180px' }}>
              <defs>
                <linearGradient id="tensionFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.1" />
                  <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Fill sous la courbe */}
              {fillPath && (
                <path d={fillPath} fill="url(#tensionFill)" />
              )}

              {/* Ligne de la courbe — animée */}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={pathLength}
                  strokeDashoffset={pathLength}
                  style={{ animation: `strokeDraw 1.5s ease-out 0.3s forwards` }}
                />
              )}

              {/* Points de transition */}
              {transitionPoints.map((pt, i) => (
                <circle
                  key={i}
                  cx={pt.x} cy={pt.y} r="4"
                  fill="var(--bg-secondary)"
                  stroke={PHASE_COLORS[i % PHASE_COLORS.length].stroke}
                  strokeWidth="2"
                  style={{ animation: `scaleIn 0.3s ease-out ${0.3 + i * 0.15}s both` }}
                />
              ))}
            </svg>

            {/* Axe X */}
            <div className="flex items-center justify-between px-1 -mt-1">
              <span className="font-rp-mono text-[10px] text-rp-muted">0s</span>
              <span className="font-rp-mono text-[10px] text-rp-muted">{duration}s</span>
            </div>
          </div>
        </div>

        {/* Timeline segmentée des phases */}
        {phases.length > 0 && (
          <div className="flex items-center gap-1.5 mt-4 flex-wrap">
            {phases.map((phase, i) => {
              const color = PHASE_COLORS[i % PHASE_COLORS.length]
              return (
                <span
                  key={i}
                  className={`${color.text} rounded-full px-2.5 py-1 text-xs font-rp font-medium border border-current/20 animate-fade-in-up`}
                  style={{ backgroundColor: color.bg, animationDelay: `${0.5 + i * 0.1}s`, animationFillMode: 'both' }}
                >
                  {phase}
                </span>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
