import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Download, Rocket, Eye, Loader2, CheckCircle2, XCircle, ChevronDown, ChevronRight, Copy, Check, Sparkles, ExternalLink } from 'lucide-react'
import ScoreCircle from '../components/ScoreCircle'
import { runAnalysisPipeline } from '../utils/gemini'

function formatNumber(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return String(n)
}

// ─── Badge de confiance ───
function ConfidenceBadge({ confidence }) {
  if (!confidence) return null
  if (confidence === 'high') return <span className="text-green-600 text-xs" title="Confiance élevée">✅</span>
  if (confidence === 'medium') return <span className="bg-orange-100 text-orange-700 text-[9px] font-body font-bold px-1.5 py-0.5 rounded-full">⚠️ Estimation</span>
  if (confidence === 'low') return <span className="bg-red-100 text-red-700 text-[9px] font-body font-bold px-1.5 py-0.5 rounded-full">🔍 À vérifier</span>
  return null
}

// ─── Stepper 8 étapes ───
function AnalysisStepper({ step }) {
  const steps = ['📥 Téléchargement vidéo', '☁️ Upload vers Gemini', '⏳ Traitement vidéo', '🔍 Analyse technique IA', '🎬 Prompts de recréation', '📝 Autopsie du Buzz', '⚙️ Adaptation modèles', '✅ Rapport prêt']
  return (
    <div className="max-w-md mx-auto py-12">
      <div className="relative pl-8">
        {steps.map((label, i) => (
          <div key={i} className="relative pb-5 last:pb-0">
            {i < steps.length - 1 && <div className={`absolute left-[-20px] top-7 w-0.5 h-full ${i < step.index ? 'bg-green-500' : i === step.index ? 'bg-primary/30' : 'border-l-2 border-dashed border-outline-variant/20'}`} />}
            <div className="absolute left-[-32px] top-0.5">
              {i < step.index ? <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center"><CheckCircle2 size={14} className="text-white" /></div>
                : i === step.index ? <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center"><Loader2 size={14} className="text-white animate-spin" /></div>
                : <div className="w-6 h-6 rounded-full bg-surface-container-high" />}
            </div>
            <p className={`text-sm font-body ${i < step.index ? 'text-green-600' : i === step.index ? 'text-on-surface font-medium' : 'text-on-surface-variant/40'}`}>
              {label}{i === step.index && step.extra && <span className="ml-1 text-primary">({step.extra})</span>}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Section collapsible ───
function Section({ title, confidence, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="bg-surface-container-lowest rounded-xl shadow-ambient overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-6 py-4 hover:bg-surface-container/20 transition-colors">
        <div className="flex items-center gap-2">
          <h3 className="font-headline font-black text-sm text-on-surface tracking-tight">{title}</h3>
          <ConfidenceBadge confidence={confidence} />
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
  return (
    <div className="relative bg-surface-container-highest/50 rounded-lg p-3 mt-2">
      <pre className="text-xs font-body text-on-surface whitespace-pre-wrap break-words">{text}</pre>
      <button onClick={() => { navigator.clipboard.writeText(text).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
        className="absolute top-2 right-2 text-on-surface-variant/30 hover:text-primary transition-colors">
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

// ─── Rendu intelligent d'une valeur quelconque ───
function RenderValue({ value, depth = 0 }) {
  if (value === null || value === undefined) return <span className="text-on-surface-variant/40">—</span>
  if (typeof value === 'boolean') return <span className={value ? 'text-green-600' : 'text-on-surface-variant/50'}>{value ? 'Oui' : 'Non'}</span>
  if (typeof value === 'number') return <span className="font-medium">{value}</span>
  if (typeof value === 'string') {
    if (value.length > 200) return <p className="text-on-surface-variant leading-relaxed">{value}</p>
    return <span>{value}</span>
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-on-surface-variant/40">Aucun</span>
    if (typeof value[0] === 'string') return <ul className="space-y-0.5">{value.map((v, i) => <li key={i}>• {v}</li>)}</ul>
    if (typeof value[0] === 'object') {
      return (
        <div className="space-y-2 mt-1">
          {value.map((item, i) => (
            <div key={i} className="bg-surface-container/50 rounded-lg p-3">
              <RenderObject data={item} />
            </div>
          ))}
        </div>
      )
    }
    return <span>{value.join(', ')}</span>
  }
  if (typeof value === 'object') return <RenderObject data={value} />
  return <span>{String(value)}</span>
}

function RenderObject({ data }) {
  if (!data || typeof data !== 'object') return null
  return (
    <div className="space-y-1.5">
      {Object.entries(data).filter(([k]) => k !== 'confidence').map(([key, val]) => (
        <div key={key}>
          <span className="text-[10px] font-body text-on-surface-variant/60 uppercase tracking-wider">{key.replace(/_/g, ' ').replace(/ (fr|en)$/, '')}</span>
          <div className="font-body text-sm text-on-surface mt-0.5">
            {typeof val === 'string' && val.length > 100 ? (
              <p className="text-on-surface-variant leading-relaxed">{val}</p>
            ) : typeof val === 'string' && (key.includes('prompt') || key.includes('dna')) ? (
              <CopyBlock text={val} />
            ) : (
              <RenderValue value={val} />
            )}
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Labels de section lisibles ───
const SECTION_LABELS = {
  overview: 'Vue d\'ensemble',
  video_overview: 'Vue d\'ensemble',
  hook_analysis: 'Analyse du Hook',
  hook: 'Analyse du Hook',
  narrative_structure: 'Structure narrative',
  narrative: 'Structure narrative',
  characters: 'Personnages',
  character_analysis: 'Analyse des personnages',
  character_bible: 'Personnages',
  scenes: 'Scènes',
  scene_breakdown: 'Découpage des scènes',
  visual_composition: 'Composition visuelle',
  shot_breakdown: 'Plans',
  shots: 'Plans',
  shot_list: 'Plans',
  audio_direction: 'Direction audio',
  audio_analysis: 'Audio',
  rhythm_editing: 'Rythme & Montage',
  editing_rhythm: 'Rythme & Montage',
  editing_rhythm_en: 'Rythme & Montage',
  retention_mechanics: 'Rétention',
  retention: 'Rétention',
  engagement_levers: 'Engagement',
  engagement_drivers: 'Engagement',
  clone_strategy: 'Stratégie de recréation',
  cloning_strategy: 'Stratégie de recréation',
  quality_uncertainties: 'Qualité & incertitudes',
  quality: 'Qualité & incertitudes',
  creator_intent: 'Intention du créateur',
  brand_adaptation: 'Adaptation marque',
  smart_clone_concept: 'Concept de recréation intelligente',
  faithful_clone_blueprint: 'Blueprint de recréation fidèle',
}

// Clés à ignorer dans le rapport (métadonnées, pas des sections)
const META_KEYS = ['video_id', 'analysis_date', 'video_length_sec', 'number_of_scenes', 'number_of_shots', 'sections_requiring_human_review', 'editing_rhythm_confidence']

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
  const [isCached, setIsCached] = useState(false)
  const [cachedAt, setCachedAt] = useState(null)

  useEffect(() => {
    if (!video?.videoUrl && !video?.raw?.webVideoUrl) return
    startAnalysis()
  }, [])

  const startAnalysis = async (forceRefresh = false) => {
    const tiktokUrl = video.videoUrl || video.raw?.webVideoUrl
    if (!tiktokUrl) { setError('URL TikTok introuvable.'); return }
    setAnalyzing(true); setError(''); setIsCached(false); setCachedAt(null)
    const videoInfoPayload = { account: video.account, views: video.views, likes: video.likes, shares: video.shares, saves: video.saves, score: video.score, coverUrl: video.thumbnail, webVideoUrl: tiktokUrl }
    const result = await runAnalysisPipeline(tiktokUrl, videoInfoPayload, { onStep: (s) => setStep(s), forceRefresh })
    if (result.error) setError(result.error)
    if (result.analysis) setAnalysis(result.analysis)
    if (result.cloning) setCloning(result.cloning)
    if (result.modelVariants) setModelVariants(result.modelVariants)
    if (result.summary) setSummary(result.summary)
    if (result.cached) { setIsCached(true); setCachedAt(result.cachedAt) }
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

  // Séparer les sections de contenu des métadonnées
  const a = analysis || {}
  const metaData = {}
  const sections = []
  for (const [key, val] of Object.entries(a)) {
    if (META_KEYS.includes(key)) { metaData[key] = val; continue }
    if (val === null || val === undefined) continue
    if (typeof val === 'string' && key.endsWith('_confidence')) { continue } // confiance traitée avec sa section
    sections.push({ key, label: SECTION_LABELS[key] || key.replace(/_/g, ' '), data: val, confidence: typeof val === 'object' && !Array.isArray(val) ? val.confidence : a[`${key}_confidence`] })
  }
  const clipPrompts = cloning?.cloning_prompts || cloning?.clips || null
  const brandAdapt = cloning?.brand_adaptation || null
  const humanReview = a.sections_requiring_human_review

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
              const blob = new Blob([summary || JSON.stringify(analysis, null, 2)], { type: 'text/markdown' })
              const el = document.createElement('a'); el.href = URL.createObjectURL(blob); el.download = `analyse-${video.account}.md`; el.click()
            }} className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-body font-medium text-on-surface-variant hover:bg-surface-container transition-colors" style={{ border: '1.5px solid #d0d0d0' }}>
              <Download size={16} /> Télécharger MD
            </button>
            <button onClick={() => navigate('/clone')} className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-on-primary font-body font-medium text-sm px-4 py-2.5 rounded-lg transition-colors">
              <Rocket size={16} /> Recréer le Buzz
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
            {metaData.video_length_sec && <span className="text-sm text-on-surface-variant font-body">{metaData.video_length_sec}s</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Score</span>
          <ScoreCircle score={video.score} size={42} details={video.scoreDetails} scoreType="priority" />
        </div>
      </div>

      {/* Bandeau cache Supabase */}
      {isCached && !analyzing && (
        <div className="bg-tertiary/10 rounded-xl px-5 py-3 mb-4 flex items-center justify-between">
          <p className="text-sm font-body text-tertiary">
            📋 Analyse chargée depuis le cache
            {cachedAt && <span className="text-tertiary/60 ml-1">— {new Date(cachedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span>}
          </p>
          <button
            onClick={() => startAnalysis(true)}
            className="flex items-center gap-1.5 text-sm font-body font-medium text-tertiary hover:text-tertiary/80 transition-colors"
          >
            🔄 Relancer l'analyse
          </button>
        </div>
      )}

      {analyzing && <AnalysisStepper step={step} />}

      {error && !analyzing && (
        <div className="bg-error-container rounded-xl p-5 mb-6 flex items-start gap-3">
          <XCircle size={18} className="text-error shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-on-error-container font-body font-medium">{error}</p>
            <button onClick={startAnalysis} className="mt-2 text-xs text-primary font-body font-medium hover:underline">Réessayer l'analyse</button>
          </div>
        </div>
      )}

      {analysis && !analyzing && (
        <>
          {/* Onglets */}
          <div className="flex items-center gap-6 mb-6">
            {['autopsy', 'technical', 'cloning'].map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`font-body text-sm pb-2 transition-colors ${activeTab === tab ? 'text-primary font-semibold border-b-2 border-primary' : 'text-on-surface-variant hover:text-on-surface'}`}>
                {tab === 'autopsy' ? 'Autopsie du Buzz' : tab === 'technical' ? 'Rapport technique' : 'Prompts de recréation'}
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
                    <span className="flex items-center gap-1.5 bg-primary/10 text-primary text-[10px] font-body font-semibold px-3 py-1.5 rounded-full uppercase tracking-wider"><Sparkles size={12} /> Résumé IA</span>
                  </div>
                  <RenderMarkdown text={summary} />
                </div>
              ) : (
                <div className="bg-surface-container rounded-xl p-8 text-center">
                  <p className="text-on-surface-variant font-body text-sm">Résumé non disponible.</p>
                </div>
              )}
              <p className="text-xs text-on-surface-variant/50 font-body flex items-center gap-1.5 px-2"><Sparkles size={12} /> Analysé avec Gemini 2.5 Flash</p>
            </div>
          )}

          {/* ─── Onglet 2 : Rapport technique — rendu dynamique ─── */}
          {activeTab === 'technical' && (
            <div className="space-y-3">
              {/* Métadonnées en bandeau */}
              {Object.keys(metaData).length > 0 && (
                <div className="flex items-center gap-4 flex-wrap px-2 mb-2">
                  {Object.entries(metaData).map(([k, v]) => (
                    <span key={k} className="text-xs font-body text-on-surface-variant/50">
                      <span className="uppercase tracking-wider">{k.replace(/_/g, ' ')}</span> : <strong className="text-on-surface-variant">{String(v)}</strong>
                    </span>
                  ))}
                </div>
              )}

              {/* Sections dynamiques */}
              {sections.map(({ key, label, data, confidence }, i) => (
                <Section key={key} title={label} confidence={confidence} defaultOpen={i === 0}>
                  {typeof data === 'string' ? (
                    data.length > 100 ? <p className="font-body text-sm text-on-surface-variant leading-relaxed">{data}</p> : <CopyBlock text={data} />
                  ) : Array.isArray(data) ? (
                    <div className="space-y-2">
                      {data.map((item, j) => (
                        <div key={j} className="bg-surface-container/50 rounded-lg p-4">
                          {typeof item === 'string' ? <p className="text-sm font-body text-on-surface-variant">• {item}</p> : <RenderObject data={item} />}
                        </div>
                      ))}
                    </div>
                  ) : typeof data === 'object' ? (
                    <RenderObject data={data} />
                  ) : (
                    <p className="font-body text-sm text-on-surface">{String(data)}</p>
                  )}
                </Section>
              ))}

              {/* Sections à vérifier */}
              {humanReview?.length > 0 && (
                <div className="bg-orange-50 rounded-xl p-4 mt-2">
                  <p className="text-xs font-body font-semibold text-orange-700 mb-1">Sections à vérifier manuellement :</p>
                  <ul className="text-xs font-body text-orange-600 space-y-0.5">
                    {humanReview.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* ─── Onglet 3 : Prompts de recréation ─── */}
          {activeTab === 'cloning' && (
            <div className="space-y-3">
              {cloning?.cloningError && (
                <div className="bg-orange-50 rounded-xl p-4 flex items-center gap-2 mb-3">
                  <XCircle size={16} className="text-orange-500" />
                  <p className="text-sm text-orange-800 font-body">Les prompts n'ont pas pu être générés : {cloning.cloningError}</p>
                </div>
              )}

              {clipPrompts?.map((clip, i) => (
                <Section key={i} title={`Clip ${clip.shot_number || i + 1} (${clip.start_sec}-${clip.end_sec}s)`} confidence={clip.prompt_confidence} defaultOpen={i === 0}>
                  <div className="space-y-3">
                    {clip.i2v_prompt_canonical_en && <div><p className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Prompt I2V (8 couches)</p><CopyBlock text={clip.i2v_prompt_canonical_en} /></div>}
                    {clip.movement_only_prompt_en && <div><p className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Movement only</p><CopyBlock text={clip.movement_only_prompt_en} /></div>}
                    {clip.negative_prompt_en && <div><p className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Negative prompt</p><CopyBlock text={clip.negative_prompt_en} /></div>}
                    {clip.reference_images?.length > 0 && (
                      <div>
                        <p className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-wider mb-1">Images de référence</p>
                        <div className="flex flex-wrap gap-2">{clip.reference_images.map((img, j) => (
                          <span key={j} className={`text-[10px] font-body px-2 py-1 rounded-full ${img.extraction_priority === 'critical' ? 'bg-red-100 text-red-700' : img.extraction_priority === 'recommended' ? 'bg-orange-100 text-orange-700' : 'bg-surface-container-high text-on-surface-variant'}`}>
                            {img.image_role} @ {img.source_timestamp_sec}s
                          </span>
                        ))}</div>
                      </div>
                    )}
                    {clip.continuity_notes_en && <p className="text-xs text-on-surface-variant/60 font-body"><strong>Continuité :</strong> {clip.continuity_notes_en}</p>}
                  </div>
                </Section>
              ))}

              {brandAdapt && (
                <Section title="Adaptation marque (3 modes)">
                  <div className="space-y-3">
                    {[{ key: 'faithful_clone_fr', label: 'Fidèle' }, { key: 'smart_clone_fr', label: 'Intelligent' }, { key: 'brand_clone_fr', label: 'Marque' }].map(({ key, label }) => {
                      const mode = brandAdapt[key]
                      if (!mode) return null
                      return <div key={key} className="bg-surface-container/50 rounded-lg p-4"><p className="font-body font-semibold text-sm text-on-surface">{label}</p><p className="text-xs text-on-surface-variant mt-1">{mode.description_fr}</p></div>
                    })}
                  </div>
                </Section>
              )}

              {!clipPrompts && !cloning?.cloningError && (
                <div className="bg-surface-container rounded-xl p-8 text-center">
                  <p className="text-on-surface-variant font-body text-sm">Prompts de recréation non disponibles.</p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
