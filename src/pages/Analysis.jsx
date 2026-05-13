import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Download, Rocket, Eye, Loader2, CheckCircle2, XCircle, ChevronDown, ChevronRight, Copy, Check, Sparkles, ExternalLink } from 'lucide-react'
import ScoreCircle from '../components/ScoreCircle'
import { runAnalysisPipeline } from '../utils/gemini'
import { getLabel, getIcon, getSectionOrder, META_KEYS, RENDERED_KEYS, filterDuplicateEnFr } from '../config/label-mappings'
import ViralityScore from '../components/report/ViralityScore'
import TensionArc from '../components/report/TensionArc'
import CharacterCard from '../components/report/CharacterCard'
import SceneCard from '../components/report/SceneCard'
import ClonePromptsPanel from '../components/report/ClonePromptsPanel'
import AudioCard from '../components/report/AudioCard'
import StrategyCard from '../components/report/StrategyCard'
import ColorPalette from '../components/report/ColorPalette'
import KelvinGauge from '../components/report/KelvinGauge'
import { normalizeAnalysis, normalizeCloning } from '../utils/normalize-analysis'

function formatNumber(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return String(n)
}

// ─── Badge de confiance (dark mode) ───
function ConfidenceBadge({ confidence }) {
  if (!confidence) return null
  if (confidence === 'high') return <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-full px-2.5 py-0.5 text-xs font-rp font-medium" title="L'IA est très confiante dans cette analyse">✅ Fiable</span>
  if (confidence === 'medium') return <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-full px-2.5 py-0.5 text-xs font-rp font-medium" title="Analyse probable, à vérifier manuellement">⚠️ Probable</span>
  if (confidence === 'low') return <span className="bg-red-500/20 text-red-400 border border-red-500/30 rounded-full px-2.5 py-0.5 text-xs font-rp font-medium" title="Analyse incertaine, données insuffisantes">🔍 Incertain</span>
  return null
}

// ─── Stepper 8 étapes ───
function AnalysisStepper({ step }) {
  const steps = ['📥 Téléchargement vidéo', '☁️ Upload vers Gemini', '⏳ Traitement vidéo', '🎵 Audio & Hook', '🎨 Analyse Visuelle', '📖 Analyse Narrative', '📝 Autopsie du Buzz', '🎬 Prompts de recréation', '⚙️ Adaptation modèles', '✅ Rapport prêt']
  return (
    <div className="max-w-md mx-auto py-12">
      <div className="relative pl-8">
        {steps.map((label, i) => (
          <div key={i} className="relative pb-5 last:pb-0">
            {i < steps.length - 1 && <div className={`absolute left-[-20px] top-7 w-0.5 h-full ${i < step.index ? 'bg-green-500' : i === step.index ? 'bg-rp-accent/30' : 'border-l-2 border-dashed border-rp-border'}`} />}
            <div className="absolute left-[-32px] top-0.5">
              {i < step.index ? <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center"><CheckCircle2 size={14} className="text-white" /></div>
                : i === step.index ? <div className="w-6 h-6 rounded-full bg-rp-accent flex items-center justify-center"><Loader2 size={14} className="text-white animate-spin" /></div>
                : <div className="w-6 h-6 rounded-full bg-rp-bg3" />}
            </div>
            <p className={`text-sm font-rp ${i < step.index ? 'text-green-600' : i === step.index ? 'text-rp-text font-medium' : 'text-rp-muted/60'}`}>
              {label}{i === step.index && step.extra && <span className="ml-1 text-rp-accent">({step.extra})</span>}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Section collapsible (dark mode) ───
function Section({ title, icon, confidence, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="bg-rp-bg2 rounded-2xl border border-rp-border overflow-hidden shadow-rp animate-fade-in-up hover:border-rp-border-active transition-colors duration-200">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-6 py-4 hover:bg-rp-bg3/50 transition-colors">
        <div className="flex items-center gap-2.5">
          {icon && <span className="text-base">{icon}</span>}
          <h3 className="font-rp font-bold text-sm text-rp-text tracking-tight">{title}</h3>
          <ConfidenceBadge confidence={confidence} />
        </div>
        {open ? <ChevronDown size={18} className="text-rp-muted" /> : <ChevronRight size={18} className="text-rp-muted" />}
      </button>
      {open && <div className="px-6 pb-5 border-t border-rp-border">{children}</div>}
    </div>
  )
}

// ─── Bloc code copiable (dark mode) ───
function CopyBlock({ text, label }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="relative bg-rp-bg3 rounded-xl p-4 mt-2 border border-rp-border">
      {label && <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-2">{label}</p>}
      <pre className="text-xs font-rp-mono text-rp-text2 whitespace-pre-wrap break-words leading-relaxed">{text}</pre>
      <button onClick={() => { navigator.clipboard.writeText(text).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2000) }}
        className="absolute top-3 right-3 text-rp-muted hover:text-rp-accent transition-colors">
        {copied ? <Check size={14} className="text-rp-success" /> : <Copy size={14} />}
      </button>
    </div>
  )
}

// ─── Rendu Markdown (dark mode) ───
function RenderMarkdown({ text }) {
  if (!text) return null
  const html = text
    .replace(/^# (.+)$/gm, '<h1 class="font-bold text-2xl tracking-tight mt-4 mb-3" style="color:var(--text-rp-accent)">$1</h1>')
    .replace(/^## (.+)$/gm, '<h2 class="font-bold text-lg tracking-tight mt-6 mb-2" style="color:var(--text-rp-accent)">$1</h2>')
    .replace(/^### (.+)$/gm, '<h3 class="font-semibold text-base mt-4 mb-1" style="color:var(--text-rp-accent)">$1</h3>')
    .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded text-xs" style="background:var(--bg-tertiary);color:var(--accent-cyan)">$1</code>')
    .replace(/\*\*(.+?)\*\*/g, '<strong style="color:var(--text-rp-accent);font-weight:600">$1</strong>')
    .replace(/^- (.+)$/gm, '<li class="ml-4 mb-1">$1</li>')
    .replace(/^(\d+)\. (.+)$/gm, '<li class="ml-4 mb-1"><strong style="color:var(--text-rp-accent)">$1.</strong> $2</li>')
    .replace(/✅/g, '<span style="color:var(--accent-success)">✅</span>')
    .replace(/❌/g, '<span style="color:var(--accent-danger)">❌</span>')
    .replace(/\n/g, '<br />')
  return <div className="font-rp text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }} dangerouslySetInnerHTML={{ __html: html }} />
}

// ─── Rendu intelligent d'une valeur quelconque (dark mode) ───
function RenderValue({ value }) {
  if (value === null || value === undefined) return <span className="text-rp-muted">—</span>
  if (typeof value === 'boolean') return <span className={value ? 'text-rp-success' : 'text-rp-muted'}>{value ? 'Oui' : 'Non'}</span>
  if (typeof value === 'number') return <span className="font-rp-mono font-medium text-rp-cyan">{value}</span>
  if (typeof value === 'string') {
    if (value.length > 200) return <p className="text-rp-text2 leading-relaxed">{value}</p>
    return <span className="text-rp-text">{value}</span>
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return <span className="text-rp-muted">Aucun</span>
    if (typeof value[0] === 'string') return <ul className="space-y-0.5 text-rp-text2">{value.map((v, i) => <li key={i}>• {v}</li>)}</ul>
    if (typeof value[0] === 'object') {
      return (
        <div className="space-y-2 mt-1">
          {value.map((item, i) => (
            <div key={i} className="bg-rp-bg3/50 rounded-xl p-4 border border-rp-border">
              <RenderObject data={item} />
            </div>
          ))}
        </div>
      )
    }
    return <span className="text-rp-text2">{value.join(', ')}</span>
  }
  if (typeof value === 'object') return <RenderObject data={value} />
  return <span className="text-rp-text">{String(value)}</span>
}

function RenderObject({ data }) {
  if (!data || typeof data !== 'object') return null
  const entries = Object.entries(data).filter(([k]) => k !== 'confidence' && !META_KEYS.includes(k))
  const filtered = filterDuplicateEnFr(entries)
  return (
    <div className="space-y-2">
      {filtered.map(([key, val]) => (
        <div key={key}>
          <span className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider">{getLabel(key)}</span>
          <div className="font-rp text-sm mt-0.5">
            {typeof val === 'string' && val.length > 100 ? (
              <p className="text-rp-text2 leading-relaxed">{val}</p>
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

// Labels et META_KEYS importés depuis label-mappings.js

// ─── Rendu spécial pour editing_rhythm avec shot_breakdown collapsible ───
// ─── Génération Markdown complet (3 onglets) ───
function generateFullMarkdown(video, analysis, cloning, summary) {
  const a = analysis || {}
  const fmt = (n) => { if (n >= 1e6) return (n/1e6).toFixed(1)+'M'; if (n >= 1e3) return Math.round(n/1e3)+'K'; return String(n||0) }
  const date = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  const lines = []
  const add = (s) => lines.push(s)
  const blank = () => lines.push('')

  // Header
  add(`# Analyse Marketing — ${video.account}`)
  add(`Score de viralité : ${video.score || '?'}/100 | ${fmt(video.views)} vues | ${fmt(video.likes)} likes | ${fmt(video.shares)} partages | ${fmt(video.saves)} saves`)
  add(`Analysé le ${date} avec Gemini 2.5 Flash`)
  blank(); add('---'); blank()

  // 1. Autopsie du Buzz
  add('# 1. Autopsie du Buzz'); blank()
  add(summary || '*Résumé non disponible.*')
  blank(); add('---'); blank()

  // 2. Rapport Technique
  add('# 2. Rapport Technique'); blank()

  // Hook
  const hook = a.hook_analysis
  if (hook) {
    add('## Analyse du Hook')
    if (hook.hook_score) add(`- Score : ${hook.hook_score}/100`)
    if (hook.hook_start_sec != null) add(`- Début : ${hook.hook_start_sec}s → Fin : ${hook.hook_end_sec}s`)
    if (hook.hook_description_fr) add(`- ${hook.hook_description_fr}`)
    if (hook.scroll_stop_elements_fr?.length) add(`- Éléments scroll-stop : ${hook.scroll_stop_elements_fr.join(', ')}`)
    blank()
  }

  // Audio
  const audio = a.audio_design
  if (audio) {
    add('## Design Audio')
    if (audio.audio_type) add(`- Type : ${audio.audio_type}`)
    if (audio.bpm_estimate) add(`- BPM : ${audio.bpm_estimate}`)
    if (audio.music_genre_fr) add(`- Genre : ${audio.music_genre_fr}`)
    if (audio.music_mood_fr) add(`- Ambiance : ${audio.music_mood_fr}`)
    add(`- Copyright : ${audio.is_copyrighted_likely ? 'Musique commerciale probable' : 'Son original'}`)
    blank()
  }

  // Visuels
  const vc = a.visual_composition
  if (vc) {
    add('## Composition Visuelle')
    if (vc.aesthetic_fr) add(`- Esthétique : ${vc.aesthetic_fr}`)
    if (vc.visual_style_fr) add(`- Style : ${vc.visual_style_fr}`)
    if (vc.dominant_colors?.length) add(`- Couleurs dominantes : ${vc.dominant_colors.join(', ')}`)
    if (vc.lighting_kelvin_estimate) add(`- Température lumière : ${vc.lighting_kelvin_estimate}K`)
    if (vc.background_description_fr) add(`- Décor : ${vc.background_description_fr}`)
    blank()
    if (vc.scene_descriptions?.length) {
      add('### Scènes')
      vc.scene_descriptions.forEach((s, i) => {
        add(`- **Scène ${s.scene_id || i+1}** (${s.start_sec||0}s → ${s.end_sec||'?'}s) : ${s.description_fr || ''}`)
        if (s.camera_position_fr) add(`  - Caméra : ${s.camera_position_fr}`)
        if (s.dominant_colors?.length) add(`  - Palette : ${s.dominant_colors.join(', ')}`)
        if (s.lighting_kelvin_estimate) add(`  - Kelvin : ${s.lighting_kelvin_estimate}K`)
      })
      blank()
    }
  }

  // Personnages
  const chars = a.character_analysis?.characters || []
  if (chars.length) {
    add('## Personnages')
    chars.forEach(c => {
      add(`- **${c.character_id}** — DNA : ${c.character_dna_en || ''}`)
      c.appearances?.forEach(ap => {
        add(`  - ${ap.action_fr || ''}, ${ap.outfit_fr || ''} (${ap.start_time_sec||0}s → ${ap.end_time_sec||'?'}s)`)
      })
    })
    blank()
  }

  // Montage
  const er = a.editing_rhythm
  if (er) {
    add('## Rythme & Montage')
    if (er.shot_count) add(`- Plans : ${er.shot_count}`)
    if (er.editing_pace_fr) add(`- Rythme : ${er.editing_pace_fr}`)
    if (er.transitions_fr) add(`- Transitions : ${er.transitions_fr}`)
    if (er.visual_effects_fr) add(`- Effets : ${er.visual_effects_fr}`)
    blank()
  }

  // Narration
  const ns = a.narrative_structure
  if (ns) {
    add('## Structure Narrative')
    if (ns.narrative_arc_fr) add(`- Arc narratif : ${ns.narrative_arc_fr}`)
    if (ns.emotional_arc_fr) add(`- Arc émotionnel : ${ns.emotional_arc_fr}`)
    blank()
  }

  // Texte
  const to = a.text_overlay
  if (to) {
    add('## Texte & Typographie')
    if (to.visible_text_fr) add(`- Texte : ${to.visible_text_fr}`)
    if (to.text_location_fr) add(`- Position : ${to.text_location_fr}`)
    if (to.font_style_fr) add(`- Style : ${to.font_style_fr}`)
    blank()
  }

  blank(); add('---'); blank()

  // 3. Prompts de Recréation
  add('# 3. Prompts de Recréation'); blank()

  // Audio prompts
  if (audio?.suno_prompt_en || audio?.udio_prompt_en) {
    add('## Prompts Audio')
    if (audio.suno_prompt_en) { add('### Suno'); add('```'); add(audio.suno_prompt_en); add('```'); blank() }
    if (audio.udio_prompt_en) { add('### Udio'); add('```'); add(audio.udio_prompt_en); add('```'); blank() }
  }

  // Character DNA
  if (chars.length) {
    add('## Character DNA (pour image gen)')
    chars.forEach(c => {
      if (c.character_dna_en) { add(`### ${c.character_id}`); add('```'); add(c.character_dna_en); add('```'); blank() }
    })
  }

  // Clips I2V
  const clips = cloning?.clips || cloning?.cloning_prompts || []
  if (clips.length) {
    add('## Prompts Vidéo I2V')
    clips.forEach(clip => {
      add(`### Clip ${clip.clip_id || clip.shot_number || '?'} (${clip.start_time_sec ?? clip.start_sec ?? '?'}s → ${clip.end_time_sec ?? clip.end_sec ?? '?'}s) — ${clip.clone_mode || 'Faithful'}`)
      if (clip.i2v_prompt_canonical_en) { add('**Prompt principal :**'); add('```'); add(clip.i2v_prompt_canonical_en); add('```') }
      if (clip.movement_only_prompt_en) { add('**Mouvement :**'); add('```'); add(clip.movement_only_prompt_en); add('```') }
      if (clip.negative_prompt_en) { add('**Négatif :**'); add('```'); add(clip.negative_prompt_en); add('```') }
      if (clip.audio_direction_en) { add('**Direction audio :**'); add('```'); add(clip.audio_direction_en); add('```') }
      if (clip.continuity_notes_en) add(`**Continuité :** ${clip.continuity_notes_en}`)
      blank()
    })
  }

  return lines.join('\n')
}

function ShotBreakdownAware({ data, sectionKey }) {
  const [expanded, setExpanded] = useState(false)

  if (sectionKey === 'editing_rhythm' && data?.shot_breakdown && Array.isArray(data.shot_breakdown)) {
    const shots = data.shot_breakdown
    const { shot_breakdown, ...rest } = data
    const visibleShots = expanded ? shots : shots.slice(0, 3)
    const remaining = shots.length - 3

    return (
      <div className="space-y-3">
        <RenderObject data={rest} />
        <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mt-3">{getLabel('shot_breakdown')} ({shots.length})</p>
        {visibleShots.map((shot, j) => (
          <div key={j} className="bg-rp-bg3/50 rounded-xl p-4 border border-rp-border">
            <RenderObject data={shot} />
          </div>
        ))}
        {remaining > 0 && !expanded && (
          <button onClick={() => setExpanded(true)} className="text-xs font-rp font-medium text-rp-accent hover:underline">
            Voir les {remaining} plans restants
          </button>
        )}
      </div>
    )
  }

  return <RenderObject data={data} />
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
  const [errorCode, setErrorCode] = useState(null)
  const [retryCountdown, setRetryCountdown] = useState(0)
  const [activeTab, setActiveTab] = useState('autopsy')
  const [isCached, setIsCached] = useState(false)
  const [cachedAt, setCachedAt] = useState(null)
  const [analysisId, setAnalysisId] = useState(location.state?.analysisId || null)
  const abortCtrlRef = useRef(null)

  useEffect(() => {
    if (!video?.videoUrl && !video?.raw?.webVideoUrl) return
    startAnalysis()
    return () => {
      abortCtrlRef.current?.abort()
    }
  }, [])

  const startAnalysis = async (forceRefresh = false) => {
    const tiktokUrl = video.videoUrl || video.raw?.webVideoUrl
    if (!tiktokUrl) { setError('URL TikTok introuvable.'); return }
    // Annuler toute requête précédente avant d'en lancer une nouvelle
    abortCtrlRef.current?.abort()
    abortCtrlRef.current = new AbortController()
    const signal = abortCtrlRef.current.signal
    setAnalyzing(true); setError(''); setErrorCode(null); setRetryCountdown(0); setIsCached(false); setCachedAt(null)
    const videoInfoPayload = { account: video.account, views: video.views, likes: video.likes, shares: video.shares, saves: video.saves, score: video.score, coverUrl: video.thumbnail, webVideoUrl: tiktokUrl }
    const result = await runAnalysisPipeline(tiktokUrl, videoInfoPayload, { onStep: (s) => setStep(s), forceRefresh, signal })
    // Si la requête a été annulée entre temps (composant démonté, nouveau startAnalysis), ne pas toucher au state
    if (signal.aborted || result.aborted) return
    if (result.error) {
      setError(result.error)
      setErrorCode(result.errorCode || null)
      // Si rate limit, lancer un countdown de 60s
      if (result.errorCode === 'RATE_LIMIT') {
        setRetryCountdown(60)
        const timer = setInterval(() => {
          setRetryCountdown(prev => {
            if (prev <= 1) { clearInterval(timer); return 0 }
            return prev - 1
          })
        }, 1000)
      }
    }
    if (result.analysis) {
      const normalized = normalizeAnalysis(result.analysis)
      console.log('[Analysis] Données normalisées, clés:', Object.keys(normalized))
      setAnalysis(normalized)
    }
    if (result.cloning) {
      const normalizedCloning = normalizeCloning(result.cloning)
      console.log('[Analysis] Cloning normalisé:', { clips: normalizedCloning?.clips?.length, cloning_prompts: normalizedCloning?.cloning_prompts?.length, keys: Object.keys(normalizedCloning || {}) })
      setCloning(normalizedCloning)
    } else {
      console.log('[Analysis] Cloning absent du résultat. cloningError:', result.cloningError)
    }
    if (result.modelVariants) setModelVariants(result.modelVariants)
    if (result.summary) setSummary(result.summary)
    if (result.analysisId) setAnalysisId(result.analysisId)
    if (result.cached) { setIsCached(true); setCachedAt(result.cachedAt) }
    setAnalyzing(false)
  }

  if (!video) {
    return (
      <div className="report-premium -m-8 p-8 min-h-screen">
      <div className="max-w-4xl mx-auto py-12 text-center">
        <p className="text-rp-muted font-rp">Aucune vidéo sélectionnée.</p>
        <button onClick={() => navigate('/videos')} className="mt-4 text-rp-accent font-rp font-medium hover:underline">Retour aux vidéos</button>
      </div>
      </div>
    )
  }

  // Séparer les sections de contenu des métadonnées
  const a = analysis || {}
  const metaData = {}
  const allEntries = Object.entries(a)
  const allKeys = allEntries.map(([k]) => k)
  const sections = []
  for (const [key, val] of allEntries) {
    if (META_KEYS.includes(key)) { metaData[key] = val; continue }
    if (RENDERED_KEYS.includes(key)) continue // déjà rendu par composant dédié
    if (val === null || val === undefined) continue
    if (typeof val === 'string' && key.endsWith('_confidence')) continue
    // Filtrer les doublons EN/FR au niveau section
    if (key.endsWith('_en') && allKeys.includes(key.replace(/_en$/, '_fr'))) continue
    sections.push({ key, label: getLabel(key), icon: getIcon(key), order: getSectionOrder(key), data: val, confidence: typeof val === 'object' && !Array.isArray(val) ? val.confidence : a[`${key}_confidence`] })
  }
  const humanReview = a.sections_requiring_human_review

  return (
    <div className="report-premium -m-8 p-8 min-h-screen">
    <div className="max-w-4xl mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-1 text-xs font-rp uppercase tracking-wider mb-1">
        <button onClick={() => navigate('/videos')} className="text-rp-muted hover:text-rp-accent transition-colors">Vidéos</button>
        <span className="text-rp-muted/40">&gt;</span>
        <span className="text-rp-muted">{video.account}</span>
        <span className="text-rp-muted/40">&gt;</span>
        <span className="text-rp-text2 font-medium">Rapport d'analyse</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-rp font-bold text-3xl text-rp-text tracking-tight">ANALYSE MARKETING</h1>
        {analysis && (
          <div className="flex items-center gap-3">
            <button onClick={() => {
              const md = generateFullMarkdown(video, analysis, cloning, summary)
              const blob = new Blob([md], { type: 'text/markdown' })
              const el = document.createElement('a'); el.href = URL.createObjectURL(blob); el.download = `analyse-${video.account}.md`; el.click()
            }} className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-rp font-medium text-rp-text2 hover:bg-rp-bg3 transition-colors border border-rp-border">
              <Download size={16} /> Télécharger MD
            </button>
            <button onClick={() => navigate('/clone', { state: { video, analysisId } })} className="flex items-center gap-2 bg-rp-accent hover:bg-rp-accent/90 text-white font-rp font-medium text-sm px-4 py-2.5 rounded-lg transition-colors">
              <Rocket size={16} /> Recréer le Buzz
            </button>
          </div>
        )}
      </div>

      {/* Card récap vidéo */}
      <div className="bg-rp-bg2 rounded-2xl p-5 border border-rp-border flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          {video.thumbnail ? <img src={video.thumbnail} alt="" className="w-14 h-20 rounded-xl object-cover shrink-0" /> : <div className="w-14 h-20 rounded-xl bg-rp-bg3 flex items-center justify-center shrink-0">🎬</div>}
          <div className="flex items-center gap-4 flex-wrap">
            <span className="font-rp font-medium text-sm text-on-surface">{video.account}</span>
            {video.videoUrl && <a href={video.videoUrl} target="_blank" rel="noopener noreferrer" className="text-rp-muted/40 hover:text-rp-accent transition-colors"><ExternalLink size={13} /></a>}
            <span className="flex items-center gap-1 text-sm text-rp-text2 font-rp"><Eye size={14} /> {formatNumber(video.views)} vues</span>
            {metaData.video_length_sec && <span className="text-sm text-rp-text2 font-rp">{metaData.video_length_sec}s</span>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-rp font-semibold text-rp-text2 uppercase tracking-widest">Score</span>
          <ScoreCircle score={video.score} size={42} details={video.scoreDetails} scoreType="priority" />
        </div>
      </div>

      {/* Bandeau cache Supabase */}
      {isCached && !analyzing && (
        <div className="bg-tertiary/10 rounded-xl px-5 py-3 mb-4 flex items-center justify-between">
          <p className="text-sm font-rp text-tertiary">
            📋 Analyse chargée depuis le cache
            {cachedAt && <span className="text-tertiary/60 ml-1">— {new Date(cachedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span>}
          </p>
          <button
            onClick={() => startAnalysis(true)}
            disabled={analyzing}
            className="flex items-center gap-1.5 text-sm font-rp font-medium text-tertiary hover:text-tertiary/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            🔄 Relancer l'analyse
          </button>
        </div>
      )}

      {analyzing && <AnalysisStepper step={step} />}

      {/* Bandeau BLEU — analyse déjà en cours côté backend (dédup in-flight) */}
      {errorCode === 'IN_PROGRESS' && !analyzing && !analysis && (
        <div className="bg-sky-500/10 border border-sky-500/20 rounded-xl p-5 mb-6 flex items-start gap-3">
          <Loader2 size={18} className="text-sky-500 shrink-0 mt-0.5 animate-spin" />
          <div>
            <p className="text-sm text-sky-700 font-rp font-medium">Une analyse de cette vidéo est déjà en cours, patience...</p>
            <p className="text-xs text-sky-700/70 font-rp mt-1">Recharge la page dans une minute pour voir le résultat.</p>
          </div>
        </div>
      )}

      {/* Bandeau ROUGE — seulement si l'analyse est totalement absente (et pas un IN_PROGRESS) */}
      {error && !analyzing && !analysis && errorCode !== 'IN_PROGRESS' && (
        <div className="bg-rp-danger/10 border border-rp-danger/20 rounded-xl p-5 mb-6 flex items-start gap-3">
          <XCircle size={18} className="text-rp-danger shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-rp-danger font-rp font-medium">{error}</p>
            <div className="mt-2 flex items-center gap-3">
              {errorCode === 'RATE_LIMIT' && retryCountdown > 0 ? (
                <span className="text-xs text-rp-muted font-rp">Réessayer dans {retryCountdown}s...</span>
              ) : (
                <button onClick={() => startAnalysis()} disabled={analyzing} className="text-xs text-rp-accent font-rp font-medium hover:underline disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline">
                  Réessayer l'analyse
                </button>
              )}
              {errorCode === 'INVALID_KEY' && (
                <button onClick={() => navigate('/settings')} className="text-xs text-rp-accent font-rp font-medium hover:underline">
                  Aller dans les Paramètres
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Bandeau JAUNE — analyse OK mais prompts de clonage manquants */}
      {analysis && !cloning && !analyzing && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex items-start gap-3">
          <span className="text-amber-500 shrink-0 mt-0.5 text-lg">⚠️</span>
          <div>
            <p className="text-sm text-amber-800 font-rp font-medium">L'analyse est complète mais les prompts de recréation n'ont pas pu être générés.</p>
            <button onClick={() => startAnalysis(true)} disabled={analyzing} className="mt-1 text-xs text-rp-accent font-rp font-medium hover:underline disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline">
              Relancer l'analyse pour les obtenir
            </button>
          </div>
        </div>
      )}

      {analysis && !analyzing && (
        <>
          {/* Onglets */}
          <div className="flex items-center gap-6 mb-6">
            {['autopsy', 'technical', 'cloning'].map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`font-rp text-sm pb-2 transition-colors ${activeTab === tab ? 'text-rp-accent font-semibold border-b-2 border-rp-accent' : 'text-rp-text2 hover:text-rp-text'}`}>
                {tab === 'autopsy' ? 'Autopsie du Buzz' : tab === 'technical' ? 'Rapport technique' : 'Prompts de recréation'}
              </button>
            ))}
          </div>

          {/* ─── Onglet 1 : Autopsie du Buzz (marketing : pourquoi ça marche) ─── */}
          {activeTab === 'autopsy' && (
            <div className="space-y-4">
              {/* Summary Markdown */}
              {summary ? (
                <div className="bg-rp-bg2 rounded-2xl p-8 border border-rp-border shadow-rp">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="font-rp font-bold text-xl text-rp-text tracking-tight">Autopsie du Buzz</h2>
                    <span className="flex items-center gap-1.5 bg-rp-accent/20 text-rp-accent text-[10px] font-rp font-semibold px-3 py-1.5 rounded-full uppercase tracking-wider"><Sparkles size={12} /> Résumé IA</span>
                  </div>
                  <RenderMarkdown text={summary} />
                </div>
              ) : (
                <div className="bg-rp-bg2 rounded-2xl p-8 text-center border border-rp-border">
                  <p className="text-rp-muted font-rp text-sm">Résumé non disponible.</p>
                </div>
              )}

              {/* Sections marketing routées ici (target audience, strategy, virality, engagement) */}
              {[
                { key: 'engagement_retention', data: a.engagement_retention },
                { key: 'target_audience', data: a.target_audience },
                { key: 'marketing_strategy', data: a.marketing_strategy },
                { key: 'virality_potential', data: a.virality_potential },
                { key: 'platform_suitability', data: a.platform_suitability },
                { key: 'clone_strategy', data: a.clone_strategy },
                { key: 'creator_intent', data: a.creator_intent_fr || a.creator_intent_en || a.creator_intent },
              ].filter(s => s.data).map(({ key, data }) => (
                <Section key={key} title={getLabel(key)} icon={getIcon(key)} confidence={typeof data === 'object' ? data.confidence : undefined} defaultOpen={false}>
                  {typeof data === 'string' ? (
                    <p className="font-rp text-sm text-rp-text2 leading-relaxed">{data}</p>
                  ) : typeof data === 'object' ? (
                    <RenderObject data={data} />
                  ) : (
                    <p className="font-rp text-sm text-rp-text">{String(data)}</p>
                  )}
                </Section>
              ))}

              <p className="text-xs text-rp-muted font-rp flex items-center gap-1.5 px-2"><Sparkles size={12} /> Analysé avec Gemini 2.5 Flash</p>
            </div>
          )}

          {/* ─── Onglet 2 : Rapport technique (comment c'est fait) ─── */}
          {activeTab === 'technical' && (
            <div className="space-y-6">
              {/* 1. Score de viralité */}
              <ViralityScore score={video.score || 0} metadata={video} />

              {/* 2. Arc de tension */}
              {(() => {
                const emotionalArc = a.narrative_structure?.emotional_arc_fr || a.narrative_structure?.emotional_arc_en || a.engagement_retention?.emotional_arc_fr || a.narrative_structure?.narrative_arc_fr || ''
                const shotBk = a.editing_rhythm?.shot_breakdown || []
                const dur = a.duration_sec || metaData.video_length_sec || 15
                return emotionalArc ? <TensionArc emotionalArc={emotionalArc} shotBreakdown={shotBk} totalDuration={dur} /> : null
              })()}

              {/* 3. Hook */}
              {a.hook_analysis && (
                <Section title="⚡ Analyse du Hook" confidence={a.hook_analysis.confidence} defaultOpen>
                  <RenderObject data={a.hook_analysis} />
                </Section>
              )}

              {/* 4. Audio (SANS prompts Suno/Udio) */}
              {(() => {
                const audio = a.audio_design || a.audio_direction || a.audio_analysis
                if (!audio) return null
                return (
                  <Section title="🎵 Design Audio" confidence={audio.confidence} defaultOpen>
                    <div className="space-y-3">
                      <div className="flex items-center gap-3 flex-wrap">
                        {audio.audio_type && <span className="bg-rp-accent/10 text-rp-accent text-xs font-rp font-medium rounded-full px-2.5 py-0.5">{audio.audio_type}</span>}
                        {(audio.music_genre_fr || audio.genre_en) && <span className="text-sm text-rp-text2 font-rp">{audio.music_genre_fr || audio.genre_en}</span>}
                      </div>
                      {audio.bpm_estimate > 0 && <p className="font-rp-mono text-lg font-bold text-rp-text">♫ {audio.bpm_estimate} BPM</p>}
                      {(audio.music_mood_fr || audio.mood_en) && <p className="text-sm text-rp-text2 font-rp">{audio.music_mood_fr || audio.mood_en}</p>}
                      {audio.is_copyrighted_likely ? (
                        <span className="bg-rp-warning/20 text-rp-warning rounded-full px-2.5 py-0.5 text-xs font-rp font-medium">⚠️ Musique commerciale probable</span>
                      ) : audio.is_original_sound ? (
                        <span className="bg-rp-success/20 text-rp-success rounded-full px-2.5 py-0.5 text-xs font-rp font-medium">🎵 Son original</span>
                      ) : null}
                    </div>
                  </Section>
                )
              })()}

              {/* 5. Composition Visuelle + Scènes */}
              {(() => {
                const vc = a.visual_composition
                console.log('[DEBUG] visual_composition:', vc, '| scene_descriptions:', vc?.scene_descriptions?.length, '| dominant_colors:', vc?.dominant_colors, '| kelvin:', vc?.lighting_kelvin_estimate)
                if (!vc) return null
                return (
                  <div>
                    <Section title="🎨 Composition Visuelle" confidence={vc.confidence} defaultOpen>
                      <div className="space-y-4">
                        {vc.aesthetic_fr && <p className="text-sm text-rp-text2 font-rp">{vc.aesthetic_fr}</p>}
                        {vc.visual_style_fr && <p className="text-sm text-rp-text2 font-rp">{vc.visual_style_fr}</p>}
                        {vc.background_description_fr && <p className="text-sm text-rp-muted font-rp">🏠 {vc.background_description_fr}</p>}
                        {vc.dominant_colors && <ColorPalette colors={vc.dominant_colors} label="Couleurs dominantes" />}
                        {vc.lighting_kelvin_estimate && <KelvinGauge kelvin={vc.lighting_kelvin_estimate} />}
                      </div>
                    </Section>
                    {(vc.scene_descriptions || []).map((scene, i) => (
                      <div key={i} className="mt-4"><SceneCard scene={scene} index={i} /></div>
                    ))}
                  </div>
                )
              })()}

              {/* 6. Personnages */}
              {(() => {
                const chars = a.character_analysis?.characters || a.characters || []
                const dur = a.duration_sec || metaData.video_length_sec || 15
                return chars.length > 0 ? (
                  <div>
                    <p className="text-[10px] font-rp font-semibold text-rp-muted uppercase tracking-wider mb-3">🤖 Personnages</p>
                    <div className="space-y-4">
                      {chars.map((char, i) => <CharacterCard key={i} character={char} totalDuration={dur} />)}
                    </div>
                  </div>
                ) : null
              })()}

              {/* 7+. Sections dynamiques restantes (montage, narration, texte, qualité) */}
              {sections.sort((a, b) => a.order - b.order).map(({ key, label, icon, data, confidence }, i) => (
                <Section key={key} title={label} icon={icon} confidence={confidence} defaultOpen={i === 0}>
                  {typeof data === 'string' ? (
                    data.length > 100 ? <p className="font-rp text-sm text-rp-text2 leading-relaxed">{data}</p> : <CopyBlock text={data} />
                  ) : Array.isArray(data) ? (
                    <div className="space-y-2">
                      {data.map((item, j) => (
                        <div key={j} className="bg-rp-bg3/50 rounded-xl p-4 border border-rp-border">
                          {typeof item === 'string' ? <p className="text-sm font-rp text-rp-text2">• {item}</p> : <RenderObject data={item} />}
                        </div>
                      ))}
                    </div>
                  ) : typeof data === 'object' ? (
                    <ShotBreakdownAware data={data} sectionKey={key} />
                  ) : (
                    <p className="font-rp text-sm text-rp-text">{String(data)}</p>
                  )}
                </Section>
              ))}

              {humanReview?.length > 0 && (
                <div className="bg-rp-warning/10 border border-rp-warning/20 rounded-xl p-4">
                  <p className="text-xs font-rp font-semibold text-rp-warning mb-1">Sections à vérifier :</p>
                  <ul className="text-xs font-rp text-rp-warning/80 space-y-0.5">
                    {humanReview.map((s, i) => <li key={i}>• {s}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* ─── Onglet 3 : Prompts de recréation (comment le refaire) ─── */}
          {activeTab === 'cloning' && (
            <div className="space-y-6">
              {/* Section Audio Prompts (déplacés depuis Rapport Technique) */}
              {(() => {
                const audio = a.audio_design || a.audio_direction || a.audio_analysis
                return (audio?.suno_prompt_en || audio?.udio_prompt_en) ? (
                  <Section title="🎵 Prompts Audio" defaultOpen>
                    <div className="space-y-3">
                      {audio.suno_prompt_en && <CopyBlock label="🎹 Prompt Suno" text={audio.suno_prompt_en} />}
                      {audio.udio_prompt_en && <CopyBlock label="🎸 Prompt Udio" text={audio.udio_prompt_en} />}
                    </div>
                  </Section>
                ) : null
              })()}

              {/* Section Character DNA copiable */}
              {(() => {
                const chars = a.character_analysis?.characters || a.characters || []
                return chars.length > 0 ? (
                  <Section title="👤 Character DNA (pour image gen)" defaultOpen>
                    <div className="space-y-3">
                      {chars.map((c, i) => (
                        <CopyBlock key={i} label={`${c.character_id || `Personnage ${i + 1}`}`} text={c.character_dna_en || c.appearance_en || ''} />
                      ))}
                    </div>
                  </Section>
                ) : null
              })()}

              {/* Section Scènes (descriptions pour image gen) */}
              {(() => {
                const scenes = a.visual_composition?.scene_descriptions || []
                return scenes.length > 0 ? (
                  <Section title="🎬 Descriptions Scènes (pour image gen)" defaultOpen={false}>
                    <div className="space-y-3">
                      {scenes.map((s, i) => (
                        <CopyBlock key={i} label={`Scène ${String(i + 1).padStart(2, '0')}`} text={s.description_fr || s.description_en || s.location_description_en || ''} />
                      ))}
                    </div>
                  </Section>
                ) : null
              })()}

              {/* Section Prompts Vidéo I2V (le vrai ClonePromptsPanel) */}
              <ClonePromptsPanel cloning={cloning} />
            </div>
          )}
        </>
      )}
    </div>
    </div>
  )
}
