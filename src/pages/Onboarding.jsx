import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, ArrowLeft, CheckCircle2, XCircle, Loader2, Copy, Check, AlertTriangle, ExternalLink } from 'lucide-react'
import { testSupabaseConnection, initSupabase } from '../lib/supabase'
import HelpButton from '../components/HelpButton'
import { SQL_INSTALL_SCRIPT } from '../lib/sqlScript'

const API_SERVICES = [
  { id: 'apify', name: 'Apify', description: 'Scraping TikTok', required: true, fields: [{ key: 'apify_token', label: 'Token API', placeholder: 'apify_api_...' }] },
  { id: 'gemini', name: 'Gemini', description: 'Analyse vidéo IA', required: true, fields: [{ key: 'gemini_key', label: 'Clé API', placeholder: 'AIza...' }] },
  { id: 'cloudinary', name: 'Cloudinary', description: 'Stockage média', required: true, fields: [{ key: 'cloudinary_url', label: 'Cloud URL', placeholder: 'cloudinary://...' }] },
  { id: 'kie', name: 'KIE.ai', description: 'Génération vidéo', required: true, fields: [{ key: 'kie_key', label: 'Clé API', placeholder: 'kie_...' }] },
  { id: 'fal', name: 'Fal.ai', description: 'Montage vidéo', required: true, fields: [{ key: 'fal_key', label: 'Clé API', placeholder: 'fal_...' }] },
  { id: 'uploadpost', name: 'UploadPost', description: 'Publication TikTok', required: true, fields: [{ key: 'uploadpost_key', label: 'Clé API', placeholder: 'up_...' }] },
  { id: 'openrouter', name: 'OpenRouter', description: 'IA avancée', required: false, fields: [{ key: 'openrouter_key', label: 'Clé API', placeholder: 'sk-or-...' }] },
]

// ─── Stepper dots ───
function StepperDots({ current, total }) {
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          className={`w-2.5 h-2.5 rounded-full transition-colors ${
            i < current ? 'bg-primary' : i === current ? 'bg-primary' : 'bg-outline-variant/40'
          }`}
        />
      ))}
    </div>
  )
}

// ─── Écran 1 : Bienvenue ───
function StepWelcome({ onNext }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-8">
      <div className="bg-surface-container-lowest rounded-xl p-12 shadow-ambient max-w-xl w-full">
        <img
          src="/nanakia-logo.png"
          alt="NANAKIA"
          className="h-10 mb-8"
        />
        <h1 className="font-headline font-black text-4xl text-on-surface tracking-tight leading-tight">
          Bienvenue dans l'Importateur de Buzz
        </h1>
        <p className="mt-4 text-on-surface-variant font-body text-base">
          Détectez, analysez et clonez les vidéos virales TikTok en quelques clics
        </p>
        <div className="mt-8 flex items-center gap-4">
          <button
            onClick={onNext}
            className="bg-primary hover:bg-primary/90 text-on-primary font-body font-medium px-6 py-3 rounded-lg transition-colors"
          >
            Commencer l'installation
          </button>
          <span className="flex items-center gap-2 text-sm text-on-surface-variant font-body">
            <Clock size={16} strokeWidth={1.5} />
            Durée estimée : 10 minutes
          </span>
        </div>
      </div>
      <OnboardingFooter />
    </div>
  )
}

// ─── Écran 2 : Connexion Supabase ───
function StepSupabase({ onNext, onBack }) {
  const [url, setUrl] = useState(localStorage.getItem('supabase_url') || '')
  const [anonKey, setAnonKey] = useState(localStorage.getItem('supabase_anon_key') || '')
  const [status, setStatus] = useState('idle') // idle, connecting, connected, need_tables, error
  const [errorMsg, setErrorMsg] = useState('')
  const [sqlCopied, setSqlCopied] = useState(false)

  // Extraire le project ref de l'URL pour construire le lien SQL Editor
  const getProjectRef = () => {
    const match = url.trim().match(/\/\/([^.]+)\.supabase/)
    return match ? match[1] : null
  }

  const getSqlEditorUrl = () => {
    const ref = getProjectRef()
    return ref ? `https://supabase.com/dashboard/project/${ref}/sql/new` : null
  }

  const handleConnect = async () => {
    if (!url || !anonKey) return
    setStatus('connecting')
    setErrorMsg('')

    const result = await testSupabaseConnection(url.trim(), anonKey.trim())

    if (!result.ok) {
      setStatus('error')
      setErrorMsg(result.error)
      return
    }

    initSupabase(url.trim(), anonKey.trim())

    if (result.tablesExist) {
      setStatus('connected')
    } else {
      setStatus('need_tables')
    }
  }

  const handleCopySQL = async () => {
    try {
      await navigator.clipboard.writeText(SQL_INSTALL_SCRIPT)
      setSqlCopied(true)
      setTimeout(() => setSqlCopied(false), 3000)
    } catch {
      // Fallback
    }
  }

  const handleRetryAfterSQL = async () => {
    setStatus('connecting')
    const result = await testSupabaseConnection(url.trim(), anonKey.trim())
    if (result.ok && result.tablesExist) {
      setStatus('connected')
    } else if (result.ok) {
      setStatus('need_tables')
      setErrorMsg('Tables toujours non détectées. Avez-vous bien cliqué "Run" dans le SQL Editor ?')
    } else {
      setStatus('error')
      setErrorMsg(result.error)
    }
  }

  const inputClass = "w-full px-4 py-3 rounded-lg bg-primary-fixed/20 font-body text-sm text-on-surface placeholder:text-on-surface-variant/50 outline-none focus:ring-2 focus:ring-primary/40 transition-all"

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-8">
      <div className="bg-surface-container-lowest rounded-xl p-12 shadow-ambient max-w-xl w-full">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <img src="/nanakia-logo.png" alt="NANAKIA" className="h-8" />
          <div className="flex items-center gap-3">
            <span className="text-xs font-body text-on-surface-variant font-medium uppercase tracking-wider">
              Étape 1 sur 3
            </span>
            <StepperDots current={0} total={3} />
          </div>
        </div>

        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
          Connectez votre base de données
        </h1>
        <p className="mt-2 text-on-surface-variant font-body">
          Créez un compte Supabase gratuit et collez vos identifiants ci-dessous
        </p>

        {/* Pill aide */}
        <div className="mt-4">
          <HelpButton
            sectionId="onboarding_supabase"
            variant="pill"
            pillLabel="Comment faire ?"
            title="Connexion à Supabase"
            description="Créez votre compte Supabase gratuit et récupérez votre URL de projet et votre clé anon."
          />
        </div>

        {/* Champs */}
        <div className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-body font-medium text-on-surface mb-1.5">
              URL du projet Supabase
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => { setUrl(e.target.value); setStatus('idle') }}
              placeholder="https://xxxx.supabase.co"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-sm font-body font-medium text-on-surface mb-1.5">
              Clé anon (public)
            </label>
            <input
              type="text"
              value={anonKey}
              onChange={(e) => { setAnonKey(e.target.value); setStatus('idle') }}
              placeholder="sb_publishable_xxx... ou eyJhbG..."
              className={inputClass}
            />
          </div>
        </div>

        {/* Statut */}
        <div className="mt-4 space-y-2">
          <div className="flex items-center gap-2 text-sm font-body">
            {status === 'idle' && (
              <span className="text-on-surface-variant/60">En attente de connexion...</span>
            )}
            {status === 'connecting' && (
              <>
                <Loader2 size={16} className="animate-spin text-primary" />
                <span className="text-on-surface-variant">Test de connexion en cours...</span>
              </>
            )}
            {status === 'connected' && (
              <>
                <CheckCircle2 size={16} className="text-green-600" />
                <span className="text-green-600 font-medium">Connecté — tables trouvées</span>
              </>
            )}
            {status === 'need_tables' && (
              <>
                <AlertTriangle size={16} className="text-orange-500" />
                <span className="text-orange-600 font-medium">Connexion réussie — tables à créer</span>
              </>
            )}
            {status === 'error' && (
              <>
                <XCircle size={16} className="text-error" />
                <span className="text-error">{errorMsg || 'Erreur de connexion'}</span>
              </>
            )}
          </div>

          {/* Bloc instructions SQL numérotées */}
          {status === 'need_tables' && (
            <div className="bg-orange-50 rounded-xl p-5 space-y-4">
              {errorMsg && (
                <p className="text-xs text-orange-700 font-body font-medium">{errorMsg}</p>
              )}

              <p className="text-sm text-orange-900 font-body font-semibold">
                Créez les tables en 4 étapes :
              </p>

              {/* Étape 1 */}
              <div className="flex items-start gap-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-body font-bold flex items-center justify-center">1</span>
                <div className="flex-1">
                  <p className="text-xs text-orange-800 font-body font-medium">Copiez le script SQL</p>
                  <button
                    onClick={handleCopySQL}
                    className={`mt-1.5 w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-body font-medium transition-colors ${
                      sqlCopied
                        ? 'bg-green-100 text-green-700'
                        : 'bg-white text-orange-700 hover:bg-orange-100'
                    }`}
                  >
                    {sqlCopied ? (
                      <><Check size={15} strokeWidth={2} /> Copié !</>
                    ) : (
                      <><Copy size={15} strokeWidth={1.5} /> Copier le script SQL</>
                    )}
                  </button>
                </div>
              </div>

              {/* Étape 2 */}
              <div className="flex items-start gap-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-body font-bold flex items-center justify-center">2</span>
                <div className="flex-1">
                  <p className="text-xs text-orange-800 font-body font-medium">Ouvrez le SQL Editor de votre projet</p>
                  {getSqlEditorUrl() ? (
                    <a
                      href={getSqlEditorUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-body font-medium bg-white text-orange-700 hover:bg-orange-100 transition-colors"
                    >
                      Ouvrir le SQL Editor
                      <ExternalLink size={14} strokeWidth={1.5} />
                    </a>
                  ) : (
                    <p className="mt-1 text-[11px] text-orange-600 font-body">
                      Ouvrez votre projet Supabase → SQL Editor → New query
                    </p>
                  )}
                </div>
              </div>

              {/* Étape 3 */}
              <div className="flex items-start gap-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-body font-bold flex items-center justify-center">3</span>
                <p className="text-xs text-orange-800 font-body font-medium pt-1">
                  Collez le script et cliquez <strong>Run</strong>
                </p>
              </div>

              {/* Étape 4 */}
              <div className="flex items-start gap-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-body font-bold flex items-center justify-center">4</span>
                <div className="flex-1">
                  <p className="text-xs text-orange-800 font-body font-medium">Revenez ici et vérifiez</p>
                  <button
                    onClick={handleRetryAfterSQL}
                    className="mt-1.5 w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-body font-medium bg-white text-orange-700 hover:bg-orange-100 transition-colors"
                  >
                    <CheckCircle2 size={15} strokeWidth={1.5} />
                    Revérifier la connexion
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* CTA */}
        <button
          onClick={status === 'connected' ? onNext : handleConnect}
          disabled={!url || !anonKey || status === 'connecting'}
          className="mt-6 w-full bg-secondary hover:bg-secondary/90 disabled:opacity-40 disabled:cursor-not-allowed text-on-secondary font-body font-semibold uppercase tracking-wider text-sm px-6 py-3.5 rounded-lg transition-colors"
        >
          {status === 'connected' ? 'Continuer' : status === 'connecting' ? 'Connexion...' : 'Connecter et installer'}
        </button>
        {status === 'idle' && (
          <p className="mt-2 text-center text-xs text-on-surface-variant/60 font-body">
            Le script créera automatiquement les 8 tables nécessaires
          </p>
        )}

        {/* Retour */}
        <button
          onClick={onBack}
          className="mt-6 flex items-center gap-2 text-sm text-on-surface-variant font-body hover:text-on-surface transition-colors"
        >
          <ArrowLeft size={16} strokeWidth={1.5} />
          Retour
        </button>
      </div>
      <OnboardingFooter />
    </div>
  )
}

// ─── Écran 3 : Clés API ───
function StepApiKeys({ onNext, onBack }) {
  const [keys, setKeys] = useState({})
  const [editing, setEditing] = useState(null)
  const [tempValue, setTempValue] = useState('')

  const getStatus = (serviceId) => {
    if (keys[serviceId]) return 'connected'
    return 'not_configured'
  }

  const handleSave = (serviceId) => {
    if (tempValue.trim()) {
      setKeys(prev => ({ ...prev, [serviceId]: tempValue.trim() }))
    }
    setEditing(null)
    setTempValue('')
  }

  const connectedCount = Object.keys(keys).length

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-8">
      <div className="bg-surface-container-lowest rounded-xl p-12 shadow-ambient max-w-xl w-full">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <img src="/nanakia-logo.png" alt="NANAKIA" className="h-8" />
          <div className="flex items-center gap-3">
            <span className="text-xs font-body text-on-surface-variant font-medium uppercase tracking-wider">
              Étape 2 sur 3
            </span>
            <StepperDots current={1} total={3} />
          </div>
        </div>

        <h1 className="font-headline font-black text-3xl text-on-surface tracking-tight">
          Configurez vos services
        </h1>
        <p className="mt-2 text-on-surface-variant font-body">
          Ajoutez vos clés API au fur et à mesure. Seul <strong>Apify</strong> est requis pour commencer.
        </p>

        {/* Liste services */}
        <div className="mt-6 space-y-0">
          {API_SERVICES.map((service) => {
            const st = getStatus(service.id)
            const isEditing = editing === service.id
            return (
              <div key={service.id} className="flex items-center justify-between py-3.5">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center">
                    <span className="text-xs font-body font-semibold text-on-surface-variant">
                      {service.name.charAt(0)}
                    </span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-body font-medium text-sm text-on-surface">
                        {service.name}
                      </span>
                      {!service.required && (
                        <span className="text-xs text-on-surface-variant/60 font-body italic">
                          (optionnel)
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-on-surface-variant font-body">
                      {service.description}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {st === 'connected' ? (
                    <>
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-green-500" />
                        <span className="text-xs font-body text-green-600">Connecté</span>
                      </div>
                      <button className="text-xs font-body font-medium text-on-surface-variant/60 hover:text-on-surface transition-colors">
                        <HelpCircle size={16} strokeWidth={1.5} className="text-on-surface-variant/40" />
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full bg-orange-400" />
                        <span className="text-xs font-body text-on-surface-variant/60">Non configuré</span>
                      </div>
                      <button className="text-xs font-body font-medium text-on-surface-variant/40">
                        <HelpCircle size={16} strokeWidth={1.5} />
                      </button>
                    </>
                  )}
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={tempValue}
                        onChange={(e) => setTempValue(e.target.value)}
                        placeholder={service.fields[0].placeholder}
                        className="w-40 px-3 py-1.5 rounded-lg bg-surface-container-highest text-xs font-body outline-none focus:ring-2 focus:ring-primary/40"
                        autoFocus
                        onKeyDown={(e) => e.key === 'Enter' && handleSave(service.id)}
                      />
                      <button
                        onClick={() => handleSave(service.id)}
                        className="text-xs font-body font-medium text-primary"
                      >
                        OK
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setEditing(service.id)
                        setTempValue(keys[service.id] || '')
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-body font-medium text-on-surface-variant bg-surface-container hover:bg-surface-container-high transition-colors"
                    >
                      {st === 'connected' ? 'Modifier' : 'Configurer'}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Info */}
        <div className="mt-6 bg-surface-container rounded-lg px-4 py-3">
          <p className="text-xs text-on-surface-variant font-body text-center">
            Vous pourrez ajouter les clés manquantes plus tard dans les Settings
          </p>
        </div>

        {/* Actions */}
        <div className="mt-6 flex items-center justify-between">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-sm text-on-surface-variant font-body hover:text-on-surface transition-colors"
          >
            <ArrowLeft size={16} strokeWidth={1.5} />
            Retour
          </button>
          <button
            onClick={onNext}
            className="bg-primary hover:bg-primary/90 text-on-primary font-body font-medium px-6 py-3 rounded-lg transition-colors"
          >
            Continuer
          </button>
        </div>
      </div>
      <OnboardingFooter />
    </div>
  )
}

// ─── Écran 4 : C'est prêt ───
function StepReady() {
  const navigate = useNavigate()

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-background p-8">
      <div className="bg-surface-container-lowest rounded-xl p-12 shadow-ambient max-w-xl w-full text-center">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <img src="/nanakia-logo.png" alt="NANAKIA" className="h-8" />
          <div className="flex items-center gap-3">
            <StepperDots current={3} total={3} />
            <span className="text-xs font-body text-green-600 font-medium">
              Terminé
            </span>
          </div>
        </div>

        {/* Check icon */}
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center">
            <CheckCircle2 size={36} className="text-green-500" />
          </div>
        </div>

        <h1 className="font-headline font-black text-4xl text-on-surface tracking-tight">
          Vous êtes prêt !
        </h1>
        <p className="mt-3 text-on-surface-variant font-body">
          Votre Importateur de Buzz est configuré.<br />
          Commencez par détecter les tendances TikTok.
        </p>

        {/* Récap */}
        <div className="mt-6 flex items-center justify-center gap-4">
          <span className="bg-surface-container px-4 py-2 rounded-lg text-sm font-body font-medium text-on-surface">
            8 tables créées
          </span>
          <span className="bg-surface-container px-4 py-2 rounded-lg text-sm font-body font-medium text-on-surface">
            1 service connecté
          </span>
        </div>

        {/* CTA */}
        <button
          onClick={() => navigate('/radar')}
          className="mt-8 w-full bg-on-surface hover:bg-on-surface/90 text-inverse-on-surface font-body font-semibold text-sm px-6 py-3.5 rounded-lg transition-colors"
        >
          Lancer le Radar
        </button>

        {/* Liens secondaires */}
        <div className="mt-4 flex items-center justify-center gap-4">
          <button
            onClick={() => navigate('/settings')}
            className="text-sm text-primary font-body font-medium hover:underline"
          >
            Configurer d'autres services
          </button>
          <span className="text-on-surface-variant/30">·</span>
          <button
            onClick={() => navigate('/settings')}
            className="text-sm text-primary font-body font-medium hover:underline"
          >
            Paramètres
          </button>
        </div>
      </div>

      {/* Footer élargi comme la maquette */}
      <footer className="mt-8 text-center">
        <p className="text-xs text-on-surface-variant/50 font-body">
          NANAKIA — IMPORTATEUR DE BUZZ V1.0
        </p>
        <p className="text-xs text-on-surface-variant/40 font-body mt-1">
          &copy; 2024 NANAKIA
        </p>
      </footer>
    </div>
  )
}

// ─── Footer commun onboarding ───
function OnboardingFooter() {
  return (
    <footer className="mt-8 text-center">
      <p className="text-xs text-on-surface-variant/50 font-body">
        NANAKIA — IMPORTATEUR DE BUZZ V1.0
      </p>
    </footer>
  )
}

// ─── Composant principal Onboarding ───
export default function Onboarding() {
  const [step, setStep] = useState(0)

  switch (step) {
    case 0:
      return <StepWelcome onNext={() => setStep(1)} />
    case 1:
      return <StepSupabase onNext={() => setStep(2)} onBack={() => setStep(0)} />
    case 2:
      return <StepApiKeys onNext={() => setStep(3)} onBack={() => setStep(1)} />
    case 3:
      return <StepReady />
    default:
      return <StepWelcome onNext={() => setStep(1)} />
  }
}
