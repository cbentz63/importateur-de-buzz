import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Copy, Check, Download, Play, ArrowRight, Clock, Music } from 'lucide-react'

const MOCK_CLIPS = [
  {
    id: 1,
    title: 'Clip 1 (0-5s) — Hook',
    duration: '5s',
    prompt: '"Medium close-up, 25mm f/2.8, wide-eyed look on the subject principal, éclairage néon chaud, grain cinématographique."',
  },
  {
    id: 2,
    title: 'Clip 2 (5-10s) — Transition',
    duration: '5s',
    prompt: '"Wide shot, panoramique droite-gauche fluide, décor urbain minimaliste, reflets dorés au soleil couchant."',
  },
  {
    id: 3,
    title: 'Clip 3 (10-15s) — Action',
    duration: '5s',
    prompt: '"Action shot en contre-plongée, mouvements dynamiques, flou cinétique accentué sur les mains."',
  },
  {
    id: 4,
    title: 'Clip 4 (15-20s) — Bridge',
    duration: '5s',
    prompt: '"Gros plan sur les expressions, lumière contrastée type \'low key\', focus progressif et regard."',
  },
]

export default function CloneResult() {
  const navigate = useNavigate()
  const [copiedId, setCopiedId] = useState(null)

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text).catch(() => {})
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  return (
    <div>
      {/* Breadcrumb */}
      <p className="text-xs font-body text-on-surface-variant/50 uppercase tracking-wider mb-1">
        Recréer &gt; @isa_dance &gt; <span className="text-on-surface-variant">Résultat</span>
      </p>

      <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-4">
        RÉSULTAT DE LA RECRÉATION
      </h1>

      {/* Bande succès */}
      <div className="flex items-center gap-3 bg-green-50 rounded-xl px-5 py-3 mb-8">
        <CheckCircle2 size={18} strokeWidth={2} className="text-green-600 shrink-0" />
        <p className="font-body text-sm text-green-800">
          Recréation terminée — <span className="font-semibold">Mode Intelligent, Seedance 1.5 Pro</span> — 9 clips — $0.93
        </p>
      </div>

      {/* 2 colonnes */}
      <div className="grid grid-cols-[1fr_380px] gap-8">
        {/* ─── Colonne gauche : Prompts séquentiels ─── */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">
              Prompts séquentiels
            </h2>
            <span className="text-[10px] font-body font-semibold text-on-surface-variant/40 uppercase tracking-widest">
              1/9 affiché
            </span>
          </div>

          <div className="space-y-3">
            {MOCK_CLIPS.map((clip) => (
              <div
                key={clip.id}
                className="bg-surface-container-lowest rounded-xl p-5 shadow-ambient"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-body font-semibold text-sm text-on-surface">
                      {clip.title}
                    </h3>
                    <span className="bg-primary/10 text-primary text-[10px] font-body font-semibold px-2 py-0.5 rounded-full">
                      {clip.duration}
                    </span>
                  </div>
                  <button
                    onClick={() => handleCopy(clip.id, clip.prompt)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-body font-medium transition-colors ${
                      copiedId === clip.id
                        ? 'text-green-600 bg-green-50'
                        : 'text-on-surface-variant/50 hover:text-on-surface-variant hover:bg-surface-container'
                    }`}
                  >
                    {copiedId === clip.id ? (
                      <>
                        <Check size={12} strokeWidth={2} />
                        Copié
                      </>
                    ) : (
                      <>
                        <Copy size={12} strokeWidth={1.5} />
                        Copier
                      </>
                    )}
                  </button>
                </div>
                <p className="font-body text-sm text-on-surface-variant leading-relaxed italic">
                  {clip.prompt}
                </p>
              </div>
            ))}
          </div>

          {/* Actions bas */}
          <div className="mt-4 flex items-center justify-between">
            <button className="text-xs font-body font-semibold text-primary hover:text-primary/80 transition-colors flex items-center gap-1">
              Voir les 9 clips
              <ArrowRight size={14} strokeWidth={1.5} />
            </button>
            <button className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-body font-medium text-on-surface-variant hover:bg-surface-container transition-colors"
              style={{ border: '1.5px solid #d0d0d0' }}
            >
              <Download size={16} strokeWidth={1.5} />
              Télécharger tout (MD)
            </button>
          </div>
        </div>

        {/* ─── Colonne droite : Preview vidéo ─── */}
        <div>
          {/* Preview 9:16 */}
          <div className="bg-gradient-to-br from-on-surface/30 to-on-surface/10 rounded-2xl aspect-[9/16] flex flex-col items-center justify-center relative overflow-hidden mb-4">
            {/* Fake video content */}
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-on-surface/60" />
            <div className="relative z-10 w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Play size={28} strokeWidth={1.5} className="text-white ml-1" />
            </div>
            <p className="relative z-10 mt-4 text-white/80 font-body text-xs font-medium">
              PREVIEW @isa_dance
            </p>

            {/* Bottom info */}
            <div className="absolute bottom-4 left-4 right-4 z-10">
              <p className="text-white/60 font-body text-[10px]">9:16</p>
            </div>
          </div>

          {/* Boutons */}
          <div className="space-y-2">
            <button
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-body font-medium text-on-surface-variant hover:bg-surface-container transition-colors"
              style={{ border: '1.5px solid #d0d0d0' }}
            >
              <Download size={16} strokeWidth={1.5} />
              Télécharger MP4
            </button>
            <button
              onClick={() => navigate('/publication')}
              className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-on-primary font-body font-medium text-sm px-4 py-3 rounded-lg transition-colors"
            >
              Publier sur TikTok
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>
          </div>

          {/* Infos */}
          <div className="mt-4 flex items-center justify-center gap-3 text-xs text-on-surface-variant/50 font-body">
            <span className="flex items-center gap-1">
              <Clock size={12} strokeWidth={1.5} />
              Durée : 45s
            </span>
            <span>—</span>
            <span>9 clips</span>
            <span>—</span>
            <span className="flex items-center gap-1">
              <Music size={12} strokeWidth={1.5} />
              Audio original conservé
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
