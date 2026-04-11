/**
 * Gestion des clés API pour la recréation vidéo.
 * Stockage via localStorage.
 */

const STORAGE_KEY = 'idb_api_keys'

export const KEY_DEFINITIONS = [
  { keyName: 'kie', label: 'KIE.ai (Seedance / Kling / Grok Imagine)', placeholder: 'be825e224941121e9edf26f96019...', helpUrl: 'https://kie.ai/fr/api-key', required: true },
  { keyName: 'cloudinary_cloud_name', label: 'Cloudinary — Cloud Name', placeholder: 'my-cloud-name', helpUrl: 'https://console.cloudinary.com/settings', required: true },
  { keyName: 'cloudinary_api_key', label: 'Cloudinary — API Key', placeholder: '123456789012345', helpUrl: 'https://console.cloudinary.com/settings', required: true },
  { keyName: 'cloudinary_api_secret', label: 'Cloudinary — API Secret', placeholder: 'abcDEF-ghiJKL_123', helpUrl: 'https://console.cloudinary.com/settings', required: true },
  { keyName: 'fal', label: 'fal.ai (Assemblage vidéo)', placeholder: 'fal_xxxxxxxxxxxxxxxx', helpUrl: 'https://fal.ai/dashboard/keys', required: true },
]

// Mapping entre les clés individuelles (section "Services connectés")
// et les clés du guard (section "Clés de Recréation")
const LEGACY_KEY_MAP = {
  kie: 'kie_key',
  cloudinary_cloud_name: 'cloudinary_cloud_name',
  cloudinary_api_key: 'cloudinary_api_key',
  cloudinary_api_secret: 'cloudinary_api_secret',
  fal: 'fal_key',
}

export function getApiKeys() {
  // Source 1 : objet JSON unifié (section "Clés de Recréation")
  let keys = {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) keys = JSON.parse(raw)
  } catch { /* ignore */ }

  // Source 2 : clés individuelles (section "Services connectés") — fallback
  for (const [keyName, legacyKey] of Object.entries(LEGACY_KEY_MAP)) {
    if (!keys[keyName]?.trim()) {
      const legacyVal = localStorage.getItem(legacyKey)
      if (legacyVal?.trim()) keys[keyName] = legacyVal.trim()
    }
  }

  return keys
}

export function saveApiKeys(keys) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys))
}

export function getApiKey(keyName) {
  return getApiKeys()[keyName] || ''
}

export function buildApiKeysPayload() {
  const keys = getApiKeys()
  return {
    kie: keys.kie || '',
    cloudinary: {
      cloud_name: keys.cloudinary_cloud_name || '',
      api_key: keys.cloudinary_api_key || '',
      api_secret: keys.cloudinary_api_secret || '',
    },
    fal: keys.fal || '',
  }
}

export function checkMissingKeys() {
  const keys = getApiKeys()
  const missing = KEY_DEFINITIONS
    .filter(def => def.required && !keys[def.keyName]?.trim())
    .map(def => ({ key: def.keyName, label: def.label, helpUrl: def.helpUrl }))
  return { valid: missing.length === 0, missing }
}

export function saveToEnv(envKey, value) {
  fetch('/api/save-env', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: envKey, value })
  }).catch(() => {})
}
