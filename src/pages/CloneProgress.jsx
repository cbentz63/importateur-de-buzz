import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { CheckCircle2, Loader2, Circle, Clock, XCircle, Download, Sparkles, Zap, Volume2 } from 'lucide-react'

function StepIcon({ status }) {
  if (status === 'done') return <div className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center"><CheckCircle2 size={16} className="text-white" /></div>
  if (status === 'running') return <div className="w-7 h-7 rounded-full bg-orange-500 flex items-center justify-center"><Loader2 size={16} className="text-white animate-spin" /></div>
  if (status === 'error') return <div className="w-7 h-7 rounded-full bg-red-500 flex items-center justify-center"><XCircle size={16} className="text-white" /></div>
  return <div className="w-7 h-7 rounded-full bg-gray-400 flex items-center justify-center"><Circle size={14} className="text-white/50" /></div>
}

export default function CloneProgress() {
  const navigate = useNavigate()
  const location = useLocation()
  const { video, analysisId, apiKeys, keepAudio, targetLanguage, mode, model, supabase_url, supabase_key, brandProfile, brandProposal } = location.state || {}

  const [steps, setSteps] = useState([])
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [isRunning, setIsRunning] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [jobId, setJobId] = useState(null)
  const pollingRef = useRef(null)
  const hasLaunched = useRef(false)

  // Timer pour le compteur de temps
  useEffect(() => {
    if (!isRunning) return
    const interval = setInterval(() => setElapsed(e => e + 1), 1000)
    return () => clearInterval(interval)
  }, [isRunning])

  // Lancer la recréation au mount (guard contre double exécution StrictMode)
  useEffect(() => {
    if (hasLaunched.current) return
    hasLaunched.current = true
    if (!apiKeys || !video) {
      setError('Paramètres manquants. Retournez à la page de configuration.')
      return
    }
    startRecreation()
    return () => { if (pollingRef.current) clearInterval(pollingRef.current) }
  }, [])

  const startRecreation = async () => {
    setIsRunning(true)
    setSteps([])
    setResult(null)
    setError(null)
    setElapsed(0)

    const videoAnalysisId = analysisId || 'none'
    const tiktokUrl = video?.videoUrl || video?.raw?.webVideoUrl || ''
    console.log('🚀 Pipeline launched (single) — id:', videoAnalysisId, '| tiktok_url:', tiktokUrl)

    try {
      // POST /api/recreate → { job_id }
      const response = await fetch('/api/recreate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video_analysis_id: videoAnalysisId,
          tiktok_url: tiktokUrl,
          mode: mode || 'faithful',
          model: model || 'seedance_1.5',
          clips: 'all',
          keep_audio: keepAudio !== false,
          target_language: targetLanguage || 'fr',
          gemini_key: localStorage.getItem('gemini_key') || '',
          api_keys: apiKeys,
          supabase_url: supabase_url || '',
          supabase_key: supabase_key || '',
          ...(brandProfile ? { brand_brief: brandProfile } : {}),
          ...(brandProposal ? { brand_proposal: brandProposal } : {}),
        }),
      })

      const data = await response.json()
      if (!response.ok || data.error) {
        setError(data.error || `Erreur ${response.status}`)
        setIsRunning(false)
        return
      }

      console.log('[CloneProgress] Job créé:', data.job_id)
      setJobId(data.job_id)

      // Démarrer le polling toutes les 2s
      pollingRef.current = setInterval(() => pollStatus(data.job_id), 2000)
    } catch (err) {
      setError(`Connexion perdue : ${err.message}`)
      setIsRunning(false)
    }
  }

  const pollStatus = async (id) => {
    try {
      const res = await fetch(`/api/recreate/status?job_id=${id}&supabase_url=${encodeURIComponent(supabase_url || '')}&supabase_key=${encodeURIComponent(supabase_key || '')}`)
      if (!res.ok) return

      const data = await res.json()
      const progressSteps = data.progress_data?.steps || []
      setSteps(progressSteps)

      // Job terminé
      if (data.status === 'done') {
        clearInterval(pollingRef.current)
        pollingRef.current = null
        setIsRunning(false)
        if (data.final_video_url) {
          setResult({ final_video_url: data.final_video_url, clips_urls: data.clips_urls || [] })
        }
      }

      // Job en erreur
      if (data.status === 'error') {
        clearInterval(pollingRef.current)
        pollingRef.current = null
        setIsRunning(false)
        setError(data.error_message || 'Erreur de recréation')
      }
    } catch {
      // Erreur réseau ponctuelle — on continue de poll
    }
  }

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  const modeLabel = mode === 'smart' ? 'Mode Intelligent' : mode === 'brand' ? 'Mode Marque' : 'Mode Fidèle'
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
        {keepAudio && (
          <span className="flex items-center gap-1.5 bg-surface-container-lowest shadow-ambient px-4 py-2 rounded-full text-xs font-body font-medium text-on-surface">
            <Volume2 size={14} strokeWidth={1.5} className="text-primary" />
            Audio original conservé
          </span>
        )}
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

      {/* Stepper */}
      <div className="bg-surface-container-lowest rounded-xl p-10 shadow-ambient">
        {steps.length > 0 ? (
          <div className="relative pl-8">
            {/* Dédupliquer : garder la dernière entrée par numéro d'étape */}
            {(() => {
              const seen = new Map()
              for (const s of steps) seen.set(s.step, s)
              return [...seen.values()]
            })().map((step, i, arr) => {
              const isLast = i === arr.length - 1
              return (
                <div key={`${step.step}-${i}`} className="relative pb-8 last:pb-0">
                  {!isLast && (
                    <div className={`absolute left-[-20px] top-8 w-0.5 h-full ${
                      step.status === 'done' ? 'bg-green-500' : 'bg-gray-300'
                    }`} />
                  )}
                  <div className="absolute left-[-32px] top-0">
                    <StepIcon status={step.status} />
                  </div>
                  <div>
                    <h3 className={`font-body font-semibold text-sm ${
                      step.status === 'error' ? 'text-red-500' :
                      step.status === 'done' ? 'text-on-surface' :
                      step.status === 'running' ? 'text-on-surface' :
                      'text-on-surface-variant/50'
                    }`}>
                      {step.label}
                    </h3>
                    {step.error && <p className="font-body text-xs text-red-500 mt-0.5">{step.error}</p>}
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
                    <a href={url.includes('/upload/') ? url.replace('/upload/', '/upload/fl_attachment/') : url} download={`clip-${i + 1}.mp4`} className="flex items-center gap-1 text-xs font-body text-primary hover:underline">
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
                <a href={result.final_video_url.includes('/upload/') ? result.final_video_url.replace('/upload/', '/upload/fl_attachment/') : result.final_video_url} download="video-finale.mp4" className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-on-primary font-body font-medium text-sm px-4 py-2 rounded-lg transition-colors">
                  <Download size={14} /> Télécharger
                </a>
              </div>
            </div>
          )}

          {/* Actions post-recréation */}
          <div className="flex items-center justify-center gap-4 pt-2">
            <button onClick={() => navigate('/videos')} className="bg-primary hover:bg-primary/90 text-on-primary font-body font-medium text-sm px-6 py-2.5 rounded-lg transition-colors">
              Retour aux vidéos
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
