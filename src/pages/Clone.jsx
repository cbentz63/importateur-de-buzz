import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Copy, Sparkles, ShoppingBag, Check, Eye, Star } from 'lucide-react'
import HelpButton from '../components/HelpButton'
import ScoreCircle from '../components/ScoreCircle'
import { useApiKeyGuard } from '../hooks/useApiKeyGuard'
import MissingKeysToast from '../components/MissingKeysToast'

const CLONE_MODES = [
  {
    id: 'faithful',
    icon: Copy,
    title: 'FIDÈLE',
    description: 'Reproduit quasi identique.',
    detail: 'Seule modif : la langue.',
  },
  {
    id: 'intelligent',
    icon: Sparkles,
    title: 'INTELLIGENT',
    description: 'Même structure, ton style.',
    detail: 'Décris ta vision créative.',
  },
  {
    id: 'brand',
    icon: ShoppingBag,
    title: 'MARQUE',
    description: 'Même mécanique, ton produit.',
    detail: 'Photo + description requis.',
  },
]

const AI_MODELS = [
  { id: 'seedance_1_5_pro', name: 'Seedance 1.5 Pro', price: 0.10, badge: 'Recommandé', badgeColor: 'bg-green-100 text-green-700', subtitle: 'Bon rapport qualité/prix' },
  { id: 'kling_3_0', name: 'Kling 3.0', price: 0.60, badge: null, badgeColor: '', subtitle: 'Consistency élevée' },
  { id: 'grok_imagine', name: 'Grok Imagine', price: 0.10, badge: null, badgeColor: '', subtitle: '7 images ref max' },
  { id: 'seedance_2_0_fast', name: 'Seedance 2.0 Fast', price: 0.83, badge: 'Haute qualité', badgeColor: 'bg-tertiary/10 text-tertiary', subtitle: 'Multimodal, humains réalistes' },
  { id: 'seedance_2_0', name: 'Seedance 2.0', price: 1.03, badge: 'Ultra qualité', badgeColor: 'bg-primary/10 text-primary', badgeIcon: true, subtitle: 'Le meilleur, sans concession' },
]

const LANGUAGES = [
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'de', label: 'Deutsch' },
  { code: 'pt', label: 'Português' },
  { code: 'it', label: 'Italiano' },
]

function formatNum(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M'
  if (n >= 1_000) return Math.round(n / 1_000) + 'K'
  return String(n || 0)
}

export default function Clone() {
  const navigate = useNavigate()
  const location = useLocation()
  const video = location.state?.video || {}
  console.log('[Clone] video from state:', { account: video.account, views: video.views, score: video.score, thumbnail: video.thumbnail?.slice(0, 50), keys: Object.keys(video) })
  const [mode, setMode] = useState('intelligent')
  const [keepAudio, setKeepAudio] = useState(true)
  const [model, setModel] = useState('seedance_1_5_pro')
  const [language, setLanguage] = useState('fr')
  const [creative, setCreative] = useState('')
  const [brandPhoto, setBrandPhoto] = useState('')
  const [brandDesc, setBrandDesc] = useState('')

  const [missingKeys, setMissingKeys] = useState(null)
  const { guardAndGetKeys } = useApiKeyGuard({ onMissingKeys: (m) => setMissingKeys(m) })

  const selectedModel = AI_MODELS.find(m => m.id === model)
  const clipCount = 9
  const totalCost = (selectedModel?.price || 0) * clipCount

  const handleLaunch = () => {
    const apiKeys = guardAndGetKeys()
    if (!apiKeys) return // MissingKeysToast s'affiche via le guard
    // Mapper les IDs frontend → backend
    const MODEL_MAP = { seedance_1_5_pro: 'seedance_1.5', seedance_2_0: 'seedance_2.0', seedance_2_0_fast: 'seedance_2.0', kling_3_0: 'kling_3.0', grok_imagine: 'grok_imagine' }
    navigate('/clone/progress', { state: {
      video,
      apiKeys,
      mode: mode === 'intelligent' ? 'smart' : 'faithful',
      model: MODEL_MAP[model] || 'seedance_1.5',
      supabase_url: localStorage.getItem('supabase_url') || '',
      supabase_key: localStorage.getItem('supabase_anon_key') || '',
    } })
  }

  return (
    <div className="max-w-4xl">
      {/* Breadcrumb */}
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-body text-on-surface-variant/50 uppercase tracking-wider">
          Vidéos &gt; {video.account || '...'} &gt; <span className="text-on-surface-variant">Recréer</span>
        </p>
        <span className="text-xs font-body font-semibold text-on-surface-variant uppercase tracking-widest">
          Configuration recréation
        </span>
      </div>

      <div className="flex items-center gap-4 mb-8">
        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
          RECRÉER
        </h1>
        <HelpButton
          sectionId="clone_overview"
          variant="pill"
          title="Comment fonctionne le recréation"
          description="Le recréation analyse la vidéo source avec Gemini, extrait les frames, génère des clips IA."
        />
      </div>

      {/* Card récap vidéo source */}
      <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient flex items-center gap-5 mb-8">
        {video.thumbnail ? (
          <img src={video.thumbnail} alt="" className="w-24 h-32 rounded-xl object-cover shrink-0" />
        ) : (
          <div className="w-24 h-32 rounded-xl bg-gradient-to-br from-on-surface/20 to-on-surface/5 flex items-center justify-center shrink-0">
            <span className="text-3xl">🎬</span>
          </div>
        )}
        <div className="flex-1">
          <p className="text-[10px] font-body font-semibold text-primary uppercase tracking-widest mb-1">
            Source
          </p>
          <h3 className="font-headline font-black text-lg text-on-surface tracking-tight">
            {video.account || 'Vidéo source'}
          </h3>
          <div className="mt-2 flex items-center gap-4">
            {video.views != null && (
              <span className="text-xs font-body text-on-surface-variant">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-on-surface-variant/60">Vues</span>{' '}
                <span className="font-semibold text-on-surface text-sm">{formatNum(video.views)}</span>
              </span>
            )}
            {video.score != null && (
              <span className="text-xs font-body text-on-surface-variant">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-on-surface-variant/60">Score</span>{' '}
                <span className="font-semibold text-on-surface text-sm">{video.score}</span>
              </span>
            )}
            {(() => {
              const dur = video.duration || video.raw?.videoMeta?.duration || video.raw?.video?.duration || 0
              if (!dur) return null
              const m = Math.floor(dur / 60)
              const s = Math.floor(dur % 60)
              return (
                <span className="text-xs font-body text-on-surface-variant">
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-on-surface-variant/60">Durée</span>{' '}
                  <span className="font-semibold text-on-surface text-sm">{m}:{String(s).padStart(2, '0')}</span>
                </span>
              )
            })()}
          </div>
        </div>
      </div>

      {/* ─── Mode de recréation ─── */}
      <div className="mb-8">
        <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-4">
          Mode de recréation
        </h2>
        <div className="grid grid-cols-3 gap-4">
          {CLONE_MODES.map((m) => {
            const Icon = m.icon
            const isSelected = mode === m.id
            return (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`p-6 rounded-xl text-left transition-all ${
                  isSelected
                    ? 'bg-surface-container-lowest shadow-ambient ring-2 ring-primary'
                    : 'bg-surface-container-lowest shadow-ambient hover:shadow-ambient-hover'
                }`}
              >
                <Icon
                  size={24}
                  strokeWidth={1.5}
                  className={isSelected ? 'text-primary' : 'text-on-surface-variant/40'}
                />
                <h3 className={`mt-3 font-headline font-black text-sm tracking-tight ${
                  isSelected ? 'text-primary' : 'text-on-surface'
                }`}>
                  {m.title}
                </h3>
                <p className="mt-1 font-body text-xs text-on-surface-variant">{m.description}</p>
                <p className="font-body text-xs text-on-surface-variant/50 italic">{m.detail}</p>
              </button>
            )
          })}
        </div>
      </div>

      {/* ─── Audio + Paramètres côte à côte ─── */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        {/* Audio */}
        <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
          <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-4">
            Audio
          </h2>
          <label className="flex items-start gap-3 cursor-pointer">
            <div
              className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center shrink-0 transition-colors ${
                keepAudio ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
              onClick={() => setKeepAudio(!keepAudio)}
            >
              {keepAudio && <Check size={14} strokeWidth={2.5} className="text-white" />}
            </div>
            <div onClick={() => setKeepAudio(!keepAudio)}>
              <p className="font-body text-sm font-medium text-on-surface">
                Conserver l'audio original de la vidéo TikTok
              </p>
              <p className="font-body text-xs text-on-surface-variant mt-0.5">
                Musique, voix off, sons d'ambiance.
              </p>
              <p className="font-body text-[10px] text-on-surface-variant/50 mt-2 uppercase tracking-wider font-semibold">
                Recommandé quand la musique est liée à la trend
              </p>
            </div>
          </label>
        </div>

        {/* Paramètres adaptatifs */}
        <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
          <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-4">
            Paramètres
          </h2>

          {mode === 'faithful' && (
            <div>
              <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
                Langue cible
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface appearance-none outline-none focus:ring-2 focus:ring-primary/40 transition-all cursor-pointer"
              >
                {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
            </div>
          )}

          {mode === 'intelligent' && (
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
                  Langue cible
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface appearance-none outline-none focus:ring-2 focus:ring-primary/40 transition-all cursor-pointer"
                >
                  {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
                  Vos recommandations créatives
                </label>
                <textarea
                  value={creative}
                  onChange={(e) => setCreative(e.target.value)}
                  placeholder="Ex : Personnages cartoon Pixar dans une cuisine, ambiance fun et colorée..."
                  rows={3}
                  className="w-full px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface placeholder:text-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/40 transition-all resize-none"
                />
              </div>
            </div>
          )}

          {mode === 'brand' && (
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
                  Photo du produit (URL)
                </label>
                <input
                  type="text"
                  value={brandPhoto}
                  onChange={(e) => setBrandPhoto(e.target.value)}
                  placeholder="https://cloudinary.com/..."
                  className="w-full px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface placeholder:text-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/40 transition-all"
                />
              </div>
              <div>
                <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
                  Description du produit
                </label>
                <textarea
                  value={brandDesc}
                  onChange={(e) => setBrandDesc(e.target.value)}
                  placeholder="Décrivez votre produit, ses caractéristiques, son positionnement..."
                  rows={3}
                  className="w-full px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface placeholder:text-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/40 transition-all resize-none"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ─── Modèle IA ─── */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">
            Modèle IA
          </h2>
          <p className="text-xs font-body text-on-surface-variant/60">
            Coût estimé total : <span className="font-semibold text-on-surface">~${totalCost.toFixed(2)}</span>
            <span className="text-on-surface-variant/40"> ({clipCount} clips)</span>
          </p>
        </div>
        <div className="grid grid-cols-3 gap-4">
          {AI_MODELS.map((m) => {
            const isSelected = model === m.id
            return (
              <button
                key={m.id}
                onClick={() => setModel(m.id)}
                className={`p-5 rounded-xl text-left transition-all ${
                  isSelected
                    ? 'bg-surface-container-lowest shadow-ambient ring-2 ring-primary'
                    : 'bg-surface-container-lowest shadow-ambient hover:shadow-ambient-hover'
                }`}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-body font-semibold text-sm text-on-surface">{m.name}</span>
                  {m.badge && (
                    <span className={`${m.badgeColor} text-[9px] font-body font-bold px-2 py-0.5 rounded-full uppercase flex items-center gap-1`}>
                      {m.badgeIcon && <Star size={10} strokeWidth={2} />}
                      {m.badge}
                    </span>
                  )}
                </div>
                <p className="mt-1 font-body text-xs text-on-surface-variant">
                  ~${m.price.toFixed(2)} / clip
                </p>
                <p className="mt-0.5 font-body text-[11px] text-on-surface-variant/50">
                  {m.subtitle}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      {/* ─── CTA ─── */}
      <button
        onClick={handleLaunch}
        className="w-full bg-primary hover:bg-primary/90 text-on-primary font-body font-bold uppercase tracking-wider text-sm py-4 rounded-xl transition-colors shadow-ambient"
      >
        Lancer le recréation
      </button>
      <p className="mt-3 text-center text-xs text-on-surface-variant/50 font-body">
        Temps de traitement estimé : 4 minutes
      </p>

      {/* Toast clés manquantes */}
      {missingKeys && <MissingKeysToast missing={missingKeys} onClose={() => setMissingKeys(null)} />}
    </div>
  )
}
