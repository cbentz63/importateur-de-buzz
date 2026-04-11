import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { RefreshCw, ExternalLink, RotateCcw, Check, Loader2, XCircle, Eye, EyeOff, Bug, Sparkles, Cloud, Video, Clapperboard } from 'lucide-react'
import { clearSupabaseCredentials } from '../lib/supabase'
import HelpButton from '../components/HelpButton'
import { KEY_DEFINITIONS, getApiKeys, saveApiKeys, saveToEnv } from '../utils/api-keys'

const LS_TO_ENV = { apify_token: 'APIFY_TOKEN', gemini_key: 'GEMINI_KEY', kie_key: 'KIE_KEY', cloudinary_cloud_name: 'CLOUDINARY_CLOUD_NAME', cloudinary_api_key: 'CLOUDINARY_API_KEY', cloudinary_api_secret: 'CLOUDINARY_API_SECRET', fal_key: 'FAL_KEY' }

const COUNTRIES = [
  { code: 'FR', label: 'France' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'DE', label: 'Germany' },
  { code: 'ES', label: 'Spain' },
  { code: 'IT', label: 'Italy' },
  { code: 'NL', label: 'Netherlands' },
  { code: 'BE', label: 'Belgium' },
  { code: 'CH', label: 'Switzerland' },
  { code: 'CA', label: 'Canada' },
  { code: 'AU', label: 'Australia' },
  { code: 'BR', label: 'Brazil' },
  { code: 'JP', label: 'Japan' },
  { code: 'KR', label: 'South Korea' },
  { code: 'MX', label: 'Mexico' },
  { code: 'IN', label: 'India' },
  { code: 'PT', label: 'Portugal' },
  { code: 'PL', label: 'Poland' },
  { code: 'SE', label: 'Sweden' },
  { code: 'NO', label: 'Norway' },
]

const ENRICHMENT_OPTIONS = [
  { value: 'off', label: 'Désactivé' },
  { value: 'top5', label: 'Top 5' },
  { value: 'top10', label: 'Top 10' },
  { value: 'all', label: 'Tous' },
]

const SERVICES = [
  { id: 'apify', name: 'Apify', description: 'Scraping TikTok', icon: Bug, lsKey: 'apify_token', placeholder: 'apify_api_...', sectionId: 'onboarding_apify', group: 'detect', testable: true },
  { id: 'gemini', name: 'Gemini', description: 'Analyse vidéo IA', icon: Sparkles, lsKey: 'gemini_key', placeholder: 'AIza...', sectionId: 'onboarding_gemini', group: 'detect', testable: true },
  { id: 'kie', name: 'KIE.ai', description: 'Génération vidéo IA', icon: Video, lsKey: 'kie_key', placeholder: 'kie_...', sectionId: 'onboarding_kie', group: 'clone', testable: true },
  { id: 'cloudinary', name: 'Cloudinary', description: 'Stockage médias', icon: Cloud, lsKey: 'cloudinary_cloud_name', sectionId: 'onboarding_cloudinary', group: 'clone', multiField: true },
  { id: 'fal', name: 'Fal.ai', description: 'Montage vidéo', icon: Clapperboard, lsKey: 'fal_key', placeholder: 'fal_...', sectionId: 'onboarding_fal', group: 'clone' },
]

const GROUPS = [
  { id: 'detect', emoji: '🔍', label: 'DÉTECTER LES TENDANCES', sub: 'Requis pour le Radar' },
  { id: 'clone', emoji: '🎬', label: 'RECRÉER LES VIDÉOS', sub: 'Requis pour la recréation' },
]

async function testKey(serviceId, key) {
  try {
    switch (serviceId) {
      case 'apify': return (await fetch(`https://api.apify.com/v2/users/me?token=${key}`)).ok
      case 'gemini': return (await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`)).ok
      case 'kie': {
        const r = await fetch('https://api.kie.ai/api/v1/chat/credit', { headers: { Authorization: `Bearer ${key}` } })
        const d = await r.json().catch(() => ({}))
        return d.code == 200
      }
      default: return true
    }
  } catch { return false }
}

function isServiceConfigured(service) {
  if (service.multiField) return !!localStorage.getItem('cloudinary_cloud_name')
  return !!localStorage.getItem(service.lsKey)
}

export default function Settings() {
  const navigate = useNavigate()
  const [country, setCountry] = useState('FR')
  const [trendsCount, setTrendsCount] = useState('5')
  const [videosCount, setVideosCount] = useState('10')
  const [enrichment, setEnrichment] = useState('top5')

  // Services state
  const [editing, setEditing] = useState(null)
  const [tempValue, setTempValue] = useState('')
  const [statuses, setStatuses] = useState({})
  const [showPw, setShowPw] = useState({})
  // Cloudinary multi-champs
  const [cloudName, setCloudName] = useState('')
  const [cloudKey, setCloudKey] = useState('')
  const [cloudSecret, setCloudSecret] = useState('')

  useEffect(() => {
    setCloudName(localStorage.getItem('cloudinary_cloud_name') || '')
    setCloudKey(localStorage.getItem('cloudinary_api_key') || '')
    setCloudSecret(localStorage.getItem('cloudinary_api_secret') || '')

    // Initialiser les statuts puis tester les clés en parallèle
    const init = {}
    SERVICES.forEach(s => {
      if (!isServiceConfigured(s)) {
        init[s.id] = 'idle'
      } else if (s.testable) {
        init[s.id] = 'testing' // sera mis à jour par le test
      } else {
        init[s.id] = 'saved' // non testable → orange
      }
    })
    setStatuses(init)

    // Lancer les vrais tests API en parallèle
    const testPromises = SERVICES
      .filter(s => s.testable && isServiceConfigured(s))
      .map(async (s) => {
        const key = localStorage.getItem(s.lsKey)
        if (!key) return
        const ok = await testKey(s.id, key)
        setStatuses(prev => ({ ...prev, [s.id]: ok ? 'connected' : 'error' }))
      })
    Promise.all(testPromises)
  }, [])

  const handleSave = async (service) => {
    if (service.id === 'cloudinary') {
      if (!cloudName.trim()) return
      localStorage.setItem('cloudinary_cloud_name', cloudName.trim())
      localStorage.setItem('cloudinary_api_key', cloudKey.trim())
      localStorage.setItem('cloudinary_api_secret', cloudSecret.trim())
      saveToEnv('CLOUDINARY_CLOUD_NAME', cloudName.trim())
      saveToEnv('CLOUDINARY_API_KEY', cloudKey.trim())
      saveToEnv('CLOUDINARY_API_SECRET', cloudSecret.trim())
      setStatuses(prev => ({ ...prev, cloudinary: 'saved' }))
      setEditing(null)
      return
    }
    const val = tempValue.trim()
    if (!val) return
    if (service.testable) {
      setStatuses(prev => ({ ...prev, [service.id]: 'testing' }))
      const ok = await testKey(service.id, val)
      if (ok) {
        localStorage.setItem(service.lsKey, val)
        if (LS_TO_ENV[service.lsKey]) saveToEnv(LS_TO_ENV[service.lsKey], val)
        setStatuses(prev => ({ ...prev, [service.id]: 'connected' }))
        setEditing(null)
        setTempValue('')
      } else {
        setStatuses(prev => ({ ...prev, [service.id]: 'error' }))
      }
    } else {
      localStorage.setItem(service.lsKey, val)
      if (LS_TO_ENV[service.lsKey]) saveToEnv(LS_TO_ENV[service.lsKey], val)
      setStatuses(prev => ({ ...prev, [service.id]: 'saved' }))
      setEditing(null)
      setTempValue('')
    }
  }

  const dotColor = (id) => {
    const s = statuses[id]
    if (s === 'connected') return 'bg-green-500'      // testé et valide
    if (s === 'saved') return 'bg-orange-400'          // sauvé mais non testable
    if (s === 'error') return 'bg-red-500'             // testé et invalide
    if (s === 'testing') return 'bg-orange-400 animate-pulse' // test en cours
    return 'bg-outline-variant/40'                     // non configuré
  }

  const statusLabel = (id) => {
    const s = statuses[id]
    if (s === 'connected') return 'Connecté'
    if (s === 'saved') return 'Sauvé'
    if (s === 'error') return 'Invalide'
    if (s === 'testing') return 'Test...'
    return ''
  }

  const inputClass = "w-full px-3 py-2 rounded-lg bg-surface-container-highest/50 text-xs font-body text-on-surface outline-none focus:ring-2 focus:ring-primary/40"
  const selectClass = "w-full px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface appearance-none outline-none focus:ring-2 focus:ring-primary/40 transition-all cursor-pointer"

  const renderService = (service) => {
    const Icon = service.icon
    const isEd = editing === service.id
    const configured = statuses[service.id] === 'saved' || statuses[service.id] === 'connected'

    return (
      <div key={service.id} className="py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center">
              <Icon size={16} strokeWidth={1.5} className="text-on-surface-variant" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-body font-medium text-sm text-on-surface">{service.name}</span>
                {statuses[service.id] === 'testing' ? (
                  <Loader2 size={12} className="animate-spin text-orange-400" />
                ) : (
                  <div className={`w-2 h-2 rounded-full ${dotColor(service.id)}`} />
                )}
                {statusLabel(service.id) && (
                  <span className={`text-[10px] font-body ${statuses[service.id] === 'connected' ? 'text-green-600' : statuses[service.id] === 'error' ? 'text-red-500' : 'text-on-surface-variant/50'}`}>
                    {statusLabel(service.id)}
                  </span>
                )}
                {service.optional && <span className="text-[10px] text-on-surface-variant/50 font-body italic">(optionnel)</span>}
              </div>
              <span className="text-xs text-on-surface-variant font-body">{service.description}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <HelpButton sectionId={service.sectionId} title={service.name} description={service.description} />
            {!isEd && (
              <button
                onClick={() => {
                  setEditing(service.id)
                  if (service.id !== 'cloudinary') setTempValue(localStorage.getItem(service.lsKey) || '')
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-body font-medium text-on-surface-variant bg-surface-container hover:bg-surface-container-high transition-colors"
              >
                {configured ? 'Modifier' : 'Configurer'}
              </button>
            )}
          </div>
        </div>

        {/* Champs d'édition */}
        {isEd && service.id === 'cloudinary' ? (
          <div className="mt-2 ml-11 space-y-2">
            <input type="text" value={cloudName} onChange={(e) => setCloudName(e.target.value)} placeholder="votre-cloud-name" className={inputClass} autoFocus />
            <input type="text" value={cloudKey} onChange={(e) => setCloudKey(e.target.value)} placeholder="123456789..." className={inputClass} />
            <div className="relative">
              <input type={showPw.cloudinary ? 'text' : 'password'} value={cloudSecret} onChange={(e) => setCloudSecret(e.target.value)} placeholder="API Secret..." className={`${inputClass} pr-9`} />
              <button type="button" onClick={() => setShowPw(p => ({ ...p, cloudinary: !p.cloudinary }))} className="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant/30 hover:text-on-surface-variant transition-colors">
                {showPw.cloudinary ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => handleSave(service)} disabled={!cloudName.trim()} className="px-3 py-2 rounded-lg text-xs font-body font-medium bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-40 transition-colors flex items-center gap-1">
                <Check size={12} strokeWidth={2} /> Sauver
              </button>
              <button onClick={() => setEditing(null)} className="text-on-surface-variant/40 hover:text-on-surface-variant transition-colors"><XCircle size={16} strokeWidth={1.5} /></button>
            </div>
          </div>
        ) : isEd ? (
          <div className="mt-2 ml-11 flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type={showPw[service.id] ? 'text' : 'password'}
                value={tempValue}
                onChange={(e) => { setTempValue(e.target.value); setStatuses(prev => ({ ...prev, [service.id]: isServiceConfigured(service) ? 'saved' : 'idle' })) }}
                placeholder={service.placeholder}
                className={`${inputClass} pr-9`}
                autoFocus
                onKeyDown={(e) => e.key === 'Enter' && handleSave(service)}
              />
              <button type="button" onClick={() => setShowPw(p => ({ ...p, [service.id]: !p[service.id] }))} className="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant/30 hover:text-on-surface-variant transition-colors">
                {showPw[service.id] ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <button onClick={() => handleSave(service)} disabled={!tempValue.trim() || statuses[service.id] === 'testing'}
              className="px-3 py-2 rounded-lg text-xs font-body font-medium bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-40 transition-colors flex items-center gap-1 whitespace-nowrap">
              {statuses[service.id] === 'testing' ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} strokeWidth={2} />}
              {service.testable ? 'Tester' : 'Sauver'}
            </button>
            <button onClick={() => { setEditing(null); setTempValue('') }} className="text-on-surface-variant/40 hover:text-on-surface-variant transition-colors"><XCircle size={16} strokeWidth={1.5} /></button>
          </div>
        ) : null}
        {statuses[service.id] === 'error' && <p className="mt-1 ml-11 text-[10px] text-error font-body">Clé invalide. Vérifiez et réessayez.</p>}
      </div>
    )
  }

  return (
    <div>
      <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
        PARAMÈTRES
      </h1>

      <div className="mt-8 grid grid-cols-2 gap-8">
        {/* ─── Colonne gauche : Paramètres Radar ─── */}
        <div className="space-y-8">
          <div className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-headline font-black text-xs text-on-surface-variant uppercase tracking-widest">
                Paramètres par défaut du Radar
              </h2>
              <HelpButton sectionId="radar_overview" title="Paramètres Radar" description="Configurez les paramètres par défaut pour le scan des tendances." />
            </div>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-body font-medium text-on-surface mb-1.5">Pays par défaut</label>
                <select value={country} onChange={(e) => setCountry(e.target.value)} className={selectClass}>
                  {COUNTRIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-body font-medium text-on-surface mb-1.5">Nombre de trends</label>
                <select value={trendsCount} onChange={(e) => setTrendsCount(e.target.value)} className={selectClass}>
                  {[3, 5, 10, 15, 20].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-body font-medium text-on-surface mb-1.5">Nombre de vidéos par exploration</label>
                <select value={videosCount} onChange={(e) => setVideosCount(e.target.value)} className={selectClass}>
                  {[5, 10, 15, 20, 30].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-body font-medium text-on-surface mb-1.5">Enrichissement profils</label>
                <select value={enrichment} onChange={(e) => setEnrichment(e.target.value)} className={selectClass}>
                  {ENRICHMENT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            </div>

            <button className="mt-6 w-full py-3 rounded-lg font-body font-medium text-sm text-primary bg-transparent hover:bg-primary/5 transition-colors" style={{ border: '1.5px solid #E85D22' }}>
              Enregistrer
            </button>
          </div>

          {/* À propos */}
          <div className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient">
            <h2 className="font-headline font-black text-xs text-on-surface-variant uppercase tracking-widest mb-4">À propos</h2>
            <div className="space-y-1">
              <p className="font-body text-sm font-medium text-on-surface">
                Importateur de Buzz v1.0
                <span className="ml-2 bg-green-100 text-green-700 text-xs font-medium px-2 py-0.5 rounded-full">LATEST</span>
              </p>
              <p className="font-body text-sm text-on-surface-variant">Par NANAKIA — nanakia.fr</p>
              <p className="font-body text-xs text-on-surface-variant/60 mt-2">Formation : Importateur de Buzz</p>
            </div>
            <button onClick={() => navigate('/hub')} className="mt-6 w-full bg-secondary hover:bg-secondary/90 text-on-secondary font-body font-medium text-sm px-6 py-3 rounded-lg transition-colors flex items-center justify-center gap-2">
              Accéder au Hub NANAKIA <ExternalLink size={16} strokeWidth={1.5} />
            </button>
            <button
              onClick={() => {
                if (window.confirm('Réinitialiser l\'application ? Les identifiants seront effacés et vous serez redirigé vers l\'onboarding.')) {
                  clearSupabaseCredentials()
                  // Effacer aussi toutes les clés API
                  SERVICES.forEach(s => localStorage.removeItem(s.lsKey))
                  localStorage.removeItem('cloudinary_api_key')
                  localStorage.removeItem('cloudinary_api_secret')
                  navigate('/onboarding')
                }
              }}
              className="mt-3 w-full py-2.5 rounded-lg font-body text-xs font-medium text-error/70 hover:text-error hover:bg-error/5 transition-colors flex items-center justify-center gap-2"
            >
              <RotateCcw size={14} strokeWidth={1.5} /> Réinitialiser l'application
            </button>
          </div>
        </div>

        {/* ─── Colonne droite : Services connectés ─── */}
        <div className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-headline font-black text-xs text-on-surface-variant uppercase tracking-widest">
              Services connectés
            </h2>
            <HelpButton sectionId="clone_overview" title="Services connectés" description="Configurez vos clés API pour chaque service externe." />
          </div>
          <p className="text-xs text-on-surface-variant/60 font-body mb-6">
            Les clés API sont stockées localement dans votre navigateur
          </p>

          <div className="space-y-4">
            {GROUPS.map(group => {
              const services = SERVICES.filter(s => s.group === group.id)
              if (services.length === 0) return null
              return (
                <div key={group.id}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm">{group.emoji}</span>
                    <span className="text-[10px] font-body font-bold text-on-surface-variant uppercase tracking-widest">{group.label}</span>
                    {group.sub && <span className="text-[10px] font-body text-on-surface-variant/50">— {group.sub}</span>}
                  </div>
                  {services.map(renderService)}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* ─── Section Clés de Recréation ─── */}
      <RecreationKeysSection />
    </div>
  )
}

// ─── Sous-composant : clés de recréation vidéo ───
function RecreationKeysSection() {
  const [keys, setKeys] = useState({})
  const [testResults, setTestResults] = useState({})
  const [testing, setTesting] = useState(false)
  const [saved, setSaved] = useState(false)
  const [showPw, setShowPw] = useState({})

  useEffect(() => { setKeys(getApiKeys()) }, [])

  const handleChange = (keyName, value) => {
    setKeys(prev => ({ ...prev, [keyName]: value }))
    setTestResults(prev => { const n = { ...prev }; delete n[keyName]; return n })
    setSaved(false)
  }

  const handleSave = () => {
    saveApiKeys(keys)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const handleTestAll = async () => {
    setTesting(true)
    try {
      const res = await fetch('/api/validate-keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_keys: keys }),
      })
      const data = await res.json()
      setTestResults(data.results || {})
    } catch {
      // Si le backend n'est pas dispo, marquer tout comme error
      const errResults = {}
      KEY_DEFINITIONS.forEach(d => { errResults[d.keyName] = 'error' })
      setTestResults(errResults)
    }
    setTesting(false)
  }

  return (
    <div className="mt-8">
      <h2 className="font-headline font-black text-xl text-on-surface tracking-tight mb-4">
        🎬 Clés de Recréation Vidéo
      </h2>
      <p className="text-sm text-on-surface-variant font-body mb-6">
        Ces clés sont nécessaires pour recréer les vidéos avec l'IA (KIE.ai, Cloudinary, Fal.ai).
      </p>

      <div className="bg-surface-container-lowest rounded-xl p-6 shadow-ambient space-y-4">
        {KEY_DEFINITIONS.map(def => {
          const val = keys[def.keyName] || ''
          const result = testResults[def.keyName]
          const isSecret = def.keyName.includes('secret')

          return (
            <div key={def.keyName}>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-body font-medium text-on-surface">{def.label}</label>
                <a href={def.helpUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-body text-primary hover:underline flex items-center gap-1">
                  Obtenir la clé <ExternalLink size={10} />
                </a>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <input
                    type={isSecret && !showPw[def.keyName] ? 'password' : 'text'}
                    value={val}
                    onChange={(e) => handleChange(def.keyName, e.target.value)}
                    placeholder={def.placeholder}
                    className="w-full px-3 py-2 pr-9 rounded-lg bg-surface-container-highest/50 text-xs font-body text-on-surface outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  {isSecret && (
                    <button type="button" onClick={() => setShowPw(p => ({ ...p, [def.keyName]: !p[def.keyName] }))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant/30 hover:text-on-surface-variant transition-colors">
                      {showPw[def.keyName] ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  )}
                </div>
                {/* Icône statut test */}
                {(result === 'ok' || result === 'format ok') && <Check size={16} className="text-green-600 shrink-0" />}
                {result === 'format ok' && <span className="text-[10px] text-on-surface-variant/50 font-body">format ok</span>}
                {result === 'error' && <XCircle size={16} className="text-red-500 shrink-0" />}
              </div>
            </div>
          )
        })}

        {/* Boutons */}
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handleTestAll}
            disabled={testing}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-body font-medium text-on-surface-variant bg-surface-container hover:bg-surface-container-high transition-colors disabled:opacity-40"
          >
            {testing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            {testing ? 'Test en cours...' : 'Tester toutes les clés'}
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-body font-medium text-white bg-primary hover:bg-primary/90 transition-colors"
          >
            {saved ? <><Check size={14} /> Sauvegardé !</> : 'Sauvegarder'}
          </button>
        </div>

        <p className="text-[11px] text-on-surface-variant/50 font-body pt-1">
          🔒 Les clés sont stockées localement dans ton navigateur. Elles ne sont jamais envoyées à nos serveurs.
        </p>
      </div>
    </div>
  )
}
