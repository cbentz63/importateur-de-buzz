// ============================================================
// useApiKeyGuard.js — Guard hook pour vérifier les clés avant recréation
// ============================================================

import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { checkMissingKeys, buildApiKeysPayload } from '../utils/api-keys';

/**
 * Hook guard pour la recréation.
 * 
 * Usage :
 *   const { guardAndGetKeys } = useApiKeyGuard();
 *   
 *   const handleRecreate = async () => {
 *     const keys = guardAndGetKeys();
 *     if (!keys) return; // Guard a bloqué + toast affiché
 *     // ... lancer /api/recreate avec keys
 *   };
 */
export function useApiKeyGuard({ onMissingKeys } = {}) {
  const navigate = useNavigate();

  const guardAndGetKeys = useCallback(() => {
    const { valid, missing } = checkMissingKeys();

    if (!valid) {
      // Callback custom si fourni (ex: afficher un toast)
      if (onMissingKeys) {
        onMissingKeys(missing);
      }
      return null;
    }

    return buildApiKeysPayload();
  }, [onMissingKeys]);

  const goToSettings = useCallback(() => {
    navigate('/settings');
  }, [navigate]);

  return { guardAndGetKeys, goToSettings, checkMissingKeys };
}
