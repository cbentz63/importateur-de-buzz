import { useState } from 'react'
import { Lightbulb, ArrowRight, Check, Play, Music, Sparkles, Zap, Volume2, Image } from 'lucide-react'

export default function Publication() {
  const [caption, setCaption] = useState('#fruitstory #dance #viral Votre texte ici...')
  const [frameTime, setFrameTime] = useState(3)
  const [scheduleMode, setScheduleMode] = useState('now')
  const [scheduleDate, setScheduleDate] = useState('')
  const [scheduleTime, setScheduleTime] = useState('')
  const [aiContent, setAiContent] = useState(true)
  const [allowComments, setAllowComments] = useState(true)
  const [allowDuets, setAllowDuets] = useState(false)
  const [allowStitch, setAllowStitch] = useState(false)

  const Checkbox = ({ checked, onChange, label, badge }) => (
    <label className="flex items-center gap-3 cursor-pointer py-1.5">
      <div
        onClick={onChange}
        className={`w-5 h-5 rounded flex items-center justify-center shrink-0 transition-colors ${
          checked ? 'bg-primary' : 'bg-surface-container-highest'
        }`}
      >
        {checked && <Check size={14} strokeWidth={2.5} className="text-white" />}
      </div>
      <span className="font-body text-sm text-on-surface">{label}</span>
      {badge && (
        <span className="bg-green-100 text-green-700 text-[9px] font-body font-bold px-2 py-0.5 rounded-full uppercase">
          {badge}
        </span>
      )}
    </label>
  )

  return (
    <div>
      {/* Breadcrumb */}
      <p className="text-xs font-body text-on-surface-variant/50 uppercase tracking-wider mb-1">
        Recréer &gt; @isa_dance &gt; <span className="text-on-surface-variant">Publier</span>
      </p>

      <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-8">
        PUBLIER SUR TIKTOK
      </h1>

      {/* 2 colonnes */}
      <div className="grid grid-cols-[1fr_380px] gap-8">
        {/* ─── Colonne gauche ─── */}
        <div className="space-y-4">
          {/* Tips */}
          <div className="bg-green-50 rounded-xl p-5">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb size={18} strokeWidth={1.5} className="text-green-700" />
              </div>
              <div>
                <p className="font-body text-sm text-green-900 leading-relaxed">
                  L'audio de la trend est intégré dans votre vidéo. Si TikTok ne le détecte pas automatiquement, pensez à taguer le son manuellement dans l'app TikTok.
                </p>
                <button className="mt-2 text-sm font-body font-medium text-primary hover:text-primary/80 transition-colors flex items-center gap-1">
                  Comment taguer un son manuellement ?
                  <ArrowRight size={14} strokeWidth={1.5} />
                </button>
                <div className="mt-3 flex items-center gap-2">
                  <Music size={14} strokeWidth={1.5} className="text-green-600" />
                  <span className="text-xs font-body font-medium text-green-700">
                    Son détecté : original sound - isa
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest flex items-center gap-2">
                <span>✏️</span> Description
              </h3>
              <span className="text-xs font-body text-on-surface-variant/50">
                {caption.length} / 2200
              </span>
            </div>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={2200}
              rows={3}
              className="w-full px-4 py-3 rounded-lg bg-surface-container-highest/40 font-body text-sm text-on-surface placeholder:text-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/40 transition-all resize-none"
            />
          </div>

          {/* Vignette */}
          <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
            <h3 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest flex items-center gap-2 mb-4">
              <Image size={14} strokeWidth={1.5} /> Vignette
            </h3>
            <div className="flex items-start gap-5">
              {/* Preview frame */}
              <div className="w-[100px] h-[140px] rounded-xl bg-gradient-to-br from-on-surface/20 to-on-surface/5 flex items-center justify-center shrink-0">
                <span className="text-2xl">🎞</span>
              </div>
              <div className="flex-1">
                <p className="font-body text-xs text-on-surface-variant mb-3">
                  Frame à <span className="font-semibold text-on-surface">{frameTime}s</span>
                </p>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={frameTime}
                  onChange={(e) => setFrameTime(Number(e.target.value))}
                  className="w-full accent-primary"
                />
                <div className="flex justify-between mt-1">
                  <span className="text-[10px] font-body text-on-surface-variant/40">0s</span>
                  <span className="text-[10px] font-body text-on-surface-variant/40">45s</span>
                </div>
              </div>
            </div>
          </div>

          {/* Programmation + Options côte à côte */}
          <div className="grid grid-cols-2 gap-4">
            {/* Programmation */}
            <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
              <h3 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest flex items-center gap-2 mb-4">
                <span>📅</span> Programmation
              </h3>
              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <div
                    onClick={() => setScheduleMode('now')}
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors ${
                      scheduleMode === 'now' ? 'border-primary' : 'border-outline-variant'
                    }`}
                  >
                    {scheduleMode === 'now' && <div className="w-2 h-2 rounded-full bg-primary" />}
                  </div>
                  <span className="font-body text-sm font-medium text-on-surface">Publier maintenant</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <div
                    onClick={() => setScheduleMode('schedule')}
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors ${
                      scheduleMode === 'schedule' ? 'border-primary' : 'border-outline-variant'
                    }`}
                  >
                    {scheduleMode === 'schedule' && <div className="w-2 h-2 rounded-full bg-primary" />}
                  </div>
                  <span className="font-body text-sm text-on-surface">Programmer</span>
                </label>
                {scheduleMode === 'schedule' && (
                  <div className="ml-7 space-y-2 mt-1">
                    <input
                      type="date"
                      value={scheduleDate}
                      onChange={(e) => setScheduleDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                    />
                    <input
                      type="time"
                      value={scheduleTime}
                      onChange={(e) => setScheduleTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Options */}
            <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
              <h3 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-4">
                Options
              </h3>
              <div className="space-y-1">
                <Checkbox
                  checked={aiContent}
                  onChange={() => setAiContent(!aiContent)}
                  label="Contenu IA"
                  badge="recommandé"
                />
                <Checkbox
                  checked={allowComments}
                  onChange={() => setAllowComments(!allowComments)}
                  label="Autoriser commentaires"
                />
                <Checkbox
                  checked={allowDuets}
                  onChange={() => setAllowDuets(!allowDuets)}
                  label="Autoriser les duets"
                />
                <Checkbox
                  checked={allowStitch}
                  onChange={() => setAllowStitch(!allowStitch)}
                  label="Autoriser les stitchs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ─── Colonne droite : Preview ─── */}
        <div>
          <div className="bg-inverse-surface rounded-2xl aspect-[9/16] flex flex-col items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-on-surface/60" />
            <div className="relative z-10 w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Play size={28} strokeWidth={1.5} className="text-white ml-1" />
            </div>
            <p className="relative z-10 mt-4 text-white/60 font-body text-xs">
              Aperçu Publication
            </p>
          </div>

          {/* Récap config */}
          <div className="mt-4 flex items-center justify-center gap-4">
            <span className="flex items-center gap-1.5 text-xs font-body text-on-surface-variant">
              <Sparkles size={12} strokeWidth={1.5} className="text-primary" />
              Mode Intelligent
            </span>
            <span className="flex items-center gap-1.5 text-xs font-body text-on-surface-variant">
              <Zap size={12} strokeWidth={1.5} className="text-primary" />
              Seedance 1.5 Pro
            </span>
            <span className="flex items-center gap-1.5 text-xs font-body text-on-surface-variant">
              <Volume2 size={12} strokeWidth={1.5} className="text-primary" />
              Audio original
            </span>
          </div>
        </div>
      </div>

      {/* CTA */}
      <button className="mt-8 w-full bg-primary hover:bg-primary/90 text-on-primary font-body font-bold uppercase tracking-wider text-sm py-4 rounded-xl transition-colors shadow-ambient">
        Publier sur TikTok
      </button>
    </div>
  )
}
