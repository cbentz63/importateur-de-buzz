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

export function getApiKeys() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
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
