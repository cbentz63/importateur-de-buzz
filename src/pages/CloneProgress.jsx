import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Loader2, Circle, Clock, Sparkles, Zap, Volume2 } from 'lucide-react'

const STEPS = [
  {
    label: 'Analyse technique Gemini',
    status: 'done',
    detail: 'Terminé — 12 personnages, 6 scènes, 9 clips',
  },
  {
    label: 'Extraction des frames',
    status: 'done',
    detail: 'Terminé — 18 frames extraites',
  },
  {
    label: 'Génération des clips IA',
    status: 'in_progress',
    detail: 'En cours — Clip 4/9',
    progress: 44,
  },
  {
    label: 'Assemblage vidéo',
    status: 'pending',
    detail: 'En attente',
  },
  {
    label: 'Finalisation',
    status: 'pending',
    detail: 'En attente',
  },
]

export default function CloneProgress() {
  const navigate = useNavigate()

  // Simulation : après 5s, redirige vers résultat
  // En prod, on pollerait le statut

  return (
    <div className="max-w-2xl mx-auto">
      {/* Breadcrumb */}
      <p className="text-xs font-body text-on-surface-variant/50 uppercase tracking-wider mb-1">
        Recréer &gt; @isa_dance &gt; <span className="text-primary">Génération en cours</span>
      </p>

      <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-8">
        RECRÉATION EN COURS
      </h1>

      {/* Badges config */}
      <div className="flex items-center justify-center gap-3 mb-10">
        <span className="flex items-center gap-1.5 bg-surface-container-lowest shadow-ambient px-4 py-2 rounded-full text-xs font-body font-medium text-on-surface">
          <Sparkles size={14} strokeWidth={1.5} className="text-primary" />
          Mode Intelligent
        </span>
        <span className="flex items-center gap-1.5 bg-surface-container-lowest shadow-ambient px-4 py-2 rounded-full text-xs font-body font-medium text-on-surface">
          <Zap size={14} strokeWidth={1.5} className="text-primary" />
          Seedance 1.5 Pro
        </span>
        <span className="flex items-center gap-1.5 bg-surface-container-lowest shadow-ambient px-4 py-2 rounded-full text-xs font-body font-medium text-on-surface">
          <Volume2 size={14} strokeWidth={1.5} className="text-primary" />
          Audio original conservé
        </span>
      </div>

      {/* Stepper vertical */}
      <div className="bg-surface-container-lowest rounded-xl p-10 shadow-ambient">
        <div className="relative pl-8">
          {STEPS.map((step, i) => {
            const isLast = i === STEPS.length - 1
            return (
              <div key={i} className="relative pb-8 last:pb-0">
                {/* Ligne verticale */}
                {!isLast && (
                  <div
                    className={`absolute left-[-20px] top-8 w-0.5 h-full ${
                      step.status === 'done'
                        ? 'bg-green-500'
                        : step.status === 'in_progress'
                        ? 'bg-gradient-to-b from-primary to-outline-variant/20'
                        : 'border-l border-dashed border-outline-variant/30'
                    }`}
                    style={step.status === 'pending' ? { borderLeft: '2px dashed #d0d0d0' } : {}}
                  />
                )}

                {/* Icône étape */}
                <div className="absolute left-[-32px] top-0">
                  {step.status === 'done' && (
                    <div className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center">
                      <CheckCircle2 size={18} strokeWidth={2} className="text-white" />
                    </div>
                  )}
                  {step.status === 'in_progress' && (
                    <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center">
                      <Loader2 size={16} strokeWidth={2} className="text-white animate-spin" />
                    </div>
                  )}
                  {step.status === 'pending' && (
                    <div className="w-7 h-7 rounded-full bg-surface-container-high flex items-center justify-center">
                      <Circle size={14} strokeWidth={2} className="text-on-surface-variant/30" />
                    </div>
                  )}
                </div>

                {/* Contenu */}
                <div>
                  <h3 className={`font-body font-semibold text-sm ${
                    step.status === 'pending' ? 'text-on-surface-variant/50' : 'text-on-surface'
                  }`}>
                    {step.label}
                  </h3>
                  <p className={`font-body text-xs mt-0.5 ${
                    step.status === 'in_progress' ? 'text-primary font-medium' : 'text-on-surface-variant/50'
                  }`}>
                    {step.detail}
                  </p>

                  {/* Barre de progression */}
                  {step.status === 'in_progress' && step.progress !== undefined && (
                    <div className="mt-3 h-2.5 bg-surface-container-high rounded-full overflow-hidden w-80">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-500"
                        style={{ width: `${step.progress}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Temps restant */}
        <div className="mt-8 flex items-center justify-center gap-2 text-on-surface-variant">
          <Clock size={16} strokeWidth={1.5} />
          <p className="font-body text-sm">
            Temps estimé restant : <span className="font-semibold">~2 minutes</span>
          </p>
        </div>
      </div>

      {/* Message navigation */}
      <p className="mt-6 text-center text-xs text-on-surface-variant/50 font-body">
        Vous pouvez naviguer ailleurs — la recréation continue en arrière-plan
      </p>

      {/* Dev : bouton pour aller au résultat */}
      <div className="mt-6 text-center">
        <button
          onClick={() => navigate('/clone/result')}
          className="text-xs font-body text-primary/60 hover:text-primary underline transition-colors"
        >
          [Dev] Voir le résultat →
        </button>
      </div>
    </div>
  )
}
