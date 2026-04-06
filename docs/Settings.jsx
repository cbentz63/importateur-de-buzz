// ============================================================
// Settings.jsx — Page de configuration des clés API
// ============================================================

import { useState, useEffect } from 'react';
import { getApiKeys, saveApiKeys, KEY_DEFINITIONS } from '../utils/api-keys';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function Settings() {
  const [keys, setKeys] = useState({});
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(null); // keyName en cours de test
  const [testResults, setTestResults] = useState({}); // { keyName: 'ok' | 'error' | null }

  // Charger les clés au mount
  useEffect(() => {
    setKeys(getApiKeys());
  }, []);

  const handleChange = (keyName, value) => {
    setKeys((prev) => ({ ...prev, [keyName]: value }));
    setSaved(false);
    // Reset test result quand on modifie
    setTestResults((prev) => ({ ...prev, [keyName]: null }));
  };

  const handleSave = () => {
    saveApiKeys(keys);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleTestAll = async () => {
    setTesting('all');
    try {
      // Envoyer les clés au backend pour validation
      const res = await fetch(`${API_BASE}/api/validate-keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_keys: keys }),
      });
      const data = await res.json();
      // data.results = { kie: 'ok', cloudinary_cloud_name: 'ok', fal: 'error', ... }
      setTestResults(data.results || {});
    } catch {
      // Si le backend est down, on marque tout comme inconnu
      const unknown = {};
      for (const key of Object.keys(KEY_DEFINITIONS)) {
        unknown[key] = 'error';
      }
      setTestResults(unknown);
    }
    setTesting(null);
  };

  const getStatusIcon = (keyName) => {
    const result = testResults[keyName];
    if (result === 'ok') return <span className="text-emerald-500 text-lg">✓</span>;
    if (result === 'error') return <span className="text-red-500 text-lg">✗</span>;
    return null;
  };

  return (
    <div className="min-h-screen bg-rp-primary px-4 py-10">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-rp-primary font-rp">
            ⚙️ Paramètres
          </h1>
          <p className="text-rp-secondary mt-1">
            Configure tes clés API pour activer la recréation de vidéos.
          </p>
        </div>

        {/* Carte principale */}
        <div className="bg-rp-secondary rounded-2xl shadow-rp p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-rp-primary font-rp">
              Clés API
            </h2>
            <button
              onClick={handleTestAll}
              disabled={testing === 'all'}
              className="text-sm px-4 py-1.5 rounded-lg border border-rp-accent text-rp-accent 
                         hover:bg-rp-accent hover:text-white transition-colors disabled:opacity-50"
            >
              {testing === 'all' ? 'Test en cours…' : 'Tester toutes les clés'}
            </button>
          </div>

          {Object.entries(KEY_DEFINITIONS).map(([keyName, def]) => (
            <div key={keyName} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor={keyName}
                  className="text-sm font-medium text-rp-primary"
                >
                  {def.label}
                  {def.required && <span className="text-red-400 ml-1">*</span>}
                </label>
                <div className="flex items-center gap-2">
                  {getStatusIcon(keyName)}
                  <a
                    href={def.helpUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-rp-accent hover:underline"
                  >
                    Obtenir la clé →
                  </a>
                </div>
              </div>
              <input
                id={keyName}
                type="password"
                value={keys[keyName] || ''}
                onChange={(e) => handleChange(keyName, e.target.value)}
                placeholder={def.placeholder}
                className="w-full px-3 py-2 rounded-lg border border-rp-border bg-rp-primary
                           text-rp-primary font-rp-mono text-sm placeholder:text-rp-tertiary
                           focus:outline-none focus:ring-2 focus:ring-rp-accent/30 focus:border-rp-accent
                           transition-colors"
              />
            </div>
          ))}

          {/* Bouton Save */}
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={handleSave}
              className="px-6 py-2.5 rounded-xl bg-rp-accent text-white font-semibold
                         hover:brightness-110 transition-all shadow-sm"
            >
              Sauvegarder
            </button>
            {saved && (
              <span className="text-emerald-500 text-sm font-medium animate-fade-in-up">
                ✓ Clés sauvegardées
              </span>
            )}
          </div>
        </div>

        {/* Note sécurité */}
        <p className="text-xs text-rp-tertiary mt-4 text-center">
          Les clés sont stockées localement dans ton navigateur (localStorage).
          Elles ne sont jamais envoyées sauf lors des appels de recréation.
        </p>
      </div>
    </div>
  );
}
