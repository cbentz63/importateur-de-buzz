import { useNavigate } from 'react-router-dom'
import { Download, Zap, Eye, LayoutList, Film, Brain, ArrowRight, Sparkles } from 'lucide-react'
import ScoreCircle from '../components/ScoreCircle'

// ─── Données mockées ───

const MOCK_ANALYSIS = {
  video: {
    account: '@isa_dance',
    hashtag: '#fruitstory',
    views: 570000,
    score: 92,
  },
  hook: {
    timecodes: '0-3s',
    description: "Gros plan visage surpris + texte 'Vous ne devinerez jamais...'. Pattern interrupt visuel.",
    trigger: 'Curiosity Gap',
    hookScore: 89,
  },
  structure: {
    type: 'Build-up → Reveal',
    timeline: [
      { time: '0-5s', label: 'Mise en contexte' },
      { time: '5-12s', label: 'Tension montante' },
      { time: '12-16s', label: 'Payoff final' },
    ],
    loopPotential: 'ÉLEVÉ — LE ENDING REBOUCLE SUR LE HOOK',
  },
  rhythm: {
    cutsPerFive: 2.5,
    pacing: 'Rapide',
    transitions: "Jump cuts sur les beats. Pattern interrupt à 8s (changement de plan). Audio sync : coupes calées sur le rythme.",
  },
  autopsy: "Cette vidéo exploite le mécanisme de curiosity gap combiné à un rythme de montage ultra-rapide. Le hook visuel des 3 premières secondes capture l'attention, tandis que la structure en 3 temps maintient la tension jusqu'au reveal final...",
}

function formatNumber(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return n.toString()
}

export default function Analysis() {
  const navigate = useNavigate()
  const { video, hook, structure, rhythm, autopsy } = MOCK_ANALYSIS

  return (
    <div className="max-w-4xl">
      {/* Breadcrumb */}
      <p className="text-xs font-body text-on-surface-variant/50 uppercase tracking-wider mb-1">
        Vidéos &gt; {video.account} &gt; <span className="text-on-surface-variant">Rapport d'analyse</span>
      </p>

      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
          ANALYSE MARKETING
        </h1>
        <div className="flex items-center gap-3">
          <button
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-body font-medium text-on-surface-variant hover:bg-surface-container transition-colors"
            style={{ border: '1.5px solid #d0d0d0' }}
          >
            <Download size={16} strokeWidth={1.5} />
            Télécharger MD
          </button>
          <button
            onClick={() => navigate('/clone')}
            className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-on-primary font-body font-medium text-sm px-4 py-2.5 rounded-lg transition-colors"
          >
            <Zap size={16} strokeWidth={1.5} />
            Cloner cette vidéo
          </button>
        </div>
      </div>

      {/* Card récap vidéo */}
      <div className="bg-surface-container-lowest rounded-xl p-5 shadow-ambient flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          {/* Thumbnail */}
          <div className="w-16 h-20 rounded-xl bg-gradient-to-br from-on-surface/20 to-on-surface/5 flex items-center justify-center shrink-0">
            <span className="text-2xl">🎬</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-body font-medium text-sm text-on-surface">{video.account}</span>
            <span className="font-body text-sm text-primary font-medium">{video.hashtag}</span>
            <span className="flex items-center gap-1 text-sm text-on-surface-variant font-body">
              <Eye size={14} strokeWidth={1.5} />
              {formatNumber(video.views)} vues
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-body font-semibold text-on-surface-variant uppercase tracking-widest">
            Score
          </span>
          <ScoreCircle score={video.score} size={42} />
        </div>
      </div>

      {/* ─── Section 1 : Hook ─── */}
      <div className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient mb-4">
        <div className="flex items-center gap-2 mb-4">
          <Zap size={20} strokeWidth={1.5} className="text-primary" />
          <h2 className="font-headline font-black text-xl text-on-surface tracking-tight">
            Hook
          </h2>
        </div>

        <p className="font-body text-sm text-on-surface leading-relaxed">
          <span className="font-semibold text-primary">{hook.timecodes}</span> : {hook.description}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-6">
          <div className="bg-surface-container/50 rounded-xl p-5">
            <p className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
              Psychological Trigger
            </p>
            <p className="font-body font-semibold text-sm text-on-surface">
              {hook.trigger}
            </p>
          </div>
          <div className="bg-surface-container/50 rounded-xl p-5">
            <p className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
              Hook Score
            </p>
            <p className="font-body font-semibold text-lg text-primary">
              {hook.hookScore}/100
            </p>
          </div>
        </div>
      </div>

      {/* ─── Section 2 : Structure narrative ─── */}
      <div className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient mb-4">
        <div className="flex items-center gap-2 mb-4">
          <LayoutList size={20} strokeWidth={1.5} className="text-tertiary" />
          <h2 className="font-headline font-black text-xl text-on-surface tracking-tight">
            Structure narrative
          </h2>
        </div>

        <p className="font-body text-sm text-on-surface">
          Type : <span className="font-semibold text-primary">{structure.type}</span>
        </p>

        {/* Timeline 3 temps */}
        <div className="mt-6 grid grid-cols-3 gap-0">
          {structure.timeline.map((step, i) => (
            <div
              key={i}
              className={`p-5 ${i < structure.timeline.length - 1 ? 'border-r border-outline-variant/15' : ''}`}
            >
              <p className="font-body font-semibold text-sm text-on-surface">{step.time}</p>
              <p className="font-body text-xs text-on-surface-variant mt-1">{step.label}</p>
            </div>
          ))}
        </div>

        {/* Loop potential */}
        <div className="mt-4 flex items-center gap-2 bg-green-50 rounded-lg px-4 py-2.5">
          <span className="text-green-600 text-xs">🔄</span>
          <p className="font-body text-xs font-semibold text-green-700 uppercase tracking-wider">
            Loop Potential : {structure.loopPotential}
          </p>
        </div>
      </div>

      {/* ─── Section 3 : Rythme et montage ─── */}
      <div className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient mb-4">
        <div className="flex items-center gap-2 mb-4">
          <Film size={20} strokeWidth={1.5} className="text-secondary" />
          <h2 className="font-headline font-black text-xl text-on-surface tracking-tight">
            Rythme et montage
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-8">
          <div>
            <div className="mb-4">
              <p className="font-body text-xs text-on-surface-variant mb-1">Cuts moyens</p>
              <p className="font-body font-semibold text-lg text-on-surface">
                {rhythm.cutsPerFive} <span className="text-sm font-normal text-on-surface-variant">par 5s</span>
              </p>
            </div>
            <div>
              <p className="font-body text-xs text-on-surface-variant mb-1">Pacing</p>
              <p className="font-body font-semibold text-sm text-on-surface">{rhythm.pacing}</p>
            </div>
          </div>
          <div>
            <p className="font-body text-xs text-on-surface-variant mb-1">Transitions & Audio</p>
            <p className="font-body text-sm text-on-surface leading-relaxed">
              {rhythm.transitions}
            </p>
          </div>
        </div>
      </div>

      {/* ─── Section 4 : Autopsie du Buzz ─── */}
      <div className="bg-inverse-surface rounded-xl p-8 mb-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-headline font-black text-xl text-inverse-on-surface tracking-tight">
            Autopsie du Buzz
          </h2>
          <span className="flex items-center gap-1.5 bg-white/10 text-white/70 text-[10px] font-body font-semibold px-3 py-1.5 rounded-full uppercase tracking-wider">
            <Sparkles size={12} strokeWidth={1.5} />
            Résumé IA
          </span>
        </div>

        <blockquote className="text-inverse-on-surface/80 font-body text-sm leading-relaxed italic pl-4 border-l-2 border-primary/60">
          "{autopsy}"
        </blockquote>
      </div>

      {/* Footer analyse */}
      <div className="flex items-center justify-between px-2 mt-6">
        <p className="text-xs text-on-surface-variant/50 font-body flex items-center gap-1.5">
          <Sparkles size={12} strokeWidth={1.5} />
          Analysé avec Gemini Flash 2.5 — il y a 5 minutes
        </p>
        <button className="flex items-center gap-1.5 text-xs font-body font-semibold text-primary hover:text-primary/80 transition-colors">
          Relancer avec OpenRouter
          <ArrowRight size={14} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  )
}
