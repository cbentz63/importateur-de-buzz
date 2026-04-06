import { useMemo } from 'react'
import ConfidenceBadge from './ConfidenceBadge'
import { useCopyToClipboard } from './CopyToast'

/**
 * AudioCard — Design audio avec BPM pulsant et prompts Suno/Udio.
 *
 * Props :
 *   audioDesign : objet analysis.audio_design
 */
export default function AudioCard({ audioDesign }) {
  const { copy, toast } = useCopyToClipboard()

  if (!audioDesign) return null
  const a = audioDesign

  // Durée d'un pulse en ms (60s / BPM)
  const bpm = a.bpm_estimate || 0
  const pulseDuration = bpm > 0 ? (60 / bpm) * 1000 : 0

  return (
    <div className="bg-rp-bg2 rounded-2xl p-6 border border-rp-border animate-fade-in-up hover:-translate-y-0.5 hover:shadow-xl hover:border-rp-border-active transition-all duration-200">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-base">🎵</span>
          <h4 className="font-rp font-bold text-sm text-rp-text">Design Audio</h4>
        </div>
        <ConfidenceBadge level={a.confidence} />
      </div>

      {/* Type + Genre */}
      <div className="flex items-center gap-3 mb-4">
        {a.audio_type && (
          <span className="bg-rp-accent/20 text-rp-accent text-xs font-rp font-medium rounded-full px-2.5 py-0.5">
            {a.audio_type}
          </span>
        )}
        {(a.music_genre_fr || a.genre_en) && (
          <span className="text-sm text-rp-text2 font-rp">{a.music_genre_fr || a.genre_en}</span>
        )}
      </div>

      {/* BPM avec dots pulsants */}
      {bpm > 0 && (
        <div className="flex items-center gap-4 mb-4 bg-rp-bg3/50 rounded-xl px-4 py-3 border border-rp-border">
          <div className="flex items-center gap-2">
            <span className="text-xs text-rp-muted">♫</span>
            <span className="text-2xl font-rp-mono font-bold text-rp-text">{bpm}</span>
            <span className="text-xs text-rp-muted">BPM</span>
          </div>
          {/* 4 dots pulsants */}
          <div className="flex items-center gap-1.5">
            {[0, 100, 200, 300].map((delay) => (
              <div
                key={delay}
                className="w-2 h-2 rounded-full bg-rp-accent"
                style={{
                  animation: `pulseBeat ${pulseDuration}ms ease-in-out infinite`,
                  animationDelay: `${delay}ms`,
                }}
              />
            ))}
          </div>
          {a.bpm_confidence && (
            <ConfidenceBadge level={a.bpm_confidence} />
          )}
        </div>
      )}

      {/* Ambiance */}
      {(a.music_mood_fr || a.mood_en) && (
        <p className="text-sm text-rp-text2 font-rp mb-3">
          <span className="text-rp-muted text-xs uppercase tracking-wider mr-2">Ambiance</span>
          {a.music_mood_fr || a.mood_en}
        </p>
      )}

      {/* Copyright warning */}
      {a.is_copyrighted_likely && (
        <div className="mb-4">
          <span className="bg-rp-warning/20 text-rp-warning rounded-full px-2.5 py-0.5 text-xs font-rp font-medium">
            ⚠️ Copyright probable
          </span>
        </div>
      )}

      {/* Boutons Suno / Udio */}
      <div className="flex items-center gap-3">
        {a.suno_prompt_en && (
          <button
            onClick={() => copy(a.suno_prompt_en, 'Prompt Suno copié !')}
            className="flex-1 bg-rp-bg3 hover:bg-rp-bg3/80 text-rp-text2 rounded-xl px-4 py-2.5 text-sm font-rp font-medium transition-colors text-center"
          >
            🎹 Copier Prompt Suno
          </button>
        )}
        {a.udio_prompt_en && (
          <button
            onClick={() => copy(a.udio_prompt_en, 'Prompt Udio copié !')}
            className="flex-1 bg-rp-bg3 hover:bg-rp-bg3/80 text-rp-text2 rounded-xl px-4 py-2.5 text-sm font-rp font-medium transition-colors text-center"
          >
            🎸 Copier Prompt Udio
          </button>
        )}
      </div>

      {toast}

      {/* CSS pour le pulse au rythme du BPM */}
      <style>{`
        @keyframes pulseBeat {
          0%, 100% { transform: scale(1); opacity: 0.6; }
          50% { transform: scale(1.4); opacity: 1; }
        }
      `}</style>
    </div>
  )
}
