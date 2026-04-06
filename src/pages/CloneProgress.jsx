import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { CheckCircle2, Loader2, Circle, Clock, XCircle, Download, Sparkles, Zap, Volume2 } from 'lucide-react'

function StepIcon({ status }) {
  if (status === 'done') return <div className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center"><CheckCircle2 size={16} className="text-white" /></div>
  if (status === 'running') return <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center"><Loader2 size={16} className="text-white animate-spin" /></div>
  if (status === 'error') return <div className="w-7 h-7 rounded-full bg-error flex items-center justify-center"><XCircle size={16} className="text-white" /></div>
  return <div className="w-7 h-7 rounded-full bg-surface-container-high flex items-center justify-center"><Circle size={14} className="text-on-surface-variant/30" /></div>
}

export default function CloneProgress() {
  const navigate = useNavigate()
  const location = useLocation()
  const { video, apiKeys, mode, model, supabase_url, supabase_key } = location.state || {}

  const [steps, setSteps] = useState([])
  const [currentStep, setCurrentStep] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [isRunning, setIsRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  // Timer pour le compteur de temps
  useEffect(() => {
    if (!isRunning) return
    const interval = setInterval(() => setElapsed(e => e + 1), 1000)
    return () => clearInterval(interval)
  }, [isRunning])

  // Lancer le SSE au mount
  useEffect(() => {
    if (!apiKeys || !video) {
      setError('Paramètres manquants. Retournez à la page de configuration.')
      return
    }
    startRecreation()
  }, [])

  const startRecreation = async () => {
    setIsRunning(true)
    setSteps([])
    setResult(null)
    setError(null)
    setElapsed(0)

    // video_analysis_id pas toujours dispo — on envoie 'none' et le backend gèrera
    const videoAnalysisId = video?.analysisId || 'none'

    try {
      const response = await fetch('/api/recreate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
        body: JSON.stringify({
          video_analysis_id: videoAnalysisId,
          mode: mode || 'faithful',
          model: model || 'seedance_1.5',
          clips: 'all',
          api_keys: apiKeys,
          supabase_url: supabase_url || '',
          supabase_key: supabase_key || '',
        }),
      })

      // Erreur JSON (validation body)
      const contentType = response.headers.get('content-type')
      if (contentType?.includes('application/json')) {
        const data = await response.json()
        setError(data.error || 'Erreur de validation')
        setIsRunning(false)
        return
      }

      // Lire le flux SSE
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const event = JSON.parse(line.slice(6))
              setSteps(prev => {
                // Remplacer l'étape existante ou ajouter
                const existing = prev.findIndex(s => s.step === event.step && s.label === event.label)
                if (existing >= 0) { const next = [...prev]; next[existing] = event; return next }
                return [...prev, event]
              })
              setCurrentStep(event)

              if (event.status === 'done' && event.final_video_url) {
                setResult({ job_id: event.job_id, final_video_url: event.final_video_url, clips_urls: event.clips_urls || [] })
              }
              if (event.status === 'error') {
                setError(event.error || event.label || 'Erreur')
              }
            } catch { /* SSE malformé */ }
          }
        }
      }
    } catch (err) {
      setError(`Connexion perdue : ${err.message}`)
    }

    setIsRunning(false)
  }

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  const modeLabel = mode === 'smart' ? 'Mode Intelligent' : 'Mode Fidèle'
  const modelLabel = { 'seedance_1.5': 'Seedance 1.5 Pro', 'seedance_2.0': 'Seedance 2.0', 'kling_3.0': 'Kling 3.0', 'grok_imagine': 'Grok Imagine' }[model] || model

  return (
    <div className="max-w-2xl mx-auto">
      {/* Breadcrumb */}
      <p className="text-xs font-body text-on-surface-variant/50 uppercase tracking-wider mb-1">
        Recréer &gt; {video?.account || '...'} &gt; <span className="text-primary">Génération en cours</span>
      </p>

      <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight mb-8">
        RECRÉATION EN COURS
      </h1>

      {/* Badges config */}
      <div className="flex items-center justify-center gap-3 mb-10">
        <span className="flex items-center gap-1.5 bg-surface-container-lowest shadow-ambient px-4 py-2 rounded-full text-xs font-body font-medium text-on-surface">
          <Sparkles size={14} strokeWidth={1.5} className="text-primary" />
          {modeLabel}
        </span>
        <span className="flex items-center gap-1.5 bg-surface-container-lowest shadow-ambient px-4 py-2 rounded-full text-xs font-body font-medium text-on-surface">
          <Zap size={14} strokeWidth={1.5} className="text-primary" />
          {modelLabel}
        </span>
        <span className="flex items-center gap-1.5 bg-surface-container-lowest shadow-ambient px-4 py-2 rounded-full text-xs font-body font-medium text-on-surface">
          <Volume2 size={14} strokeWidth={1.5} className="text-primary" />
          Audio original conservé
        </span>
        {(() => {
          const dur = video?.duration || video?.raw?.videoMeta?.duration || video?.raw?.video?.duration || 0
          if (!dur) return null
          const m = Math.floor(dur / 60)
          const s = Math.floor(dur % 60)
          return (
            <span className="flex items-center gap-1.5 bg-surface-container-lowest shadow-ambient px-4 py-2 rounded-full text-xs font-body font-medium text-on-surface">
              <Clock size={14} strokeWidth={1.5} className="text-primary" />
              {m}:{String(s).padStart(2, '0')}
            </span>
          )
        })()}
      </div>

      {/* Stepper SSE */}
      <div className="bg-surface-container-lowest rounded-xl p-10 shadow-ambient">
        {steps.length > 0 ? (
          <div className="relative pl-8">
            {steps.map((step, i) => {
              const isLast = i === steps.length - 1
              return (
                <div key={`${step.step}-${step.label}-${i}`} className="relative pb-8 last:pb-0">
                  {!isLast && (
                    <div className={`absolute left-[-20px] top-8 w-0.5 h-full ${
                      step.status === 'done' ? 'bg-green-500' :
                      step.status === 'running' ? 'bg-gradient-to-b from-primary to-outline-variant/20' :
                      'border-l-2 border-dashed border-outline-variant/20'
                    }`} />
                  )}
                  <div className="absolute left-[-32px] top-0">
                    <StepIcon status={step.status} />
                  </div>
                  <div>
                    <h3 className={`font-body font-semibold text-sm ${
                      step.status === 'error' ? 'text-error' :
                      step.status === 'done' ? 'text-on-surface' :
                      step.status === 'running' ? 'text-on-surface' :
                      'text-on-surface-variant/50'
                    }`}>
                      {step.label}
                    </h3>
                    {step.error && <p className="font-body text-xs text-error mt-0.5">{step.error}</p>}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="flex items-center justify-center gap-3 py-8">
            <Loader2 size={20} className="animate-spin text-primary" />
            <p className="font-body text-sm text-on-surface-variant">Démarrage de la recréation...</p>
          </div>
        )}

        {/* Temps écoulé */}
        {isRunning && (
          <div className="mt-8 flex items-center justify-center gap-2 text-on-surface-variant">
            <Clock size={16} strokeWidth={1.5} />
            <p className="font-body text-sm">
              Temps écoulé : <span className="font-semibold">{formatTime(elapsed)}</span>
            </p>
          </div>
        )}
      </div>

      {/* Erreur */}
      {error && !isRunning && (
        <div className="mt-6 bg-error-container rounded-xl p-5 flex items-start gap-3">
          <XCircle size={18} className="text-error shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-on-error-container font-body font-medium">{error}</p>
            <button onClick={() => navigate('/clone', { state: { video } })} className="mt-2 text-xs text-primary font-body font-medium hover:underline">
              Retour à la configuration
            </button>
          </div>
        </div>
      )}

      {/* Résultats */}
      {result && (
        <div className="mt-6 space-y-4">
          {/* Clips individuels */}
          {result.clips_urls?.filter(Boolean).length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {result.clips_urls.filter(Boolean).map((url, i) => (
                <div key={i} className="bg-surface-container-lowest rounded-xl p-3 shadow-ambient">
                  <video src={url} className="w-full rounded-lg aspect-video bg-black" controls muted playsInline />
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs font-body text-on-surface-variant">Clip {i + 1}</span>
                    <a href={url} download className="flex items-center gap-1 text-xs font-body text-primary hover:underline">
                      <Download size={12} /> Télécharger
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Vidéo finale */}
          {result.final_video_url && (
            <div className="bg-surface-container-lowest rounded-xl p-4 shadow-ambient border-2 border-primary/20">
              <video src={result.final_video_url} className="w-full rounded-lg aspect-video bg-black" controls playsInline />
              <div className="flex items-center justify-between mt-3">
                <span className="font-body font-medium text-sm text-on-surface">Vidéo finale</span>
                <a href={result.final_video_url} download className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-on-primary font-body font-medium text-sm px-4 py-2 rounded-lg transition-colors">
                  <Download size={14} /> Télécharger
                </a>
              </div>
            </div>
          )}

          {/* Actions post-recréation */}
          <div className="flex items-center justify-center gap-4 pt-2">
            <button onClick={() => navigate('/publication')} className="bg-primary hover:bg-primary/90 text-on-primary font-body font-medium text-sm px-6 py-2.5 rounded-lg transition-colors">
              Publier sur TikTok
            </button>
            <button onClick={() => navigate('/clone', { state: { video } })} className="text-sm text-on-surface-variant font-body hover:text-on-surface transition-colors">
              Recréer à nouveau
            </button>
          </div>
        </div>
      )}

      {/* Message arrière-plan */}
      {isRunning && (
        <p className="mt-6 text-center text-xs text-on-surface-variant/50 font-body">
          Vous pouvez naviguer ailleurs — la recréation continue en arrière-plan
        </p>
      )}
    </div>
  )
}
