import { useState, useEffect } from 'react'
import { Rocket, CheckCircle2, Loader2, XCircle, Circle, Download, Play } from 'lucide-react'
import { useApiKeyGuard } from '../../hooks/useApiKeyGuard'
import MissingKeysToast from '../MissingKeysToast'

const MODELS = [
  { value: 'seedance_1.5', label: 'Seedance 1.5 Pro' },
  { value: 'seedance_2.0', label: 'Seedance 2.0' },
  { value: 'kling_3.0', label: 'Kling 3.0' },
  { value: 'grok_imagine', label: 'Grok Imagine' },
]

function formatTime(sec) {
  if (sec == null) return '?'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

function StepIcon({ status }) {
  if (status === 'done') return <CheckCircle2 size={16} className="text-rp-success shrink-0" />
  if (status === 'running') return <Loader2 size={16} className="text-rp-accent animate-spin shrink-0" />
  if (status === 'error') return <XCircle size={16} className="text-rp-danger shrink-0" />
  return <Circle size={16} className="text-rp-muted/40 shrink-0" />
}

export default function RecreatePanel({ videoAnalysisId, clips = [] }) {
  const [mode, setMode] = useState('faithful')
  const [model, setModel] = useState('seedance_1.5')
  const [selectedClips, setSelectedClips] = useState([])
  const [isRunning, setIsRunning] = useState(false)
  const [steps, setSteps] = useState([])
  const [currentStep, setCurrentStep] = useState(null)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [missingKeys, setMissingKeys] = useState(null)

  const { guardAndGetKeys } = useApiKeyGuard({ onMissingKeys: (m) => setMissingKeys(m) })

  // Sélectionner tous les clips au mount
  useEffect(() => {
    setSelectedClips(clips.map((_, i) => i))
  }, [clips.length])

  const toggleClip = (idx) => {
    setSelectedClips(prev => prev.includes(idx) ? prev.filter(i => i !== idx) : [...prev, idx].sort())
  }

  const selectAll = () => setSelectedClips(clips.map((_, i) => i))
  const selectNone = () => setSelectedClips([])

  const handleLaunch = () => {
    if (selectedClips.length === 0 || isRunning) return
    const apiKeys = guardAndGetKeys()
    if (!apiKeys) return
    startRecreation(apiKeys)
  }

  const startRecreation = async (apiKeys) => {
    setIsRunning(true)
    setSteps([])
    setResult(null)
    setError(null)

    // Récupérer les identifiants Supabase depuis localStorage
    const supabaseUrl = localStorage.getItem('supabase_url') || ''
    const supabaseKey = localStorage.getItem('supabase_anon_key') || ''

    try {
      const response = await fetch('/api/recreate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' },
        body: JSON.stringify({
          video_analysis_id: videoAnalysisId,
          mode,
          model,
          clips: selectedClips,
          api_keys: apiKeys,
          supabase_url: supabaseUrl,
          supabase_key: supabaseKey,
        }),
      })

      // Erreur JSON (validation)
      const contentType = response.headers.get('content-type')
      if (contentType?.includes('application/json')) {
        const data = await response.json()
        setError(data.error || 'Erreur inconnue')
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
              setSteps(prev => [...prev, event])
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

  // Labels des étapes attendues (pour afficher les étapes futures en gris)
  const EXPECTED_STEPS = ['Validation des clés API', 'Chargement de l\'analyse', 'Extraction des frames', 'Adaptation des prompts', 'Génération des clips', 'Assemblage final']

  return (
    <div className="bg-rp-bg2 rounded-2xl p-6 border border-rp-border shadow-rp animate-fade-in-up mb-6">
      {/* Header */}
      <div className="flex items-center gap-2 mb-5">
        <Rocket size={20} className="text-rp-accent" />
        <h3 className="font-rp font-bold text-lg text-rp-text">Recréer cette vidéo</h3>
      </div>

      {/* Config (grisée si running) */}
      <div className={isRunning ? 'opacity-50 pointer-events-none' : ''}>
        {/* Mode */}
        <div className="mb-4">
          <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-2">Mode</p>
          <div className="flex items-center gap-2">
            {[{ v: 'faithful', l: 'Fidèle' }, { v: 'smart', l: 'Intelligente' }].map(({ v, l }) => (
              <button key={v} onClick={() => setMode(v)}
                className={`px-4 py-2 rounded-xl text-sm font-rp font-medium transition-colors ${mode === v ? 'bg-rp-accent text-white' : 'bg-rp-bg text-rp-text2 border border-rp-border hover:bg-rp-bg3'}`}>
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Modèle */}
        <div className="mb-4">
          <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-2">Modèle IA</p>
          <select value={model} onChange={(e) => setModel(e.target.value)}
            className="px-4 py-2.5 rounded-xl bg-rp-bg border border-rp-border text-sm font-rp text-rp-text outline-none focus:ring-2 focus:ring-rp-accent/40 w-full max-w-xs">
            {MODELS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>

        {/* Clips */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider">Clips à recréer</p>
            <div className="flex items-center gap-2">
              <button onClick={selectAll} className="text-[10px] font-rp text-rp-accent hover:underline">Tout sélectionner</button>
              <span className="text-rp-muted/30">|</span>
              <button onClick={selectNone} className="text-[10px] font-rp text-rp-muted hover:text-rp-text2 hover:underline">Tout désélectionner</button>
            </div>
          </div>
          <div className="space-y-1.5">
            {clips.map((clip, i) => {
              const start = clip.start_time_sec ?? clip.start_sec ?? 0
              const end = clip.end_time_sec ?? clip.end_sec ?? start + 5
              const desc = (clip.i2v_prompt_canonical_en || clip.main_prompt || '').slice(0, 60)
              return (
                <label key={i} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-rp-bg3/50 cursor-pointer transition-colors">
                  <input type="checkbox" checked={selectedClips.includes(i)} onChange={() => toggleClip(i)}
                    className="w-4 h-4 rounded accent-orange-500" />
                  <span className="font-rp-mono text-xs text-rp-cyan shrink-0">Clip {i + 1}</span>
                  <span className="font-rp-mono text-xs text-rp-muted shrink-0">{formatTime(start)}→{formatTime(end)}</span>
                  <span className="text-xs text-rp-text2 font-rp truncate">{desc}{desc.length >= 60 ? '...' : ''}</span>
                </label>
              )
            })}
          </div>
        </div>

        {/* Bouton lancer */}
        <button onClick={handleLaunch}
          disabled={selectedClips.length === 0 || isRunning}
          className="w-full bg-rp-accent hover:bg-rp-accent/90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-rp font-bold text-sm py-3 rounded-xl transition-colors flex items-center justify-center gap-2">
          <Rocket size={16} />
          {isRunning ? 'Recréation en cours...' : `🚀 Lancer la recréation (${selectedClips.length} clip${selectedClips.length > 1 ? 's' : ''})`}
        </button>
      </div>

      {/* Stepper SSE */}
      {steps.length > 0 && (
        <div className="mt-6 pt-5 border-t border-rp-border">
          <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-3">Progression</p>
          <div className="space-y-2">
            {/* Étapes reçues */}
            {steps.filter((s, i, arr) => {
              // Dédupliquer par step number — garder la dernière version
              return !arr.slice(i + 1).some(next => next.step === s.step && next.label !== s.label)
            }).map((s, i) => (
              <div key={i} className="flex items-center gap-2.5 animate-fade-in-up">
                <StepIcon status={s.status} />
                <span className={`text-sm font-rp ${s.status === 'error' ? 'text-rp-danger' : s.status === 'done' ? 'text-rp-success' : 'text-rp-text'}`}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Erreur */}
      {error && !isRunning && (
        <div className="mt-4 bg-rp-danger/10 border border-rp-danger/20 rounded-xl p-4 flex items-start gap-2">
          <XCircle size={16} className="text-rp-danger shrink-0 mt-0.5" />
          <p className="text-sm text-rp-danger font-rp">{error}</p>
        </div>
      )}

      {/* Résultats */}
      {result && (
        <div className="mt-6 pt-5 border-t border-rp-border">
          <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-3">Résultats</p>

          {/* Clips individuels */}
          {result.clips_urls?.filter(Boolean).length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
              {result.clips_urls.filter(Boolean).map((url, i) => (
                <div key={i} className="bg-rp-bg rounded-xl p-3 border border-rp-border">
                  <video src={url} className="w-full rounded-lg aspect-video bg-black" controls muted playsInline />
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs font-rp text-rp-muted">Clip {i + 1}</span>
                    <a href={url} download className="flex items-center gap-1 text-xs font-rp text-rp-accent hover:underline">
                      <Download size={12} /> Télécharger
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Vidéo finale */}
          {result.final_video_url && (
            <div className="bg-rp-bg rounded-xl p-4 border-2 border-rp-accent/30">
              <video src={result.final_video_url} className="w-full rounded-lg aspect-video bg-black" controls playsInline />
              <div className="flex items-center justify-between mt-3">
                <span className="font-rp font-medium text-sm text-rp-text">Vidéo finale</span>
                <a href={result.final_video_url} download
                  className="flex items-center gap-2 bg-rp-accent hover:bg-rp-accent/90 text-white font-rp font-medium text-sm px-4 py-2 rounded-xl transition-colors">
                  <Download size={14} /> Télécharger
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MissingKeysToast auto-contenu */}
      {missingKeys && <MissingKeysToast missing={missingKeys} onClose={() => setMissingKeys(null)} />}
    </div>
  )
}
