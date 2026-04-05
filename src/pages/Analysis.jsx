import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Download, Zap, Eye, Loader2, CheckCircle2, XCircle, ChevronDown, ChevronRight, Copy, Check, Sparkles, ExternalLink } from 'lucide-react'
import ScoreCircle from '../components/ScoreCircle'
import { runAnalysisPipeline } from '../utils/gemini'

function formatNumber(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return String(n)
}

// ─── Stepper de progression ───
function AnalysisStepper({ step }) {
  const steps = [
    'Récupération de la vidéo',
    'Upload vers Gemini',
    'Traitement vidéo',
    'Analyse en cours',
    'Génération du rapport',
    'Rapport prêt',
  ]

  return (
    <div className="max-w-md mx-auto py-12">
      <div className="relative pl-8">
        {steps.map((label, i) => {
          const isDone = i < step.index
          const isCurrent = i === step.index
          const isPending = i > step.index
          return (
            <div key={i} className="relative pb-6 last:pb-0">
              {i < steps.length - 1 && (
                <div className={`absolute left-[-20px] top-7 w-0.5 h-full ${isDone ? 'bg-green-500' : isCurrent ? 'bg-primary/30' : 'border-l-2 border-dashed border-outline-variant/20'}`} />
              )}
              <div className="absolute left-[-32px] top-0.5">
                {isDone ? (
                  <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                    <CheckCircle2 size={14} className="text-white" />
                  </div>
                ) : isCurrent ? (
                  <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                    <Loader2 size={14} className="text-white animate-spin" />
                  </div>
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

// ─── Accordéon section technique ───
function AccordionSection({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="bg-surface-container-lowest rounded-xl shadow-ambient overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-6 py-4 hover:bg-surface-container/20 transition-colors">
        <h3 className="font-headline font-black text-sm text-on-surface tracking-tight">{title}</h3>
        {open ? <ChevronDown size={18} className="text-on-surface-variant/50" /> : <ChevronRight size={18} className="text-on-surface-variant/50" />}
      </button>
      {open && <div className="px-6 pb-5">{children}</div>}
    </div>
  )
}

// ─── Bloc code copiable ───
function CopyBlock({ text }) {
  const [copied, setCopied] = useState(false)
  const handleCopy = () => {
    navigator.clipboard.writeText(text).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="relative bg-surface-container-highest/50 rounded-lg p-3 mt-2">
      <pre className="text-xs font-body text-on-surface whitespace-pre-wrap break-words">{text}</pre>
      <button onClick={handleCopy} className="absolute top-2 right-2 text-on-surface-variant/30 hover:text-primary transition-colors">
        {copied ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
      </button>
    </div>
  )
}

// ─── Rendu Markdown simple ───
function RenderMarkdown({ text }) {
  if (!text) return null
  const html = text
    .replace(/^## (.+)$/gm, '<h2 class="font-headline font-black text-lg text-on-surface tracking-tight mt-6 mb-2">$1</h2>')
    .replace(/^### (.+)$/gm, '<h3 class="font-body font-semibold text-sm text-on-surface mt-4 mb-1">$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/✅/g, '<span class="text-green-600">✅</span>')
    .replace(/❌/g, '<span class="text-red-500">❌</span>')
    .replace(/\n/g, '<br />')
  return <div className="font-body text-sm text-on-surface-variant leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />
}

export default function Analysis() {
  const navigate = useNavigate()
  const location = useLocation()
  const video = location.state?.video
  const [step, setStep] = useState({ index: 0, label: '', extra: '', total: 6 })
  const [analyzing, setAnalyzing] = useState(false)
  const [report, setReport] = useState(null)
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState('autopsy')

  // Lancer l'analyse au montage si on a une vidéo
  useEffect(() => {
    if (!video?.videoUrl && !video?.raw?.webVideoUrl) return
    startAnalysis()
  }, [])

  const startAnalysis = async () => {
    const tiktokUrl = video.videoUrl || video.raw?.webVideoUrl
    if (!tiktokUrl) { setError('URL TikTok introuvable. Cette vidéo n\'a pas de lien TikTok.'); return }

    setAnalyzing(true)
    setError('')

    const videoInfoPayload = {
      account: video.account,
      views: video.views,
      likes: video.likes,
      shares: video.shares,
      saves: video.saves,
      score: video.score,
      coverUrl: video.thumbnail,
      webVideoUrl: tiktokUrl,
    }

    const result = await runAnalysisPipeline(tiktokUrl, videoInfoPayload, {
      onStep: (s) => setStep(s),
    })

    if (result.error) {
      setError(result.error)
      if (result.report) setReport(result.report) // rapport partiel si résumé échoué
    } else {
      setReport(result.report)
      setSummary(result.summary)
    }
    setAnalyzing(false)
  }

  if (!video) {
    return (
      <div className="max-w-4xl mx-auto py-12 text-center">
        <p className="text-on-surface-variant font-body">Aucune vidéo sélectionnée.</p>
        <button onClick={() => navigate('/videos')} className="mt-4 text-primary font-body font-medium hover:underline">
          Retour aux vidéos
        </button>
      </div>
    )
  }

  const hook = report?.hook_analysis
  const overview = report?.video_overview
  const structure = report?.narrative_structure
  const rhythm = report?.editing_rhythm
  const clipPlan = report?.faithful_clone_blueprint?.clip_plan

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
        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
          ANALYSE MARKETING
        </h1>
        {report && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                const md = summary || JSON.stringify(report, null, 2)
                const blob = new Blob([md], { type: 'text/markdown' })
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a'); a.href = url; a.download = `analyse-${video.account}.md`; a.click()
              }}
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
        )}
      </div>

      {/* Card récap vidéo */}
      <div className="bg-surface-container-lowest rounded-xl p-5 shadow-ambient flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          {video.thumbnail ? (
            <img src={video.thumbnail} alt="" className="w-14 h-20 rounded-xl object-cover shrink-0" />
          ) : (
            <div className="w-14 h-20 rounded-xl bg-gradient-to-br from-on-surface/20 to-on-surface/5 flex items-center justify-center shrink-0">🎬</div>
          )}
          <div className="flex items-center gap-4 flex-wrap">
            <span className="font-body font-medium text-sm text-on-surface">{video.account}</span>
            {video.videoUrl && (
              <a href={video.videoUrl} target="_blank" rel="noopener noreferrer" className="text-on-surface-variant/30 hover:text-primary transition-colors">
                <ExternalLink size={13} strokeWidth={1.5} />
              </a>
            )}
            <span className="flex items-center gap-1 text-sm text-on-surface-variant font-body">
              <Eye size={14} strokeWidth={1.5} /> {formatNumber(video.views)} vues
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Score</span>
          <ScoreCircle score={video.score} size={42} details={video.scoreDetails} scoreType="priority" />
        </div>
      </div>

      {/* ─── Analyse en cours : Stepper ─── */}
      {analyzing && <AnalysisStepper step={step} />}

      {/* Erreur */}
      {error && !analyzing && (
        <div className="bg-error-container rounded-xl p-5 mb-6 flex items-start gap-3">
          <XCircle size={18} className="text-error shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-on-error-container font-body font-medium">{error}</p>
            <button onClick={startAnalysis} className="mt-2 text-xs text-primary font-body font-medium hover:underline">
              Réessayer l'analyse
            </button>
          </div>
        </div>
      )}

      {/* ─── Rapport ─── */}
      {report && !analyzing && (
        <>
          {/* Onglets */}
          <div className="flex items-center gap-6 mb-6">
            <button
              onClick={() => setActiveTab('autopsy')}
              className={`font-body text-sm pb-2 transition-colors ${activeTab === 'autopsy' ? 'text-primary font-semibold border-b-2 border-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
            >
              Autopsie du Buzz
            </button>
            <button
              onClick={() => setActiveTab('technical')}
              className={`font-body text-sm pb-2 transition-colors ${activeTab === 'technical' ? 'text-primary font-semibold border-b-2 border-primary' : 'text-on-surface-variant hover:text-on-surface'}`}
            >
              Rapport technique
            </button>
          </div>

          {/* ─── Onglet 1 : Autopsie du Buzz ─── */}
          {activeTab === 'autopsy' && (
            <div className="space-y-4">
              {summary ? (
                <div className="bg-inverse-surface rounded-xl p-8">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-headline font-black text-xl text-inverse-on-surface tracking-tight">
                      Autopsie du Buzz
                    </h2>
                    <span className="flex items-center gap-1.5 bg-white/10 text-white/70 text-[10px] font-body font-semibold px-3 py-1.5 rounded-full uppercase tracking-wider">
                      <Sparkles size={12} strokeWidth={1.5} /> Résumé IA
                    </span>
                  </div>
                  <div className="text-inverse-on-surface/80">
                    <RenderMarkdown text={summary} />
                  </div>
                </div>
              ) : (
                <div className="bg-surface-container rounded-xl p-8 text-center">
                  <p className="text-on-surface-variant font-body text-sm">Résumé non disponible.</p>
                </div>
              )}

              {/* Hook highlight */}
              {hook && (
                <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
                  <div className="flex items-center gap-2 mb-3">
                    <Zap size={18} className="text-primary" />
                    <h3 className="font-headline font-black text-base text-on-surface tracking-tight">Hook</h3>
                    {hook.hook_score && (
                      <span className={`text-xs font-body font-bold px-2 py-0.5 rounded-full ${hook.hook_score >= 70 ? 'bg-green-100 text-green-700' : hook.hook_score >= 40 ? 'bg-orange-100 text-orange-700' : 'bg-surface-container-high text-on-surface-variant'}`}>
                        {hook.hook_score}/100
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-body text-on-surface-variant">{hook.description}</p>
                  <div className="mt-3 flex items-center gap-4 text-xs font-body text-on-surface-variant/60">
                    <span>Type : <strong className="text-on-surface">{hook.hook_type}</strong></span>
                    <span>Trigger : <strong className="text-on-surface">{hook.psychological_trigger}</strong></span>
                    <span>{hook.start_sec}-{hook.end_sec}s</span>
                  </div>
                </div>
              )}

              <p className="text-xs text-on-surface-variant/50 font-body flex items-center gap-1.5 px-2">
                <Sparkles size={12} /> Analysé avec Gemini 2.5 Flash
              </p>
            </div>
          )}

          {/* ─── Onglet 2 : Rapport technique ─── */}
          {activeTab === 'technical' && (
            <div className="space-y-3">
              {overview && (
                <AccordionSection title="Vue d'ensemble" defaultOpen>
                  <div className="grid grid-cols-4 gap-3">
                    {Object.entries(overview).map(([k, v]) => (
                      <div key={k} className="bg-surface-container/50 rounded-lg p-3">
                        <p className="text-[10px] font-body text-on-surface-variant/60 uppercase tracking-wider">{k.replace(/_/g, ' ')}</p>
                        <p className="font-body font-medium text-sm text-on-surface mt-0.5">{String(v)}</p>
                      </div>
                    ))}
                  </div>
                </AccordionSection>
              )}

              {hook && (
                <AccordionSection title="Analyse du Hook">
                  <p className="text-sm font-body text-on-surface-variant">{hook.description}</p>
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    <div className="bg-surface-container/50 rounded-lg p-3">
                      <p className="text-[10px] font-body text-on-surface-variant/60 uppercase">Type</p>
                      <p className="font-body font-medium text-sm">{hook.hook_type}</p>
                    </div>
                    <div className="bg-surface-container/50 rounded-lg p-3">
                      <p className="text-[10px] font-body text-on-surface-variant/60 uppercase">Trigger</p>
                      <p className="font-body font-medium text-sm">{hook.psychological_trigger}</p>
                    </div>
                    <div className="bg-surface-container/50 rounded-lg p-3">
                      <p className="text-[10px] font-body text-on-surface-variant/60 uppercase">Score</p>
                      <p className="font-body font-bold text-lg text-primary">{hook.hook_score}/100</p>
                    </div>
                  </div>
                </AccordionSection>
              )}

              {structure && (
                <AccordionSection title="Structure narrative">
                  <p className="text-sm font-body"><strong>Type :</strong> {structure.type}</p>
                  {structure.beats && <p className="text-sm font-body text-on-surface-variant mt-1"><strong>Beats :</strong> {structure.beats.join(' → ')}</p>}
                  {structure.loop_potential && <p className="text-sm font-body text-on-surface-variant mt-1"><strong>Loop :</strong> {structure.loop_potential}</p>}
                </AccordionSection>
              )}

              {report.shot_list && (
                <AccordionSection title={`Shot list (${report.shot_list.length} plans)`}>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-body">
                      <thead>
                        <tr className="text-on-surface-variant/60 uppercase tracking-wider">
                          <th className="text-left py-2 pr-3">#</th>
                          <th className="text-left py-2 pr-3">Durée</th>
                          <th className="text-left py-2 pr-3">Caméra</th>
                          <th className="text-left py-2">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.shot_list.map((shot, i) => (
                          <tr key={i} className="text-on-surface">
                            <td className="py-2 pr-3 text-on-surface-variant/50">{shot.shot_number}</td>
                            <td className="py-2 pr-3">{shot.start_sec}-{shot.end_sec}s</td>
                            <td className="py-2 pr-3">{shot.camera}</td>
                            <td className="py-2">{shot.action}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </AccordionSection>
              )}

              {rhythm && (
                <AccordionSection title="Rythme et montage">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-surface-container/50 rounded-lg p-3">
                      <p className="text-[10px] font-body text-on-surface-variant/60 uppercase">Cuts/5s</p>
                      <p className="font-body font-medium text-sm">{rhythm.avg_cuts_per_5s}</p>
                    </div>
                    <div className="bg-surface-container/50 rounded-lg p-3">
                      <p className="text-[10px] font-body text-on-surface-variant/60 uppercase">Pacing</p>
                      <p className="font-body font-medium text-sm">{rhythm.pacing}</p>
                    </div>
                    <div className="bg-surface-container/50 rounded-lg p-3">
                      <p className="text-[10px] font-body text-on-surface-variant/60 uppercase">Transitions</p>
                      <p className="font-body font-medium text-sm">{rhythm.transitions?.join(', ')}</p>
                    </div>
                  </div>
                </AccordionSection>
              )}

              {clipPlan && clipPlan.length > 0 && (
                <AccordionSection title={`Prompts de clonage (${clipPlan.length} clips)`}>
                  <div className="space-y-3">
                    {clipPlan.map((clip, i) => (
                      <div key={i}>
                        <p className="text-xs font-body font-semibold text-on-surface">
                          Clip {clip.clip_number} ({clip.start_sec}-{clip.end_sec}s)
                        </p>
                        <CopyBlock text={clip.ai_video_prompt} />
                      </div>
                    ))}
                  </div>
                </AccordionSection>
              )}

              {report.engagement_drivers && (
                <AccordionSection title="Engagement drivers">
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(report.engagement_drivers).map(([k, v]) => (
                      <div key={k} className="bg-surface-container/50 rounded-lg p-3">
                        <p className="text-[10px] font-body text-on-surface-variant/60 uppercase">{k.replace(/_/g, ' ')}</p>
                        <ul className="mt-1 text-xs font-body text-on-surface-variant">
                          {(Array.isArray(v) ? v : [v]).map((item, j) => <li key={j}>• {item}</li>)}
                        </ul>
                      </div>
                    ))}
                  </div>
                </AccordionSection>
              )}

              {report.brand_adaptation && (
                <AccordionSection title="Adaptation marque">
                  <div className="space-y-2 text-sm font-body text-on-surface-variant">
                    <p><strong>Mécanique transférable :</strong> {report.brand_adaptation.transferable_mechanic}</p>
                    <p><strong>Insertion produit :</strong> {report.brand_adaptation.product_insertion}</p>
                    <p><strong>CTA :</strong> {report.brand_adaptation.cta}</p>
                  </div>
                </AccordionSection>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
