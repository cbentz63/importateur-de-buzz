import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Download, Zap, Eye, Loader2, CheckCircle2, XCircle, ChevronDown, ChevronRight, Copy, Check, Sparkles, ExternalLink, AlertTriangle, Search } from 'lucide-react'
import ScoreCircle from '../components/ScoreCircle'
import { runAnalysisPipeline } from '../utils/gemini'

function formatNumber(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return String(n)
}

// ─── Badge de confiance ───
function ConfidenceBadge({ confidence }) {
  if (confidence === 'high') return <span className="text-green-600 text-xs" title="Confiance élevée">✅</span>
  if (confidence === 'medium') return <span className="bg-orange-100 text-orange-700 text-[9px] font-body font-bold px-1.5 py-0.5 rounded-full">⚠️ Estimation</span>
  if (confidence === 'low') return <span className="bg-red-100 text-red-700 text-[9px] font-body font-bold px-1.5 py-0.5 rounded-full">🔍 À vérifier</span>
  return null
}

// ─── Stepper 8 étapes ───
function AnalysisStepper({ step }) {
  const steps = [
    '📥 Téléchargement vidéo',
    '☁️ Upload vers Gemini',
    '⏳ Traitement vidéo',
    '🔍 Analyse technique IA',
    '🎬 Prompts de clonage',
    '📝 Autopsie du Buzz',
    '⚙️ Adaptation modèles',
    '✅ Rapport prêt',
  ]

  return (
    <div className="max-w-md mx-auto py-12">
      <div className="relative pl-8">
        {steps.map((label, i) => {
          const isDone = i < step.index
          const isCurrent = i === step.index
          return (
            <div key={i} className="relative pb-5 last:pb-0">
              {i < steps.length - 1 && (
                <div className={`absolute left-[-20px] top-7 w-0.5 h-full ${isDone ? 'bg-green-500' : isCurrent ? 'bg-primary/30' : 'border-l-2 border-dashed border-outline-variant/20'}`} />
              )}
              <div className="absolute left-[-32px] top-0.5">
                {isDone ? (
                  <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center"><CheckCircle2 size={14} className="text-white" /></div>
                ) : isCurrent ? (
                  <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center"><Loader2 size={14} className="text-white animate-spin" /></div>
                ) : (
                  <div className="w-6 h-6 rounded-full bg-surface-container-high" />
                )}
              </div>
              <p className={`text-sm font-body ${isDone ? 'text-green-600' : isCurrent ? 'text-on-surface font-medium' : 'text-on-surface-variant/40'}`}>
                {label}
                {isCurrent && step.extra && <span className="ml-1 text-primary">({step.extra})</span>}
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Accordéon ───
function Section({ title, confidence, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="bg-surface-container-lowest rounded-xl shadow-ambient overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-6 py-4 hover:bg-surface-container/20 transition-colors">
        <div className="flex items-center gap-2">
          <h3 className="font-headline font-black text-sm text-on-surface tracking-tight">{title}</h3>
          {confidence && <ConfidenceBadge confidence={confidence} />}
        </div>
        {open ? <ChevronDown size={18} className="text-on-surface-variant/50" /> : <ChevronRight size={18} className="text-on-surface-variant/50" />}
      </button>
      {open && <div className="px-6 pb-5">{children}</div>}
    </div>
  )
}

// ─── Bloc code copiable ───
function CopyBlock({ text }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => { navigator.clipboard.writeText(text).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  return (
    <div className="relative bg-surface-container-highest/50 rounded-lg p-3 mt-2">
      <pre className="text-xs font-body text-on-surface whitespace-pre-wrap break-words">{text}</pre>
      <button onClick={handleCopy} className="absolute top-2 right-2 text-on-surface-variant/30 hover:text-primary transition-colors">
        {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
      </button>
    </div>
  )
}

// ─── Rendu Markdown ───
function RenderMarkdown({ text }) {
  if (!text) return null
  const html = text
    .replace(/^# (.+)$/gm, '<h1 class="font-headline font-black text-2xl text-on-surface tracking-tight mt-4 mb-3">$1</h1>')
    .replace(/^## (.+)$/gm, '<h2 class="font-headline font-black text-lg text-on-surface tracking-tight mt-6 mb-2">$1</h2>')
    .replace(/^### (.+)$/gm, '<h3 class="font-body font-semibold text-base text-on-surface mt-4 mb-1">$1</h3>')
    .replace(/`([^`]+)`/g, '<code class="bg-surface-container-high/50 text-on-surface px-1.5 py-0.5 rounded text-xs font-mono">$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong class="text-on-surface font-semibold">$1</strong>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 mb-1">$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4 mb-1"><strong class="text-on-surface">$1.</strong> $2</li>')
    .replace(/✅/g, '<span class="text-green-600">✅</span>')
    .replace(/❌/g, '<span class="text-red-500">❌</span>')
    .replace(/\n/g, '<br />')
  return <div className="font-body text-sm text-on-surface-variant leading-relaxed [&_h1]:text-on-surface [&_h2]:text-on-surface [&_strong]:text-on-surface" dangerouslySetInnerHTML={{ __html: html }} />
}

// ─── Grille clé/valeur ───
function KVGrid({ data, exclude = [] }) {
  if (!data) return null
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      {Object.entries(data).filter(([k]) => !exclude.includes(k) && k !== 'confidence').map(([k, v]) => (
        <div key={k} className="bg-surface-container/50 rounded-lg p-3">
          <p className="text-[10px] font-body text-on-surface-variant/60 uppercase tracking-wider">{k.replace(/_/g, ' ')}</p>
          <p className="font-body font-medium text-sm text-on-surface mt-0.5">{typeof v === 'boolean' ? (v ? 'Oui' : 'Non') : String(v)}</p>
        </div>
      ))}
    </div>
  )
}

export default function Analysis() {
  const navigate = useNavigate()
  const location = useLocation()
  const video = location.state?.video
  const [step, setStep] = useState({ index: 0, label: '', extra: '', total: 8 })
  const [analyzing, setAnalyzing] = useState(false)
  const [analysis, setAnalysis] = useState(null)
  const [cloning, setCloning] = useState(null)
  const [modelVariants, setModelVariants] = useState(null)
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('autopsy')

  useEffect(() => {
    if (!video?.videoUrl && !video?.raw?.webVideoUrl) return
    startAnalysis()
  }, [])

  const startAnalysis = async () => {
    const tiktokUrl = video.videoUrl || video.raw?.webVideoUrl
    if (!tiktokUrl) { setError('URL TikTok introuvable.'); return }

    setAnalyzing(true)
    setError('')

    const videoInfoPayload = {
      account: video.account, views: video.views, likes: video.likes,
      shares: video.shares, saves: video.saves, score: video.score,
      coverUrl: video.thumbnail, webVideoUrl: tiktokUrl,
    }

    const result = await runAnalysisPipeline(tiktokUrl, videoInfoPayload, {
      onStep: (s) => setStep(s),
    })

    if (result.error) {
      setError(result.error)
    }
    if (result.analysis) setAnalysis(result.analysis)
    if (result.cloning) setCloning(result.cloning)
    if (result.modelVariants) setModelVariants(result.modelVariants)
    if (result.summary) setSummary(result.summary)
    setAnalyzing(false)
  }

  if (!video) {
    return (
      <div className="max-w-4xl mx-auto py-12 text-center">
        <p className="text-on-surface-variant font-body">Aucune vidéo sélectionnée.</p>
        <button onClick={() => navigate('/videos')} className="mt-4 text-primary font-body font-medium hover:underline">Retour aux vidéos</button>
      </div>
    )
  }

  // Extraire les données — résilient aux variations de clés Gemini
  const a = analysis || {}
  const overview = a.overview || a.video_overview || null
  const hook = a.hook_analysis || a.hook || null
  const narrative = a.narrative_structure || a.narrative || null
  const characters = a.characters || a.character_bible?.characters || a.character_bible || null
  const scenes = a.scenes || null
  const shots = a.shot_breakdown || a.shots || a.shot_list || null
  const audio = a.audio_direction || a.audio_analysis || a.audio || null
  const rhythm = a.rhythm_editing || a.editing_rhythm || a.rhythm || null
  const retention = a.retention_mechanics || a.retention || null
  const engagement = a.engagement_levers || a.engagement_drivers || a.engagement || null
  const cloneStrategy = a.clone_strategy || a.cloning_strategy || null
  const quality = a.quality_uncertainties || a.quality || null
  const clipPrompts = cloning?.cloning_prompts || cloning?.clips || null
  const brandAdapt = cloning?.brand_adaptation || null

  // Debug : loguer les sections trouvées vs manquantes
  const sectionMap = { overview, hook, narrative, characters, scenes, shots, audio, rhythm, retention, engagement, cloneStrategy, quality }
  const found = Object.entries(sectionMap).filter(([, v]) => v).map(([k]) => k)
  const missing = Object.entries(sectionMap).filter(([, v]) => !v).map(([k]) => k)
  if (analysis && !analyzing) {
    console.log('=== RAPPORT V3 — Sections trouvées ===', found)
    if (missing.length > 0) console.warn('=== RAPPORT V3 — Sections MANQUANTES ===', missing, '| Clés disponibles:', Object.keys(a))
  }

  return (
    <div className="max-w-4xl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1 text-xs font-body uppercase tracking-wider mb-1">
        <button onClick={() => navigate('/videos')} className="text-on-surface-variant/50 hover:text-primary transition-colors">Vidéos</button>
        <span className="text-on-surface-variant/30">&gt;</span>
        <span className="text-on-surface-variant/50">{video.account}</span>
        <span className="text-on-surface-variant/30">&gt;</span>
        <span className="text-on-surface-variant font-medium">Rapport d'analyse</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">ANALYSE MARKETING</h1>
        {analysis && (
          <div className="flex items-center gap-3">
            <button onClick={() => {
              const md = summary || JSON.stringify(analysis, null, 2)
              const blob = new Blob([md], { type: 'text/markdown' })
              const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `analyse-${video.account}.md`; a.click()
            }} className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-body font-medium text-on-surface-variant hover:bg-surface-container transition-colors" style={{ border: '1.5px solid #d0d0d0' }}>
              <Download size={16} strokeWidth={1.5} /> Télécharger MD
            </button>
            <button onClick={() => navigate('/clone')} className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-on-primary font-body font-medium text-sm px-4 py-2.5 rounded-lg transition-colors">
              <Zap size={16} strokeWidth={1.5} /> Cloner cette vidéo
            </button>
          </div>
        )}
      </div>

      {/* Card récap vidéo */}
      <div className="bg-surface-container-lowest rounded-xl p-5 shadow-ambient flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          {video.thumbnail ? <img src={video.thumbnail} alt="" className="w-14 h-20 rounded-xl object-cover shrink-0" /> : <div className="w-14 h-20 rounded-xl bg-surface-container flex items-center justify-center shrink-0">🎬</div>}
          <div className="flex items-center gap-4 flex-wrap">
            <span className="font-body font-medium text-sm text-on-surface">{video.account}</span>
            {video.videoUrl && <a href={video.videoUrl} target="_blank" rel="noopener noreferrer" className="text-on-surface-variant/30 hover:text-primary transition-colors"><ExternalLink size={13} /></a>}
            <span className="flex items-center gap-1 text-sm text-on-surface-variant font-body"><Eye size={14} /> {formatNumber(video.views)} vues</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Score</span>
          <ScoreCircle score={video.score} size={42} details={video.scoreDetails} scoreType="priority" />
        </div>
      </div>

      {/* Stepper */}
      {analyzing && <AnalysisStepper step={step} />}

      {/* Erreur */}
      {error && !analyzing && (
        <div className="bg-error-container rounded-xl p-5 mb-6 flex items-start gap-3">
          <XCircle size={18} className="text-error shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-on-error-container font-body font-medium">{error}</p>
            <button onClick={startAnalysis} className="mt-2 text-xs text-primary font-body font-medium hover:underline">Réessayer l'analyse</button>
          </div>
        </div>
      )}

      {/* ─── Rapport ─── */}
      {analysis && !analyzing && (
        <>
          {/* Onglets */}
          <div className="flex items-center gap-6 mb-6">
            {['autopsy', 'technical', 'cloning'].map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`font-body text-sm pb-2 transition-colors ${activeTab === tab ? 'text-primary font-semibold border-b-2 border-primary' : 'text-on-surface-variant hover:text-on-surface'}`}>
                {tab === 'autopsy' ? 'Autopsie du Buzz' : tab === 'technical' ? 'Rapport technique' : 'Prompts de clonage'}
              </button>
            ))}
          </div>

          {/* ─── Onglet 1 : Autopsie du Buzz ─── */}
          {activeTab === 'autopsy' && (
            <div className="space-y-4">
              {summary ? (
                <div className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="font-headline font-black text-xl text-on-surface tracking-tight">Autopsie du Buzz</h2>
                    <span className="flex items-center gap-1.5 bg-primary/10 text-primary text-[10px] font-body font-semibold px-3 py-1.5 rounded-full uppercase tracking-wider">
                      <Sparkles size={12} /> Résumé IA
                    </span>
                  </div>
                  <RenderMarkdown text={summary} />
                </div>
              ) : (
                <div className="bg-surface-container rounded-xl p-8 text-center">
                  <p className="text-on-surface-variant font-body text-sm">Résumé non disponible.</p>
                </div>
              )}
              <p className="text-xs text-on-surface-variant/50 font-body flex items-center gap-1.5 px-2">
                <Sparkles size={12} /> Analysé avec Gemini 2.5 Flash
              </p>
            </div>
          )}

          {/* ─── Onglet 2 : Rapport technique V3 ─── */}
          {activeTab === 'technical' && (
            <div className="space-y-3">
              {/* Vue d'ensemble */}
              {overview && (
                <Section title="Vue d'ensemble" confidence={overview.confidence} defaultOpen>
                  <div className="space-y-3">
                    <p className="font-body text-sm text-on-surface"><strong>Moteur dominant :</strong> {overview.dominant_engine_fr || overview.dominant_engine || overview.category || '—'}</p>
                    <p className="font-body text-sm text-on-surface-variant">{overview.summary_fr || overview.summary || overview.mood || ''}</p>
                    <KVGrid data={{
                      type: overview.video_type || '—',
                      durée: overview.duration_sec ? `${overview.duration_sec}s` : (overview.duration_seconds ? `${overview.duration_seconds}s` : '—'),
                      production: overview.estimated_production_level || '—',
                      modèle: overview.recommended_clone_model || '—',
                      audio: overview.audio_strategy || '—',
                    }} />
                    {(overview.recommended_clone_model_rationale_fr || overview.audio_strategy_rationale_fr) && (
                      <p className="text-xs text-on-surface-variant/60 font-body mt-2">{overview.recommended_clone_model_rationale_fr || overview.audio_strategy_rationale_fr}</p>
                    )}
                  </div>
                </Section>
              )}

              {/* Hook */}
              {hook && (
                <Section title="Analyse du Hook" confidence={hook.confidence}>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      {hook.hook_score != null && (
                        <span className={`text-xs font-body font-bold px-2.5 py-1 rounded-full ${
                          hook.hook_score >= 70 ? 'bg-green-100 text-green-700' : hook.hook_score >= 7 ? 'bg-green-100 text-green-700' :
                          hook.hook_score >= 40 ? 'bg-orange-100 text-orange-700' : hook.hook_score >= 4 ? 'bg-orange-100 text-orange-700' :
                          'bg-surface-container-high text-on-surface-variant'
                        }`}>
                          Hook {hook.hook_score}{hook.hook_score <= 10 ? '/10' : '/100'}
                        </span>
                      )}
                      <span className="text-xs font-body text-on-surface-variant">{hook.hook_type || ''}</span>
                    </div>
                    <p className="font-body text-sm text-on-surface-variant">{hook.hook_mechanic_fr || hook.description || hook.hook_mechanic_en || ''}</p>
                    {(hook.scroll_stop_element_fr || hook.psychological_trigger) && (
                      <p className="text-xs text-on-surface-variant/60 font-body"><strong>Scroll-stop :</strong> {hook.scroll_stop_element_fr || hook.psychological_trigger}</p>
                    )}
                  </div>
                </Section>
              )}

              {/* Structure narrative */}
              {narrative && (
                <Section title="Structure narrative" confidence={narrative.confidence}>
                  <p className="font-body text-sm text-on-surface mb-2"><strong>Formule :</strong> <code className="bg-surface-container-high/50 px-2 py-0.5 rounded text-xs font-mono">{narrative.skeleton_abstract_fr || narrative.type || '—'}</code></p>
                  <p className="font-body text-sm text-on-surface-variant">{narrative.tension_curve_fr || narrative.loop_potential || ''}</p>
                  {(narrative.skeleton_steps?.length > 0 || narrative.beats?.length > 0) && (
                    <div className="mt-3 flex items-center gap-2 flex-wrap">
                      {(narrative.skeleton_steps || narrative.beats?.map((b, i) => ({ step_label_fr: b, start_sec: '', end_sec: '' })) || []).map((s, i) => (
                        <span key={i} className="bg-surface-container/50 rounded-lg px-3 py-1.5 text-xs font-body">
                          {s.start_sec !== '' && <strong>{s.start_sec}-{s.end_sec}s </strong>}{s.step_label_fr || s.step_label_en || s}
                        </span>
                      ))}
                    </div>
                  )}
                </Section>
              )}

              {/* Personnages */}
              {characters?.length > 0 && (
                <Section title={`Personnages (${characters.length})`} confidence={characters[0]?.confidence}>
                  <div className="space-y-3">
                    {characters.map((c, i) => (
                      <div key={i} className="bg-surface-container/50 rounded-lg p-4">
                        <div className="flex items-center justify-between">
                          <span className="font-body font-semibold text-sm text-on-surface">{c.role_fr}</span>
                          <ConfidenceBadge confidence={c.extraction_confidence} />
                        </div>
                        <p className="text-xs text-on-surface-variant mt-1"><strong>DNA :</strong> {c.character_dna_en}</p>
                        <p className="text-xs text-on-surface-variant/60 mt-1">Frame : {c.best_frame_sec_estimate}s (±{c.frame_search_window_sec?.join('-')}s)</p>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {/* Scènes */}
              {scenes?.length > 0 && (
                <Section title={`Scènes (${scenes.length})`} confidence={scenes[0]?.confidence}>
                  <div className="space-y-3">
                    {scenes.map((s, i) => (
                      <div key={i} className="bg-surface-container/50 rounded-lg p-4">
                        <div className="flex items-center justify-between">
                          <span className="font-body font-semibold text-sm text-on-surface">{s.label_fr} ({s.start_sec}-{s.end_sec}s)</span>
                          <div className="flex items-center gap-1">
                            {s.dominant_colors?.map((c, j) => <div key={j} className="w-4 h-4 rounded-full" style={{ backgroundColor: c }} title={c} />)}
                          </div>
                        </div>
                        <p className="text-xs text-on-surface-variant mt-1">{s.location_description_en}</p>
                        <p className="text-xs text-on-surface-variant/60 mt-1">{s.lighting_kelvin_estimate}K — {s.mood_fr}</p>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {/* Shots */}
              {shots && (
                <Section title={`Plans (${shots.total_shots || (Array.isArray(shots.shots || shots) ? (shots.shots || shots).length : '?')})`} confidence={shots.confidence}>
                  {shots.avg_shot_duration_sec && <p className="text-xs text-on-surface-variant mb-3">Durée moyenne : {shots.avg_shot_duration_sec?.toFixed(1)}s</p>}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-body">
                      <thead><tr className="text-on-surface-variant/60 uppercase tracking-wider">
                        <th className="text-left py-2 pr-2">#</th><th className="text-left py-2 pr-2">Durée</th><th className="text-left py-2 pr-2">Cadrage</th><th className="text-left py-2">Action</th>
                      </tr></thead>
                      <tbody>
                        {(shots.shots || (Array.isArray(shots) ? shots : []))?.map((s, i) => (
                          <tr key={i} className="text-on-surface">
                            <td className="py-1.5 pr-2 text-on-surface-variant/50">{s.shot_number || i + 1}</td>
                            <td className="py-1.5 pr-2">{s.start_sec}-{s.end_sec}s</td>
                            <td className="py-1.5 pr-2">{s.framing_en || s.camera || ''}</td>
                            <td className="py-1.5">{s.action_fr || s.action_en || s.action || ''}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Section>
              )}

              {/* Audio */}
              {audio && (
                <Section title="Direction audio" confidence={audio.confidence}>
                  <div className="space-y-2 text-sm font-body text-on-surface-variant">
                    {(audio.has_voice || audio.voice_analysis) && <p><strong>Voix :</strong> {audio.voice_analysis?.voice_type_fr || audio.voice_language || '—'} {audio.voice_analysis?.tone_fr ? `— ${audio.voice_analysis.tone_fr}` : ''}</p>}
                    {(audio.has_music || audio.music_analysis || audio.genre) && <p><strong>Musique :</strong> {audio.music_analysis?.genre_en || audio.genre || '—'} {audio.music_analysis?.bpm_estimate ? `~${audio.music_analysis.bpm_estimate} BPM` : ''} {audio.music_analysis?.bpm_confidence && <ConfidenceBadge confidence={audio.music_analysis.bpm_confidence} />}</p>}
                    {(audio.suno_prompt_en) && <><p className="text-xs text-on-surface-variant/60 mt-2">Prompt Suno :</p><CopyBlock text={audio.suno_prompt_en} /></>}
                    {(audio.role || audio.beat_sync) && <p><strong>Rôle :</strong> {audio.role || ''} {audio.beat_sync ? `— ${audio.beat_sync}` : ''}</p>}
                  </div>
                </Section>
              )}

              {/* Rythme */}
              {rhythm && (
                <Section title="Rythme & Montage" confidence={rhythm.confidence}>
                  <KVGrid data={{
                    pacing: rhythm.pacing_fr || rhythm.pacing || '—',
                    cuts_par_min: rhythm.cuts_per_minute || rhythm.avg_cuts_per_5s || '—',
                    style: rhythm.editing_style_en || '—',
                    sync_audio: rhythm.sync_audio_visual != null ? (rhythm.sync_audio_visual ? 'Oui' : 'Non') : '—',
                  }} />
                </Section>
              )}

              {/* Rétention */}
              {retention && (
                <Section title="Rétention" confidence={retention.confidence}>
                  {retention.retention_score != null && (
                    <span className={`text-xs font-body font-bold px-2.5 py-1 rounded-full ${retention.retention_score >= 7 ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                      Rétention {retention.retention_score}/10
                    </span>
                  )}
                  <p className="font-body text-sm text-on-surface-variant mt-2">{retention.rewatch_triggers_fr || retention.estimated_completion_rate || ''}</p>
                  {retention.techniques?.length > 0 && (
                    <ul className="mt-2 text-xs font-body text-on-surface-variant space-y-0.5">
                      {retention.techniques.map((t, i) => <li key={i}>• {t}</li>)}
                    </ul>
                  )}
                </Section>
              )}

              {/* Engagement */}
              {engagement && (
                <Section title="Engagement" confidence={engagement.confidence}>
                  {engagement.engagement_score != null && (
                    <span className={`text-xs font-body font-bold px-2.5 py-1 rounded-full mb-3 inline-block ${engagement.engagement_score >= 7 ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                      Engagement {engagement.engagement_score}/10
                    </span>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    {['comment_drivers_fr', 'share_drivers_fr', 'save_drivers_fr', 'like_triggers', 'save_triggers', 'share_triggers', 'comment_triggers'].filter(key => engagement[key]?.length > 0).map(key => (
                      <div key={key} className="bg-surface-container/50 rounded-lg p-3">
                        <p className="text-[10px] font-body text-on-surface-variant/60 uppercase">{key.replace(/_fr$/, '').replace(/_/g, ' ')}</p>
                        <ul className="mt-1 text-xs font-body text-on-surface-variant">
                          {engagement[key]?.map((item, j) => <li key={j}>• {item}</li>)}
                        </ul>
                      </div>
                    ))}
                  </div>
                </Section>
              )}

              {/* Stratégie clone */}
              {cloneStrategy && (
                <Section title="Stratégie de clonage" confidence={cloneStrategy.confidence}>
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs font-body font-semibold text-green-600 mb-1">✅ À copier</p>
                      <ul className="text-xs font-body text-on-surface-variant space-y-1">
                        {cloneStrategy.copy_this_fr?.map((item, i) => <li key={i}>• {item}</li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-body font-semibold text-red-500 mb-1">❌ À ne pas copier</p>
                      <ul className="text-xs font-body text-on-surface-variant space-y-1">
                        {cloneStrategy.avoid_this_fr?.map((item, i) => <li key={i}>• {item}</li>)}
                      </ul>
                    </div>
                  </div>
                </Section>
              )}

              {/* Qualité & incertitudes */}
              {quality && (
                <Section title="Qualité de l'analyse" confidence={quality.overall_analysis_confidence}>
                  <p className="font-body text-sm text-on-surface-variant">{quality.limitations_fr}</p>
                  {quality.sections_requiring_human_review?.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-body font-semibold text-on-surface-variant mb-1">Sections à vérifier :</p>
                      <ul className="text-xs font-body text-on-surface-variant/60 space-y-0.5">
                        {quality.sections_requiring_human_review.map((s, i) => <li key={i}>• {s}</li>)}
                      </ul>
                    </div>
                  )}
                </Section>
              )}

              {/* Clés non mappées — affichage brut pour debug */}
              {(() => {
                const knownKeys = ['overview', 'video_overview', 'hook_analysis', 'hook', 'narrative_structure', 'narrative', 'characters', 'character_bible', 'scenes', 'shot_breakdown', 'shots', 'shot_list', 'audio_direction', 'audio_analysis', 'audio', 'rhythm_editing', 'editing_rhythm', 'rhythm', 'retention_mechanics', 'retention', 'engagement_levers', 'engagement_drivers', 'engagement', 'clone_strategy', 'cloning_strategy', 'quality_uncertainties', 'quality', 'faithful_clone_blueprint', 'smart_clone_concept', 'brand_adaptation']
                const unknownKeys = Object.keys(a).filter(k => !knownKeys.includes(k))
                if (unknownKeys.length === 0) return null
                return unknownKeys.map(key => (
                  <Section key={key} title={key.replace(/_/g, ' ')} confidence={a[key]?.confidence}>
                    <pre className="text-xs font-body text-on-surface-variant whitespace-pre-wrap break-words bg-surface-container/50 rounded-lg p-3">
                      {JSON.stringify(a[key], null, 2)}
                    </pre>
                  </Section>
                ))
              })()}
            </div>
          )}

          {/* ─── Onglet 3 : Prompts de clonage ─── */}
          {activeTab === 'cloning' && (
            <div className="space-y-3">
              {cloning?.cloningError && (
                <div className="bg-orange-50 rounded-xl p-4 flex items-center gap-2 mb-3">
                  <AlertTriangle size={16} className="text-orange-500" />
                  <p className="text-sm text-orange-800 font-body">Les prompts de clonage n'ont pas pu être générés : {cloning.cloningError}</p>
                </div>
              )}

              {clipPrompts?.map((clip, i) => (
                <Section key={i} title={`Clip ${clip.shot_number} (${clip.start_sec}-${clip.end_sec}s)`} confidence={clip.prompt_confidence} defaultOpen={i === 0}>
                  <div className="space-y-3">
                    <div>
                      <p className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Prompt I2V (8 couches)</p>
                      <CopyBlock text={clip.i2v_prompt_canonical_en} />
                    </div>
                    <div>
                      <p className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Movement only</p>
                      <CopyBlock text={clip.movement_only_prompt_en} />
                    </div>
                    <div>
                      <p className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Negative prompt</p>
                      <CopyBlock text={clip.negative_prompt_en} />
                    </div>
                    {clip.reference_images?.length > 0 && (
                      <div>
                        <p className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Images de référence</p>
                        <div className="flex flex-wrap gap-2">
                          {clip.reference_images.map((img, j) => (
                            <span key={j} className={`text-[10px] font-body px-2 py-1 rounded-full ${img.extraction_priority === 'critical' ? 'bg-red-100 text-red-700' : img.extraction_priority === 'recommended' ? 'bg-orange-100 text-orange-700' : 'bg-surface-container-high text-on-surface-variant'}`}>
                              {img.image_role} @ {img.source_timestamp_sec}s ({img.extraction_priority})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {clip.continuity_notes_en && <p className="text-xs text-on-surface-variant/60 font-body"><strong>Continuité :</strong> {clip.continuity_notes_en}</p>}
                  </div>
                </Section>
              ))}

              {/* Brand adaptation */}
              {brandAdapt && (
                <Section title="Adaptation marque (3 modes)">
                  <div className="space-y-3">
                    {[{ key: 'faithful_clone_fr', label: 'Fidèle' }, { key: 'smart_clone_fr', label: 'Intelligent' }, { key: 'brand_clone_fr', label: 'Marque' }].map(({ key, label }) => {
                      const mode = brandAdapt[key]
                      if (!mode) return null
                      return (
                        <div key={key} className="bg-surface-container/50 rounded-lg p-4">
                          <p className="font-body font-semibold text-sm text-on-surface">{label}</p>
                          <p className="text-xs text-on-surface-variant mt-1">{mode.description_fr}</p>
                          {mode.difficulty && <span className="text-[10px] font-body text-on-surface-variant/60 mt-1 block">Difficulté : {mode.difficulty}</span>}
                        </div>
                      )
                    })}
                  </div>
                </Section>
              )}

              {!clipPrompts && !cloning?.cloningError && (
                <div className="bg-surface-container rounded-xl p-8 text-center">
                  <p className="text-on-surface-variant font-body text-sm">Prompts de clonage non disponibles.</p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
