import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Copy, Sparkles, ShoppingBag, Check, Star, Loader2, Upload, X, ChevronDown, ChevronUp, Trash2 } from 'lucide-react'
import { getSupabase } from '../lib/supabase'
import HelpButton from '../components/HelpButton'
import { useApiKeyGuard } from '../hooks/useApiKeyGuard'
import MissingKeysToast from '../components/MissingKeysToast'

const CLONE_MODES = [
  { id: 'faithful', icon: Copy, title: 'FIDÈLE', description: 'Reproduit quasi identique.', detail: 'Seule modif : la langue.' },
  { id: 'intelligent', icon: Sparkles, title: 'INTELLIGENT', description: 'Même structure, ton style.', detail: 'Décris ta vision créative.' },
  { id: 'brand', icon: ShoppingBag, title: 'MARQUE', description: 'Même mécanique, ton produit.', detail: 'Brief produit → 3 pistes créatives.' },
]

const AI_MODEL_ROWS = [
  {
    label: 'Meilleur rapport qualité/prix',
    models: [
      { id: 'grok_imagine', name: 'Grok Imagine', price: 0.10, badge: 'Recommandé', badgeColor: 'bg-green-100 text-green-700', subtitle: 'Audio natif, 7 images ref max' },
      { id: 'seedance_1_5_pro', name: 'Seedance 1.5 Pro', price: 0.10, badge: null, badgeColor: '', subtitle: 'Bon rapport qualité/prix' },
    ],
  },
  {
    label: 'Haute qualité / Coûteux',
    models: [
      { id: 'kling_3_0', name: 'Kling 3.0', price: 0.60, badge: null, badgeColor: '', subtitle: 'Consistency élevée' },
      { id: 'seedance_2_0_fast', name: 'Seedance 2.0 Fast', price: 0.83, badge: 'Haute qualité', badgeColor: 'bg-tertiary/10 text-tertiary', subtitle: 'Multimodal, humains réalistes' },
      { id: 'seedance_2_0', name: 'Seedance 2.0', price: 1.03, badge: 'Ultra qualité', badgeColor: 'bg-primary/10 text-primary', badgeIcon: true, subtitle: 'Le meilleur, sans concession' },
    ],
  },
]
const AI_MODELS = AI_MODEL_ROWS.flatMap(r => r.models)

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

// ─── Composant carte de piste créative ───
function ProposalCard({ proposal, isSelected, onSelect }) {
  const [expanded, setExpanded] = useState(false)
  const totalDuration = proposal.scenes?.reduce((s, sc) => s + (sc.duration_sec || 0), 0) || 0
  const fidelityColors = { haute: 'bg-green-100 text-green-700', moyenne: 'bg-orange-100 text-orange-700', libre: 'bg-purple-100 text-purple-700' }
  const scoreColor = proposal.feasibility_score >= 7 ? 'text-green-600' : proposal.feasibility_score >= 5 ? 'text-orange-500' : 'text-red-500'

  return (
    <div className={`bg-surface-container-lowest rounded-xl shadow-ambient p-6 flex flex-col transition-all ${isSelected ? 'ring-2 ring-primary' : ''}`}>
      <h3 className="font-headline font-black text-base text-on-surface tracking-tight mb-2">{proposal.title}</h3>

      {/* Badges */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        <span className={`${fidelityColors[proposal.fidelity_to_source] || 'bg-gray-100 text-gray-700'} text-[9px] font-body font-bold px-2 py-0.5 rounded-full uppercase`}>
          {proposal.fidelity_to_source}
        </span>
        <span className="bg-surface-container text-on-surface-variant text-[9px] font-body font-medium px-2 py-0.5 rounded-full">{proposal.tone}</span>
        <span className="bg-surface-container text-on-surface-variant text-[9px] font-body font-medium px-2 py-0.5 rounded-full">Marque : {proposal.brand_presence || proposal.product_role}</span>
        <span className={`${scoreColor} text-[9px] font-body font-bold px-2 py-0.5 rounded-full bg-surface-container`}>
          Faisabilité {proposal.feasibility_score}/10
        </span>
      </div>

      <p className="font-body text-sm text-on-surface-variant mb-3">{proposal.concept}</p>

      {/* Méta */}
      <div className="flex items-center gap-3 text-xs font-body text-on-surface-variant/60 mb-3">
        <span>{proposal.scenes?.length || 0} scènes</span>
        <span>{totalDuration}s</span>
        <span>{(proposal.assets_needed || proposal.photos_needed)?.length || 0} assets</span>
      </div>

      {/* Mécanique virale — collapsible */}
      <button onClick={() => setExpanded(!expanded)} className="flex items-center gap-1 text-xs font-body font-medium text-primary mb-2">
        Mécanique virale {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
      </button>
      {expanded && (
        <div className="mb-3 p-3 bg-surface-container/30 rounded-lg">
          <p className="font-body text-xs text-on-surface-variant">{proposal.viral_mechanic_used}</p>
          {proposal.feasibility_notes && <p className="font-body text-xs text-on-surface-variant/60 mt-1 italic">{proposal.feasibility_notes}</p>}
        </div>
      )}

      <p className="font-body text-xs text-on-surface-variant/50 italic mb-4">{proposal.why_this_proposal}</p>

      <button
        onClick={onSelect}
        className={`mt-auto w-full py-2.5 rounded-lg text-sm font-body font-medium transition-colors ${
          isSelected ? 'bg-primary text-on-primary' : 'bg-surface-container hover:bg-primary/10 text-on-surface'
        }`}
      >
        {isSelected ? 'Piste sélectionnée' : 'Choisir cette piste'}
      </button>
    </div>
  )
}

export default function Clone() {
  const navigate = useNavigate()
  const location = useLocation()
  const video = location.state?.video || {}
  const analysisId = location.state?.analysisId || null

  const [mode, setModeRaw] = useState('intelligent')
  const [keepAudio, setKeepAudio] = useState(false)
  const [model, setModel] = useState('grok_imagine')
  const setMode = (newMode) => {
    setModeRaw(newMode)
    if (newMode === 'faithful') { setKeepAudio(true); setModel('grok_imagine') }
    if (newMode === 'intelligent') { setKeepAudio(false); setModel('grok_imagine') }
    if (newMode === 'brand') { setKeepAudio(false); setModel('grok_imagine'); setBrandStep('brief') }
  }
  const [language, setLanguage] = useState('fr')
  const [creative, setCreative] = useState('')

  // ─── Brand state (persisté dans localStorage) ───
  const BRAND_STORAGE_KEY = 'idb_brand_profile'
  const emptyProfile = { brand_name: '', sector: '', values: '', tone: 'Fun & décalé', colors: '', mascot: '', target: '', constraints: '', photo_urls: [] }

  const loadSavedProfile = () => {
    try {
      const raw = localStorage.getItem(BRAND_STORAGE_KEY)
      if (raw) return JSON.parse(raw)
    } catch { /* ignore */ }
    return null
  }
  const saved = loadSavedProfile()

  const [brandStep, setBrandStep] = useState('brief')
  const [brandProfile, setBrandProfile] = useState(saved?.profile || emptyProfile)
  const [brandPhotos, setBrandPhotos] = useState(saved?.photos || [])
  const [brandUploading, setBrandUploading] = useState(false)
  const [brandProposals, setBrandProposals] = useState(null)
  const [brandGenerating, setBrandGenerating] = useState(false)
  const [brandError, setBrandError] = useState('')
  const [selectedProposal, setSelectedProposal] = useState(null)

  // Persister le profil dans localStorage (debounce 500ms)
  const saveTimer = useRef(null)
  const persistProfile = useCallback((profile, photos) => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify({ profile, photos }))
    }, 500)
  }, [])

  useEffect(() => { persistProfile(brandProfile, brandPhotos) }, [brandProfile, brandPhotos, persistProfile])

  const handleResetProfile = () => {
    if (!confirm('Effacer le profil marque ?')) return
    setBrandProfile(emptyProfile)
    setBrandPhotos([])
    setBrandProposals(null)
    setSelectedProposal(null)
    setBrandStep('brief')
    localStorage.removeItem(BRAND_STORAGE_KEY)
  }

  const [missingKeys, setMissingKeys] = useState(null)
  const { guardAndGetKeys } = useApiKeyGuard({ onMissingKeys: (m) => setMissingKeys(m) })

  const [clipCount, setClipCount] = useState(null)

  useEffect(() => {
    async function loadClipCount() {
      const supabase = getSupabase()
      if (!supabase) return
      const tiktokUrl = video.videoUrl || video.raw?.webVideoUrl
      if (!tiktokUrl) return
      try {
        const { data } = await supabase.from('video_analyses').select('cloning')
          .eq('tiktok_url', tiktokUrl).order('updated_at', { ascending: false }).limit(1).single()
        const clips = data?.cloning?.clips || data?.cloning?.cloning_prompts || []
        if (clips.length > 0) setClipCount(clips.length)
      } catch { /* pas d'analyse trouvée */ }
    }
    loadClipCount()
  }, [video])

  const selectedModel = AI_MODELS.find(m => m.id === model)
  const effectiveClipCount = mode === 'brand' && selectedProposal ? selectedProposal.scenes?.length : clipCount
  const totalCost = effectiveClipCount != null ? (selectedModel?.price || 0) * effectiveClipCount : null

  // ─── Upload photos Cloudinary (via backend pour signature) ───
  const [uploadError, setUploadError] = useState('')
  const handlePhotoUpload = async (files) => {
    if (brandPhotos.length + files.length > 5) { setUploadError('Maximum 5 photos.'); return }
    setBrandUploading(true)
    setUploadError('')
    const uploaded = [...brandPhotos]
    for (const file of files) {
      try {
        // Convertir en base64 data URI pour envoi au backend
        const base64 = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result)
          reader.onerror = reject
          reader.readAsDataURL(file)
        })

        console.log(`[Brand] Upload photo: ${file.name} (${(file.size / 1024).toFixed(0)} KB)`)
        const res = await fetch('/api/upload-brand-photo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image_data: base64,
            cloud_name: localStorage.getItem('cloudinary_cloud_name') || '',
            api_key: localStorage.getItem('cloudinary_api_key') || '',
            api_secret: localStorage.getItem('cloudinary_api_secret') || '',
          }),
        })
        const data = await res.json()
        if (data.url) {
          console.log('[Brand] Photo uploadée:', data.url)
          uploaded.push({ url: data.url, instruction: '' })
        } else {
          console.error('[Brand] Upload réponse sans URL:', data)
          setUploadError(data.error || `Échec upload ${file.name}`)
        }
      } catch (err) {
        console.error('[Brand] Upload échoué:', err.message)
        setUploadError(`Échec upload : ${err.message}`)
      }
    }
    setBrandPhotos(uploaded)
    setBrandProfile(b => ({ ...b, photo_urls: uploaded }))
    setBrandUploading(false)
  }

  // ─── Générer les pistes créatives ───
  const handleGenerateProposals = async () => {
    if (!brandProfile.brand_name) { setBrandError('Nom de la marque obligatoire.'); return }
    setBrandGenerating(true); setBrandError('')
    try {
      const res = await fetch('/api/brand-proposals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          video_analysis_id: analysisId || 'none',
          tiktok_url: video.videoUrl || video.raw?.webVideoUrl || '',
          brand_profile: { ...brandProfile, photo_urls: brandPhotos },
          target_language: language,
          gemini_key: localStorage.getItem('gemini_key') || '',
          supabase_url: localStorage.getItem('supabase_url') || '',
          supabase_key: localStorage.getItem('supabase_anon_key') || '',
        }),
      })
      const data = await res.json()
      if (!res.ok || data.error) { setBrandError(data.error || 'Erreur Gemini'); setBrandGenerating(false); return }
      setBrandProposals(data)
      setBrandStep('proposals')
    } catch (err) { setBrandError(err.message) }
    setBrandGenerating(false)
  }

  // ─── Lancer la recréation ───
  const handleLaunch = () => {
    const apiKeys = guardAndGetKeys()
    if (!apiKeys) return
    const MODEL_MAP = { seedance_1_5_pro: 'seedance_1.5', seedance_2_0: 'seedance_2.0', seedance_2_0_fast: 'seedance_2.0_fast', kling_3_0: 'kling_3.0', grok_imagine: 'grok_imagine' }

    const state = {
      video, analysisId, apiKeys, keepAudio,
      targetLanguage: language,
      mode: mode === 'intelligent' ? 'smart' : mode === 'brand' ? 'brand' : 'faithful',
      model: MODEL_MAP[model] || 'seedance_1.5',
      supabase_url: localStorage.getItem('supabase_url') || '',
      supabase_key: localStorage.getItem('supabase_anon_key') || '',
    }

    // Mode marque : ajouter le profil + piste choisie + photos
    if (mode === 'brand' && selectedProposal) {
      state.brandProfile = { ...brandProfile, photo_urls: brandPhotos }
      state.brandProposal = selectedProposal
    }

    navigate('/clone/progress', { state })
  }

  const inputCls = 'w-full px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface placeholder:text-on-surface-variant/40 outline-none focus:ring-2 focus:ring-primary/40 transition-all'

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
        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">RECRÉER</h1>
        <HelpButton sectionId="clone_overview" variant="pill" title="Comment fonctionne la recréation" description="Analyse la vidéo source, extrait les frames, génère des clips IA." />
      </div>

      {/* Card récap vidéo source */}
      <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient flex items-center gap-5 mb-8">
        {video.thumbnail ? (
          <img src={video.thumbnail} alt="" className="w-24 h-32 rounded-xl object-cover shrink-0" />
        ) : (
          <div className="w-24 h-32 rounded-xl bg-gradient-to-br from-on-surface/20 to-on-surface/5 flex items-center justify-center shrink-0"><span className="text-3xl">🎬</span></div>
        )}
        <div className="flex-1">
          <p className="text-[10px] font-body font-semibold text-primary uppercase tracking-widest mb-1">Source</p>
          <h3 className="font-headline font-black text-lg text-on-surface tracking-tight">{video.account || 'Vidéo source'}</h3>
          <div className="mt-2 flex items-center gap-4">
            {video.views != null && <span className="text-xs font-body text-on-surface-variant"><span className="text-[10px] font-semibold uppercase tracking-widest text-on-surface-variant/60">Vues</span> <span className="font-semibold text-on-surface text-sm">{formatNum(video.views)}</span></span>}
            {video.score != null && <span className="text-xs font-body text-on-surface-variant"><span className="text-[10px] font-semibold uppercase tracking-widest text-on-surface-variant/60">Score</span> <span className="font-semibold text-on-surface text-sm">{video.score}</span></span>}
            {(() => { const dur = video.duration || video.raw?.videoMeta?.duration || 0; if (!dur) return null; return <span className="text-xs font-body text-on-surface-variant"><span className="text-[10px] font-semibold uppercase tracking-widest text-on-surface-variant/60">Durée</span> <span className="font-semibold text-on-surface text-sm">{Math.floor(dur/60)}:{String(Math.floor(dur%60)).padStart(2,'0')}</span></span> })()}
          </div>
        </div>
      </div>

      {/* ─── Mode de recréation ─── */}
      <div className="mb-8">
        <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-4">Mode de recréation</h2>
        <div className="grid grid-cols-3 gap-4">
          {CLONE_MODES.map((m) => {
            const Icon = m.icon
            const isSelected = mode === m.id
            return (
              <button key={m.id} onClick={() => setMode(m.id)} className={`p-6 rounded-xl text-left transition-all ${isSelected ? 'bg-surface-container-lowest shadow-ambient ring-2 ring-primary' : 'bg-surface-container-lowest shadow-ambient hover:shadow-ambient-hover'}`}>
                <Icon size={24} strokeWidth={1.5} className={isSelected ? 'text-primary' : 'text-on-surface-variant/40'} />
                <h3 className={`mt-3 font-headline font-black text-sm tracking-tight ${isSelected ? 'text-primary' : 'text-on-surface'}`}>{m.title}</h3>
                <p className="mt-1 font-body text-xs text-on-surface-variant">{m.description}</p>
                <p className="font-body text-xs text-on-surface-variant/50 italic">{m.detail}</p>
              </button>
            )
          })}
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════
          MODE MARQUE — Profil marque → Pistes créatives → Config
          ════════════════════════════════════════════════════════════════ */}
      {mode === 'brand' && brandStep === 'brief' && (
        <div className="mb-8 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Profil marque</h2>
            {(brandProfile.brand_name || brandPhotos.length > 0) && (
              <button onClick={handleResetProfile} className="flex items-center gap-1 text-[10px] font-body text-on-surface-variant/40 hover:text-red-500 transition-colors">
                <Trash2 size={11} strokeWidth={1.5} /> Réinitialiser
              </button>
            )}
          </div>

          {/* Photos marque avec instructions */}
          <div>
            <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">
              Visuels marque {brandPhotos.length > 0 && `(${brandPhotos.length}/5)`}
            </label>
            <div className="space-y-3 mb-2">
              {brandPhotos.map((photo, i) => (
                <div key={i} className="flex items-start gap-3">
                  <div className="relative w-20 h-20 rounded-lg overflow-hidden bg-surface-container shrink-0">
                    <img src={photo.url} alt="" className="w-full h-full object-cover" />
                    <button onClick={() => { const next = brandPhotos.filter((_, j) => j !== i); setBrandPhotos(next); setBrandProfile(b => ({ ...b, photo_urls: next })) }}
                      className="absolute top-1 right-1 w-5 h-5 bg-black/50 rounded-full flex items-center justify-center"><X size={10} className="text-white" /></button>
                  </div>
                  <input
                    type="text" value={photo.instruction}
                    onChange={e => { const next = [...brandPhotos]; next[i] = { ...next[i], instruction: e.target.value }; setBrandPhotos(next) }}
                    placeholder={i === 0 ? 'Ex: Mon chat Félix, personnage principal' : 'Ex: Logo à placer en bas à gauche'}
                    className={inputCls + ' flex-1'}
                  />
                </div>
              ))}
            </div>
            {brandPhotos.length < 5 && (
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container-highest/50 cursor-pointer hover:bg-surface-container-highest transition-colors">
                {brandUploading ? <Loader2 size={14} className="animate-spin text-on-surface-variant/40" /> : <Upload size={14} className="text-on-surface-variant/40" />}
                <span className="text-xs font-body text-on-surface-variant/60">{brandPhotos.length === 0 ? 'Ajouter un visuel' : 'Ajouter un visuel'}</span>
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => handlePhotoUpload(Array.from(e.target.files))} />
              </label>
            )}
            <p className="text-[10px] font-body text-on-surface-variant/40 mt-2">Logo, produit phare, mascotte, ambiance... L'instruction précise comment utiliser chaque visuel.</p>
            {uploadError && <p className="text-xs font-body text-red-500 mt-1">{uploadError}</p>}
          </div>

          {/* Champs profil marque */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Nom de la marque *</label>
              <input type="text" value={brandProfile.brand_name} onChange={e => setBrandProfile(b => ({ ...b, brand_name: e.target.value }))} placeholder="Ex: Miaou Paris" className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Secteur d'activité</label>
              <input type="text" value={brandProfile.sector} onChange={e => setBrandProfile(b => ({ ...b, sector: e.target.value }))} placeholder="Ex: Accessoires pour animaux, cosmétique, tech..." className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">ADN / Valeurs</label>
              <input type="text" value={brandProfile.values} onChange={e => setBrandProfile(b => ({ ...b, values: e.target.value }))} placeholder="Ex: Fun, français, accessible, bien-être animal" className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Ton de communication</label>
              <select value={brandProfile.tone} onChange={e => setBrandProfile(b => ({ ...b, tone: e.target.value }))} className={inputCls + ' cursor-pointer appearance-none'}>
                {['Fun & décalé', 'Sérieux & expert', 'Premium & élégant', 'Provocateur', 'Inspirant & motivant'].map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Couleurs de marque</label>
              <input type="text" value={brandProfile.colors} onChange={e => setBrandProfile(b => ({ ...b, colors: e.target.value }))} placeholder="Ex: Orange #FF6B00, beige, blanc" className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Mascotte / Personnage</label>
              <input type="text" value={brandProfile.mascot} onChange={e => setBrandProfile(b => ({ ...b, mascot: e.target.value }))} placeholder="Ex: Un chat tigré nommé Félix" className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Cible</label>
              <input type="text" value={brandProfile.target} onChange={e => setBrandProfile(b => ({ ...b, target: e.target.value }))} placeholder="Ex: Propriétaires de chats, 25-45 ans" className={inputCls} />
            </div>
            <div>
              <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Langue cible</label>
              <select value={language} onChange={e => setLanguage(e.target.value)} className={inputCls + ' cursor-pointer appearance-none'}>
                {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Contraintes (optionnel)</label>
            <textarea value={brandProfile.constraints} onChange={e => setBrandProfile(b => ({ ...b, constraints: e.target.value }))} placeholder="Ex: Pas de visage humain, couleurs rose/doré obligatoires..." rows={2} className={inputCls + ' resize-none'} />
          </div>

          {brandError && <p className="text-sm text-red-500 font-body">{brandError}</p>}

          <button onClick={handleGenerateProposals} disabled={brandGenerating}
            className="w-full bg-primary hover:bg-primary/90 disabled:opacity-40 text-on-primary font-body font-bold uppercase tracking-wider text-sm py-4 rounded-xl transition-colors shadow-ambient flex items-center justify-center gap-2">
            {brandGenerating ? <><Loader2 size={16} className="animate-spin" /> Génération en cours...</> : 'GÉNÉRER 3 PISTES CRÉATIVES'}
          </button>
        </div>
      )}

      {/* ─── Sélection de piste ─── */}
      {mode === 'brand' && brandStep === 'proposals' && brandProposals && (
        <div className="mb-8">
          {/* Résumé */}
          <div className="bg-surface-container/30 rounded-xl p-4 mb-6 space-y-1">
            {brandProposals.source_video_summary && <p className="font-body text-sm text-on-surface-variant"><span className="font-semibold text-on-surface">Source :</span> {brandProposals.source_video_summary}</p>}
            {(brandProposals.brand_understanding || brandProposals.product_understanding) && <p className="font-body text-sm text-on-surface-variant"><span className="font-semibold text-on-surface">Marque :</span> {brandProposals.brand_understanding || brandProposals.product_understanding}</p>}
          </div>

          <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-4">3 pistes créatives</h2>
          <div className="grid grid-cols-3 gap-4 mb-6">
            {brandProposals.proposals?.map((p) => (
              <ProposalCard key={p.id} proposal={p} isSelected={selectedProposal?.id === p.id} onSelect={() => { setSelectedProposal(p); setBrandStep('config') }} />
            ))}
          </div>

          <button onClick={() => { setBrandStep('brief'); setBrandProposals(null); setSelectedProposal(null) }}
            className="text-xs font-body text-on-surface-variant hover:text-primary transition-colors">
            Modifier le brief
          </button>
        </div>
      )}

      {/* ─── Config après choix de piste (mode brand) ─── */}
      {mode === 'brand' && brandStep === 'config' && selectedProposal && (
        <div className="mb-8">
          <div className="bg-primary/5 rounded-xl p-4 mb-6 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-body font-semibold text-primary uppercase tracking-widest">Piste sélectionnée</p>
              <p className="font-headline font-black text-sm text-on-surface mt-1">{selectedProposal.title}</p>
              <p className="font-body text-xs text-on-surface-variant mt-0.5">{selectedProposal.scenes?.length} scènes — Faisabilité {selectedProposal.feasibility_score}/10</p>
            </div>
            <button onClick={() => setBrandStep('proposals')} className="text-xs font-body text-primary hover:underline">Changer</button>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          SECTIONS COMMUNES — Audio + Paramètres + Modèle IA + CTA
          (masquées en mode brand tant que la piste n'est pas choisie)
          ════════════════════════════════════════════════════════════════ */}
      {(mode !== 'brand' || brandStep === 'config') && (<>
        {/* ─── Audio + Paramètres côte à côte ─── */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
            <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-4">Audio</h2>
            <label className="flex items-start gap-3 cursor-pointer">
              <div className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center shrink-0 transition-colors ${keepAudio ? 'bg-primary' : 'bg-surface-container-highest'}`} onClick={() => setKeepAudio(!keepAudio)}>
                {keepAudio && <Check size={14} strokeWidth={2.5} className="text-white" />}
              </div>
              <div onClick={() => setKeepAudio(!keepAudio)}>
                <p className="font-body text-sm font-medium text-on-surface">Conserver l'audio original de la vidéo TikTok</p>
                <p className="font-body text-xs text-on-surface-variant mt-0.5">Musique, voix off, sons d'ambiance.</p>
                <p className="font-body text-[10px] text-on-surface-variant/50 mt-2 uppercase tracking-wider font-semibold">Recommandé quand la musique est liée à la trend</p>
              </div>
            </label>
          </div>

          <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient">
            <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-4">Paramètres</h2>
            {mode === 'faithful' && (
              <div>
                <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Langue cible</label>
                <select value={language} onChange={e => setLanguage(e.target.value)} className={inputCls + ' cursor-pointer appearance-none'}>
                  {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                </select>
              </div>
            )}
            {mode === 'intelligent' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Langue cible</label>
                  <select value={language} onChange={e => setLanguage(e.target.value)} className={inputCls + ' cursor-pointer appearance-none'}>
                    {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest mb-2">Vos recommandations créatives</label>
                  <textarea value={creative} onChange={e => setCreative(e.target.value)} placeholder="Ex : Personnages cartoon Pixar dans une cuisine, ambiance fun et colorée..." rows={3} className={inputCls + ' resize-none'} />
                </div>
              </div>
            )}
            {mode === 'brand' && (
              <p className="font-body text-xs text-on-surface-variant">Langue et paramètres définis dans le brief. {selectedProposal?.scenes?.length} scènes seront générées.</p>
            )}
          </div>
        </div>

        {/* ─── Modèle IA ─── */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[10px] font-body font-semibold text-on-surface-variant uppercase tracking-widest">Modèle IA</h2>
            <p className="text-xs font-body text-on-surface-variant/60">
              Coût estimé total : {totalCost != null ? (<><span className="font-semibold text-on-surface">~${totalCost.toFixed(2)}</span><span className="text-on-surface-variant/40"> ({effectiveClipCount} clips)</span></>) : <span className="text-on-surface-variant/40">—</span>}
            </p>
          </div>
          <div className="space-y-5">
            {AI_MODEL_ROWS.map((row) => (
              <div key={row.label}>
                <p className="text-[10px] font-body font-medium text-on-surface-variant/50 uppercase tracking-widest mb-2">{row.label}</p>
                <div className="grid grid-cols-3 gap-4">
                  {row.models.map((m) => {
                    const isSelected = model === m.id
                    return (
                      <button key={m.id} onClick={() => setModel(m.id)} className={`p-5 rounded-xl text-left transition-all ${isSelected ? 'bg-surface-container-lowest shadow-ambient ring-2 ring-primary' : 'bg-surface-container-lowest shadow-ambient hover:shadow-ambient-hover'}`}>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-body font-semibold text-sm text-on-surface">{m.name}</span>
                          {m.badge && <span className={`${m.badgeColor} text-[9px] font-body font-bold px-2 py-0.5 rounded-full uppercase flex items-center gap-1`}>{m.badgeIcon && <Star size={10} strokeWidth={2} />}{m.badge}</span>}
                        </div>
                        <p className="mt-1 font-body text-xs text-on-surface-variant">~${m.price.toFixed(2)} / clip</p>
                        <p className="mt-0.5 font-body text-[11px] text-on-surface-variant/50">{m.subtitle}</p>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ─── CTA ─── */}
        <button onClick={handleLaunch} className="w-full bg-primary hover:bg-primary/90 text-on-primary font-body font-bold uppercase tracking-wider text-sm py-4 rounded-xl transition-colors shadow-ambient">
          Lancer la recréation
        </button>
        <p className="mt-3 text-center text-xs text-on-surface-variant/50 font-body">Temps de traitement estimé : 4 minutes</p>
      </>)}

      {missingKeys && <MissingKeysToast missing={missingKeys} onClose={() => setMissingKeys(null)} />}
    </div>
  )
}
