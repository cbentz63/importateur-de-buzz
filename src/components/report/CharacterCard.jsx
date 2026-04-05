import { Camera } from 'lucide-react'
import ConfidenceBadge from './ConfidenceBadge'
import { useCopyToClipboard } from './CopyToast'
import { Copy, Check } from 'lucide-react'

/**
 * CharacterCard — Carte personnage avec Character DNA.
 *
 * Props :
 *   character     : objet depuis analysis.character_analysis.characters[]
 *   totalDuration : number (sec)
 */

function formatId(id) {
  if (!id) return 'Personnage'
  return id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
}

export default function CharacterCard({ character, totalDuration }) {
  const { copy, toast } = useCopyToClipboard()

  if (!character) return null

  const c = character
  const appearances = c.appearances || c.outfits_by_scene || []
  const dna = c.character_dna_en || ''
  const frameTime = c.best_frame_sec_estimate
  const dur = totalDuration || 15

  return (
    <div className="bg-rp-bg2 rounded-2xl p-6 border border-rp-border animate-fade-in-up">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-base">🤖</span>
          <h4 className="font-rp font-bold text-sm text-rp-text">{formatId(c.character_id)}</h4>
        </div>
        <ConfidenceBadge level={c.extraction_confidence || c.confidence} />
      </div>

      {/* Frame placeholder + DNA */}
      <div className="flex items-start gap-4">
        {/* Frame placeholder */}
        <div className="relative bg-rp-bg3 rounded-lg w-32 aspect-video flex items-center justify-center shrink-0">
          <Camera size={24} strokeWidth={1.5} className="text-rp-muted" />
          {frameTime != null && (
            <span className="absolute bottom-1 right-1 bg-rp-bg/80 backdrop-blur-sm rounded px-1.5 py-0.5 font-rp-mono text-[10px] text-rp-text">
              @{frameTime}s
            </span>
          )}
        </div>

        {/* DNA block */}
        {dna && (
          <div className="flex-1 relative bg-rp-bg rounded-lg p-3 border border-rp-border">
            <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-1.5">ADN du Personnage (Character DNA)</p>
            <p className="font-rp-mono text-sm text-rp-text2 leading-relaxed pr-8">{dna}</p>
            <button
              onClick={() => copy(dna, 'Character DNA copié !')}
              className="absolute top-3 right-3 text-rp-muted hover:text-rp-accent transition-colors"
              title="Copier le DNA"
            >
              <Copy size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Apparitions */}
      {appearances.length > 0 && (
        <div className="mt-4">
          <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-2">Apparitions</p>
          <div className="space-y-3">
            {appearances.map((app, i) => (
              <div key={i} className="border-l-2 border-rp-accent pl-3">
                {/* Timecodes */}
                {(app.start_time_sec != null || app.start_sec != null) && (
                  <p className="font-rp-mono text-xs text-rp-cyan">
                    🎬 {app.start_time_sec ?? app.start_sec}s → {app.end_time_sec ?? app.end_sec}s
                    {app.scene_id_ref && <span className="ml-2 bg-rp-bg3 rounded-full px-2 py-0.5 text-rp-muted text-[10px]">{app.scene_id_ref}</span>}
                    {app.scene_id && <span className="ml-2 bg-rp-bg3 rounded-full px-2 py-0.5 text-rp-muted text-[10px]">{app.scene_id}</span>}
                  </p>
                )}
                {/* Action */}
                {(app.action_fr || app.action_en) && (
                  <p className="text-sm text-rp-text2 mt-1">{app.action_fr || app.action_en}</p>
                )}
                {/* Outfit */}
                {(app.outfit_fr || app.outfit_en) && (
                  <p className="text-sm text-rp-muted mt-1">👗 {app.outfit_fr || app.outfit_en}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mini timeline */}
      {appearances.length > 0 && dur > 0 && (
        <div className="mt-4">
          <div className="h-1.5 bg-rp-bg3 rounded-full w-full relative overflow-hidden">
            {appearances.map((app, i) => {
              const start = (app.start_time_sec ?? app.start_sec ?? 0) / dur
              const end = (app.end_time_sec ?? app.end_sec ?? dur) / dur
              const width = Math.max(end - start, 0.02)
              return (
                <div
                  key={i}
                  className="absolute top-0 h-full bg-rp-accent rounded-full"
                  style={{ left: `${start * 100}%`, width: `${width * 100}%` }}
                />
              )
            })}
          </div>
        </div>
      )}

      {toast}
    </div>
  )
}
