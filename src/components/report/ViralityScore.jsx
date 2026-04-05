import { useState, useEffect, useRef } from 'react'
import { Eye, Heart, Share2, Bookmark } from 'lucide-react'

/**
 * ViralityScore — Cercle SVG animé + stats vidéo.
 *
 * Props :
 *   score    : number (0-100)
 *   metadata : object | string (JSON) — { views, likes, shares, saves }
 */

function formatNum(n) {
  const v = Number(n) || 0
  if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + 'M'
  if (v >= 1_000) return Math.round(v / 1_000).toLocaleString() + 'K'
  return v.toLocaleString()
}

function getStrokeColor(score) {
  if (score < 40) return 'var(--accent-danger)'
  if (score <= 70) return 'var(--accent-warning)'
  return 'url(#viralityGradient)'
}

const CIRCUMFERENCE = 2 * Math.PI * 45 // radius 45 → ~283

export default function ViralityScore({ score = 0, metadata }) {
  const [displayScore, setDisplayScore] = useState(0)
  const [dashOffset, setDashOffset] = useState(CIRCUMFERENCE)
  const rafRef = useRef(null)

  // Parse metadata si c'est un string JSON
  const meta = (() => {
    if (!metadata) return {}
    if (typeof metadata === 'string') {
      try { return JSON.parse(metadata) } catch { return {} }
    }
    return metadata
  })()

  // Animation compteur + cercle
  useEffect(() => {
    const target = Math.min(Math.max(score, 0), 100)
    const targetOffset = CIRCUMFERENCE - (target / 100) * CIRCUMFERENCE
    const duration = 1200
    const start = performance.now()

    function animate(now) {
      const elapsed = now - start
      const progress = Math.min(elapsed / duration, 1)
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3)

      setDisplayScore(Math.round(eased * target))
      setDashOffset(CIRCUMFERENCE - eased * (CIRCUMFERENCE - targetOffset))

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate)
      }
    }

    rafRef.current = requestAnimationFrame(animate)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [score])

  const stats = [
    { icon: Eye, label: 'vues', value: meta.views },
    { icon: Heart, label: 'likes', value: meta.likes },
    { icon: Share2, label: 'partages', value: meta.shares },
    { icon: Bookmark, label: 'saves', value: meta.saves },
  ].filter(s => s.value != null)

  return (
    <div className="flex flex-col items-center py-6 animate-fade-in-up">
      {/* Cercle SVG */}
      <div className="relative w-40 h-40">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <defs>
            <linearGradient id="viralityGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--accent-primary)" />
              <stop offset="100%" stopColor="var(--accent-success)" />
            </linearGradient>
          </defs>
          {/* Track */}
          <circle
            cx="50" cy="50" r="45"
            fill="var(--bg-tertiary)"
            stroke="var(--border-subtle)"
            strokeWidth="8"
          />
          {/* Progress */}
          <circle
            cx="50" cy="50" r="45"
            fill="none"
            stroke={getStrokeColor(score)}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            className="transition-none"
          />
        </svg>
        {/* Nombre au centre */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-rp font-bold text-4xl text-rp-text tabular-nums">
            {displayScore}
          </span>
          <span className="font-rp text-sm text-rp-muted -mt-1">/100</span>
        </div>
      </div>

      {/* Label */}
      <p className="font-rp font-medium text-sm text-rp-text2 mt-3">Score de viralité</p>

      {/* Stats row */}
      {stats.length > 0 && (
        <div className="flex items-center gap-4 bg-rp-bg3 rounded-xl px-5 py-2.5 mt-4">
          {stats.map(({ icon: Icon, label, value }, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <Icon size={14} strokeWidth={1.5} className="text-rp-muted" />
              <span className="font-rp-mono font-semibold text-sm text-rp-text">{formatNum(value)}</span>
              <span className="text-xs text-rp-muted hidden sm:inline">{label}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
