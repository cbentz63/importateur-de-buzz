import { useNavigate } from 'react-router-dom'
import { checkMissingKeys, buildApiKeysPayload } from '../utils/api-keys'

/**
 * Hook qui vérifie les clés API avant toute opération de recréation.
 *
 * Usage :
 *   const { guardAndGetKeys, goToSettings } = useApiKeyGuard({ onMissingKeys })
 *   const keys = guardAndGetKeys()
 *   if (!keys) return // clés manquantes, toast affiché
 */
export function useApiKeyGuard({ onMissingKeys } = {}) {
  const navigate = useNavigate()

  function guardAndGetKeys() {
    const { valid, missing } = checkMissingKeys()
    if (valid) return buildApiKeysPayload()
    if (onMissingKeys) onMissingKeys(missing)
    return null
  }

  function goToSettings() {
    navigate('/settings')
  }

  return { guardAndGetKeys, goToSettings }
}

export default useApiKeyGuard
