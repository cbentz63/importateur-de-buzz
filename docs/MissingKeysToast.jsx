// ============================================================
// MissingKeysToast.jsx — Toast affiché quand des clés API manquent
// ============================================================

import { useNavigate } from 'react-router-dom';

/**
 * Props :
 *   missing: Array<{ key, label, helpUrl }>
 *   onClose: () => void
 */
export default function MissingKeysToast({ missing, onClose }) {
  const navigate = useNavigate();

  if (!missing || missing.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-sm animate-fade-in-up">
      <div className="bg-white rounded-xl shadow-xl border border-red-200 p-4 space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            <span className="text-red-500 text-lg">🔑</span>
            <p className="text-sm font-semibold text-rp-primary">
              Clés API manquantes
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-rp-tertiary hover:text-rp-primary text-lg leading-none"
          >
            ×
          </button>
        </div>

        <ul className="text-xs text-rp-secondary space-y-1">
          {missing.map((m) => (
            <li key={m.key} className="flex items-center gap-1.5">
              <span className="text-red-400">✗</span>
              {m.label}
            </li>
          ))}
        </ul>

        <button
          onClick={() => {
            onClose();
            navigate('/settings');
          }}
          className="w-full px-4 py-2 rounded-lg bg-rp-accent text-white text-sm font-semibold
                     hover:brightness-110 transition-all"
        >
          Configurer mes clés API →
        </button>
      </div>
    </div>
  );
}
