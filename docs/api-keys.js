// ============================================================
// api-keys.js — Gestion des clés API (localStorage)
// ============================================================

const STORAGE_KEY = 'idb_api_keys';

const KEY_DEFINITIONS = {
  kie: {
    label: 'KIE.ai (Seedance / Kling / Grok Imagine)',
    placeholder: 'kie_xxxxxxxxxxxxxxxx',
    required: true,
    helpUrl: 'https://kie.ai/settings/api',
  },
  cloudinary_cloud_name: {
    label: 'Cloudinary — Cloud Name',
    placeholder: 'my-cloud-name',
    required: true,
    helpUrl: 'https://console.cloudinary.com/settings',
  },
  cloudinary_api_key: {
    label: 'Cloudinary — API Key',
    placeholder: '123456789012345',
    required: true,
    helpUrl: 'https://console.cloudinary.com/settings',
  },
  cloudinary_api_secret: {
    label: 'Cloudinary — API Secret',
    placeholder: 'abcDEF-ghiJKL_123',
    required: true,
    helpUrl: 'https://console.cloudinary.com/settings',
  },
  fal: {
    label: 'fal.ai (Assemblage vidéo)',
    placeholder: 'fal_xxxxxxxxxxxxxxxx',
    required: true,
    helpUrl: 'https://fal.ai/dashboard/keys',
  },
};

/** Récupérer toutes les clés stockées */
export function getApiKeys() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/** Sauvegarder toutes les clés */
export function saveApiKeys(keys) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

/** Récupérer une clé spécifique */
export function getApiKey(keyName) {
  const keys = getApiKeys();
  return keys[keyName] || '';
}

/** Construire l'objet api_keys pour le body de /api/recreate */
export function buildApiKeysPayload() {
  const keys = getApiKeys();
  return {
    kie: keys.kie || '',
    cloudinary: {
      cloud_name: keys.cloudinary_cloud_name || '',
      api_key: keys.cloudinary_api_key || '',
      api_secret: keys.cloudinary_api_secret || '',
    },
    fal: keys.fal || '',
  };
}

/**
 * Vérifier quelles clés sont manquantes.
 * @returns {{ valid: boolean, missing: Array<{ key: string, label: string, helpUrl: string }> }}
 */
export function checkMissingKeys() {
  const keys = getApiKeys();
  const missing = [];

  for (const [key, def] of Object.entries(KEY_DEFINITIONS)) {
    if (def.required && !keys[key]?.trim()) {
      missing.push({ key, label: def.label, helpUrl: def.helpUrl });
    }
  }

  return { valid: missing.length === 0, missing };
}

export { KEY_DEFINITIONS };
