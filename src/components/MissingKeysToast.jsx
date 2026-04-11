import { useNavigate } from 'react-router-dom'
import { X, ExternalLink } from 'lucide-react'

/**
 * Toast affiché quand le guard détecte des clés API manquantes.
 *
 * Props :
 *   missing : Array<{ key, label, helpUrl }>
 *   onClose : () => void
 */
export default function MissingKeysToast({ missing, onClose }) {
  const navigate = useNavigate()

  if (!missing || missing.length === 0) return null

  return (
    <div className="fixed bottom-6 right-6 z-50 animate-fade-in-up max-w-sm w-full">
      <div className="bg-white border-2 border-rp-danger/30 rounded-2xl shadow-xl p-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🔑</span>
            <h4 className="font-rp font-bold text-sm text-rp-text">Clés API manquantes</h4>
          </div>
          <button onClick={onClose} className="text-rp-muted hover:text-rp-text transition-colors">
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        {/* Liste des clés manquantes */}
        <ul className="space-y-1.5 mb-4">
          {missing.map(({ key, label, helpUrl }) => (
            <li key={key} className="flex items-center gap-2 text-sm font-rp">
              <span className="text-rp-danger text-xs">✗</span>
              <span className="text-rp-text2 flex-1">{label}</span>
              {helpUrl && (
                <a href={helpUrl} target="_blank" rel="noopener noreferrer" className="text-rp-muted hover:text-rp-accent transition-colors shrink-0">
                  <ExternalLink size={12} />
                </a>
              )}
            </li>
          ))}
        </ul>

        {/* CTA */}
        <button
          onClick={() => { navigate('/settings'); onClose() }}
          className="w-full bg-rp-accent hover:bg-rp-accent/90 text-white font-rp font-medium text-sm py-2.5 rounded-xl transition-colors"
        >
          Configurer mes clés API →
        </button>
      </div>
    </div>
  )
}
