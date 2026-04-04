import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { HelpCircle, RefreshCw, ExternalLink, RotateCcw, Check, Loader2, XCircle } from 'lucide-react'
import { clearSupabaseCredentials } from '../lib/supabase'
import { getApifyToken, setApifyToken, testApifyToken } from '../utils/apify'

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

const API_SERVICES = [
  { id: 'apify', name: 'Apify', description: 'Scraping TikTok', icon: '🔍' },
  { id: 'gemini', name: 'Gemini', description: 'Analyse vidéo IA', icon: '✦' },
  { id: 'cloudinary', name: 'Cloudinary', description: 'Stockage média', icon: '☁' },
  { id: 'kie', name: 'KIE.ai', description: 'Génération vidéo', icon: '🎬' },
  { id: 'fal', name: 'Fal.ai', description: 'Montage vidéo', icon: '🎞' },
  { id: 'uploadpost', name: 'UploadPost', description: 'Publication TikTok', icon: '📤' },
  { id: 'openrouter', name: 'OpenRouter', description: 'IA avancée', icon: '🤖', optional: true },
]

export default function Settings() {
  const navigate = useNavigate()
  const [country, setCountry] = useState('FR')
  const [trendsCount, setTrendsCount] = useState('5')
  const [videosCount, setVideosCount] = useState('10')
  const [enrichment, setEnrichment] = useState('top5')
  const [connectedServices, setConnectedServices] = useState({})

  // État Apify
  const [apifyTokenInput, setApifyTokenInput] = useState('')
  const [apifyStatus, setApifyStatus] = useState('idle') // idle, testing, connected, error
  const [apifyEditing, setApifyEditing] = useState(false)

  useEffect(() => {
    const token = getApifyToken()
    if (token) {
      setApifyTokenInput(token)
      setApifyStatus('connected')
      setConnectedServices(prev => ({ ...prev, apify: true }))
    }
  }, [])

  const handleApifySave = async () => {
    if (!apifyTokenInput.trim()) return
    setApifyStatus('testing')
    const result = await testApifyToken(apifyTokenInput.trim())
    if (result.ok) {
      setApifyToken(apifyTokenInput.trim())
      setApifyStatus('connected')
      setConnectedServices(prev => ({ ...prev, apify: true }))
      setApifyEditing(false)
    } else {
      setApifyStatus('error')
    }
  }

  const selectClass = "w-full px-4 py-3 rounded-lg bg-surface-container-highest/50 font-body text-sm text-on-surface appearance-none outline-none focus:ring-2 focus:ring-primary/40 transition-all cursor-pointer"

  return (
    <div>
      <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
        PARAMÈTRES
      </h1>

      <div className="mt-8 grid grid-cols-2 gap-8">
        {/* ─── Colonne gauche : Paramètres Radar ─── */}
        <div className="space-y-8">
          <div className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient">
            <h2 className="font-headline font-black text-xs text-on-surface-variant uppercase tracking-widest mb-6">
              Paramètres par défaut du Radar
            </h2>

            <div className="space-y-5">
              <div>
                <label className="block text-sm font-body font-medium text-on-surface mb-1.5">
                  Pays par défaut
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className={selectClass}
                >
                  {COUNTRIES.map(c => (
                    <option key={c.code} value={c.code}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-body font-medium text-on-surface mb-1.5">
                  Nombre de trends
                </label>
                <select
                  value={trendsCount}
                  onChange={(e) => setTrendsCount(e.target.value)}
                  className={selectClass}
                >
                  {[3, 5, 10, 15, 20].map(n => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-body font-medium text-on-surface mb-1.5">
                  Nombre de vidéos par exploration
                </label>
                <select
                  value={videosCount}
                  onChange={(e) => setVideosCount(e.target.value)}
                  className={selectClass}
                >
                  {[5, 10, 15, 20, 30].map(n => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-body font-medium text-on-surface mb-1.5">
                  Enrichissement profils
                </label>
                <select
                  value={enrichment}
                  onChange={(e) => setEnrichment(e.target.value)}
                  className={selectClass}
                >
                  {ENRICHMENT_OPTIONS.map(o => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <button className="mt-6 w-full py-3 rounded-lg font-body font-medium text-sm text-primary bg-transparent hover:bg-primary/5 transition-colors"
              style={{ border: '1.5px solid #E85D22' }}
            >
              Enregistrer
            </button>
          </div>

          {/* À propos */}
          <div className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient">
            <h2 className="font-headline font-black text-xs text-on-surface-variant uppercase tracking-widest mb-4">
              À propos
            </h2>
            <div className="space-y-1">
              <p className="font-body text-sm font-medium text-on-surface">
                Importateur de Buzz v1.0
                <span className="ml-2 bg-green-100 text-green-700 text-xs font-medium px-2 py-0.5 rounded-full">
                  LATEST
                </span>
              </p>
              <p className="font-body text-sm text-on-surface-variant">
                Par NANAKIA — nanakia.fr
              </p>
              <p className="font-body text-xs text-on-surface-variant/60 mt-2">
                Formation : Importateur de Buzz
              </p>
            </div>
            <button
              onClick={() => navigate('/hub')}
              className="mt-6 w-full bg-secondary hover:bg-secondary/90 text-on-secondary font-body font-medium text-sm px-6 py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              Accéder au Hub NANAKIA
              <ExternalLink size={16} strokeWidth={1.5} />
            </button>

            <button
              onClick={() => {
                if (window.confirm('Réinitialiser l\'application ? Les identifiants Supabase seront effacés et vous serez redirigé vers l\'onboarding.')) {
                  clearSupabaseCredentials()
                  navigate('/onboarding')
                }
              }}
              className="mt-3 w-full py-2.5 rounded-lg font-body text-xs font-medium text-error/70 hover:text-error hover:bg-error/5 transition-colors flex items-center justify-center gap-2"
            >
              <RotateCcw size={14} strokeWidth={1.5} />
              Réinitialiser l'application
            </button>
          </div>
        </div>

        {/* ─── Colonne droite : Services connectés ─── */}
        <div className="bg-surface-container-lowest rounded-xl p-8 shadow-ambient">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-headline font-black text-xs text-on-surface-variant uppercase tracking-widest">
              Services connectés
            </h2>
            <button className="text-on-surface-variant/40 hover:text-on-surface-variant transition-colors">
              <RefreshCw size={16} strokeWidth={1.5} />
            </button>
          </div>
          <p className="text-xs text-on-surface-variant/60 font-body mb-6">
            Les clés API sont stockées localement dans votre navigateur
          </p>

          {/* ─── Apify (câblé) ─── */}
          <div className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-sm">🔍</div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-body font-medium text-sm text-on-surface">Apify</span>
                    {apifyStatus === 'connected' && <div className="w-2 h-2 rounded-full bg-green-500" />}
                    {apifyStatus === 'error' && <div className="w-2 h-2 rounded-full bg-red-500" />}
                    {(apifyStatus === 'idle' || apifyStatus === 'testing') && <div className="w-2 h-2 rounded-full bg-orange-400" />}
                  </div>
                  <span className="text-xs text-on-surface-variant font-body">Scraping TikTok</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <HelpCircle size={16} strokeWidth={1.5} className="text-on-surface-variant/40" />
                {!apifyEditing && (
                  <button
                    onClick={() => setApifyEditing(true)}
                    className="px-4 py-1.5 rounded-lg text-xs font-body font-medium text-on-surface-variant bg-surface-container hover:bg-surface-container-high transition-colors"
                  >
                    {apifyStatus === 'connected' ? 'Modifier' : 'Configurer'}
                  </button>
                )}
              </div>
            </div>
            {apifyEditing && (
              <div className="mt-3 flex items-center gap-2">
                <input
                  type="text"
                  value={apifyTokenInput}
                  onChange={(e) => { setApifyTokenInput(e.target.value); setApifyStatus('idle') }}
                  placeholder="apify_api_..."
                  className="flex-1 px-3 py-2 rounded-lg bg-surface-container-highest/50 text-xs font-body text-on-surface outline-none focus:ring-2 focus:ring-primary/40"
                />
                <button
                  onClick={handleApifySave}
                  disabled={!apifyTokenInput.trim() || apifyStatus === 'testing'}
                  className="px-3 py-2 rounded-lg text-xs font-body font-medium bg-primary text-on-primary hover:bg-primary/90 disabled:opacity-40 transition-colors flex items-center gap-1"
                >
                  {apifyStatus === 'testing' ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} strokeWidth={2} />}
                  {apifyStatus === 'testing' ? 'Test...' : 'Tester'}
                </button>
                <button
                  onClick={() => { setApifyEditing(false); setApifyTokenInput(getApifyToken()); setApifyStatus(getApifyToken() ? 'connected' : 'idle') }}
                  className="px-2 py-2 rounded-lg text-xs text-on-surface-variant/50 hover:text-on-surface-variant transition-colors"
                >
                  <XCircle size={14} strokeWidth={1.5} />
                </button>
              </div>
            )}
            {apifyStatus === 'error' && (
              <p className="mt-2 text-xs text-error font-body">Token invalide. Vérifiez votre clé API Apify.</p>
            )}
          </div>

          {/* ─── Autres services (non câblés) ─── */}
          <div className="space-y-0">
            {API_SERVICES.filter(s => s.id !== 'apify').map((service) => {
              const isConnected = !!connectedServices[service.id]
              return (
                <div key={service.id} className="flex items-center justify-between py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-sm">
                      {service.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-body font-medium text-sm text-on-surface">
                          {service.name}
                        </span>
                        {isConnected && <div className="w-2 h-2 rounded-full bg-green-500" />}
                        {!isConnected && <div className="w-2 h-2 rounded-full bg-orange-400" />}
                        {service.optional && (
                          <span className="text-xs text-on-surface-variant/50 font-body italic">
                            (optionnel)
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-on-surface-variant font-body">
                        {service.description}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="text-on-surface-variant/40 hover:text-on-surface-variant transition-colors">
                      <HelpCircle size={16} strokeWidth={1.5} />
                    </button>
                    <button className="px-4 py-1.5 rounded-lg text-xs font-body font-medium text-on-surface-variant bg-surface-container hover:bg-surface-container-high transition-colors">
                      {isConnected ? 'Modifier' : 'Configurer'}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
