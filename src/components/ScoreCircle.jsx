import { useState, useRef, useEffect } from 'react'
import { getScoreLabel } from '../utils/scoring'

/**
 * ScoreCircle — Cercle coloré avec score + tooltip détaillé au clic.
 *
 * Props :
 * - score : number (0-100)
 * - size : number (px)
 * - details : array of { label, score, max, rawValue } — si fourni, affiche le tooltip
 * - scoreType : 'trend' | 'priority' — titre dans le tooltip
 */

function getColor(s) {
  if (s >= 80) return { bg: 'bg-green-700', text: 'text-white' }
  if (s >= 60) return { bg: 'bg-green-500', text: 'text-white' }
  if (s >= 40) return { bg: 'bg-orange-400', text: 'text-white' }
  if (s >= 20) return { bg: 'bg-surface-container-high', text: 'text-on-surface-variant' }
  return { bg: 'bg-surface-container', text: 'text-on-surface-variant/50' }
}

function getBarColor(score, max) {
  const ratio = score / max
  if (ratio >= 0.8) return 'bg-green-500'
  if (ratio >= 0.5) return 'bg-orange-400'
  if (ratio > 0) return 'bg-orange-300'
  return 'bg-transparent'
}

export default function ScoreCircle({ score, size = 44, details, scoreType = 'trend' }) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState('below')
  const circleRef = useRef(null)
  const popoverRef = useRef(null)

  // Fermer au clic ailleurs
  useEffect(() => {
    if (!open) return
    const handleClick = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target) &&
          circleRef.current && !circleRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  // Déterminer si on affiche au-dessus ou en dessous
  useEffect(() => {
    if (!open || !circleRef.current) return
    const rect = circleRef.current.getBoundingClientRect()
    setPosition(rect.top > 350 ? 'above' : 'below')
  }, [open])

  const { bg, text } = getColor(score)
  const hasTooltip = details && details.length > 0
  const { label: qualLabel, description: qualDesc } = getScoreLabel(score)
  const title = scoreType === 'priority' ? 'PRIORITY SCORE' : 'TREND SCORE'

  return (
    <div className="relative inline-flex">
      <div
        ref={circleRef}
        onClick={() => hasTooltip && setOpen(!open)}
        className={`${bg} ${text} rounded-full flex items-center justify-center font-body font-semibold text-sm ${hasTooltip ? 'cursor-pointer hover:ring-2 hover:ring-primary/30 transition-all' : ''}`}
        style={{ width: size, height: size }}
      >
        {score}
      </div>

      {/* Tooltip popover */}
      {open && hasTooltip && (
        <div
          ref={popoverRef}
          className={`absolute z-50 bg-surface-container-lowest rounded-xl shadow-ambient-hover p-5 w-[300px] ${
            position === 'above' ? 'bottom-full mb-2' : 'top-full mt-2'
          } left-1/2 -translate-x-1/2`}
        >
          {/* Titre */}
          <p className="text-[10px] font-body font-bold text-on-surface-variant uppercase tracking-widest">
            {title}
          </p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-headline font-black text-2xl text-on-surface tracking-tight">{score}</span>
            <span className="text-sm text-on-surface-variant font-body">/100</span>
          </div>
          <p className="text-xs font-body mt-0.5">
            <span className={`font-semibold ${score >= 60 ? 'text-green-600' : score >= 40 ? 'text-orange-500' : 'text-on-surface-variant/60'}`}>
              {qualLabel}
            </span>
            <span className="text-on-surface-variant/60"> — {qualDesc}</span>
          </p>

          {/* Barres de détail */}
          <div className="mt-4 space-y-2.5">
            {details.map((d, i) => (
              <div key={i}>
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-[11px] font-body text-on-surface-variant">{d.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-body text-on-surface-variant/50">{d.rawValue}</span>
                    <span className="text-[11px] font-body font-semibold text-on-surface w-10 text-right">{d.score}/{d.max}</span>
                  </div>
                </div>
                <div className="h-1.5 bg-surface-container-high rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${getBarColor(d.score, d.max)}`}
                    style={{ width: `${(d.score / d.max) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
