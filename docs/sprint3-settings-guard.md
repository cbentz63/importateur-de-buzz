# Sprint 3 — Settings Page + API Key Guard
# Spec pour implémentation Claude Code
# Date : 6 avril 2026

---

## OBJECTIF

Créer une page Settings pour gérer les clés API nécessaires à la recréation vidéo, avec un système de guard qui empêche le lancement de la recréation si des clés manquent.

---

## 1. UTILITAIRE — src/utils/api-keys.js

Gestion des clés API via localStorage.

### Constantes

```js
const STORAGE_KEY = 'idb_api_keys';
```

### KEY_DEFINITIONS — les 5 clés requises

| keyName | label | placeholder | helpUrl |
|---|---|---|---|
| kie | KIE.ai (Seedance / Kling / Grok Imagine) | kie_xxxxxxxxxxxxxxxx | https://kie.ai/settings/api |
| cloudinary_cloud_name | Cloudinary — Cloud Name | my-cloud-name | https://console.cloudinary.com/settings |
| cloudinary_api_key | Cloudinary — API Key | 123456789012345 | https://console.cloudinary.com/settings |
| cloudinary_api_secret | Cloudinary — API Secret | abcDEF-ghiJKL_123 | https://console.cloudinary.com/settings |
| fal | fal.ai (Assemblage vidéo) | fal_xxxxxxxxxxxxxxxx | https://fal.ai/dashboard/keys |

Toutes sont `required: true`.

### Fonctions exportées

- `getApiKeys()` → objet complet depuis localStorage
- `saveApiKeys(keys)` → sauvegarde l'objet
- `getApiKey(keyName)` → valeur d'une clé
- `buildApiKeysPayload()` → construit l'objet pour le body de /api/recreate :
  ```js
  {
    kie: "...",
    cloudinary: { cloud_name: "...", api_key: "...", api_secret: "..." },
    fal: "..."
  }
  ```
- `checkMissingKeys()` → `{ valid: boolean, missing: [{ key, label, helpUrl }] }`
- Exporter aussi `KEY_DEFINITIONS`

---

## 2. PAGE — src/pages/Settings.jsx

### Design

- Utiliser le design system light mode existant (tokens `bg-rp-*`, `text-rp-*`, `border-rp-*`, `font-rp`, `font-rp-mono`, `shadow-rp`, animations `animate-fade-in-up`)
- Fond `bg-rp-primary`, carte principale `bg-rp-secondary rounded-2xl shadow-rp`
- Header : titre "⚙️ Paramètres" + sous-titre explicatif
- Chaque clé : label + lien "Obtenir la clé →" vers helpUrl + input type=password + icône de statut test
- Bouton "Tester toutes les clés" → appelle `POST /api/validate-keys`
- Bouton "Sauvegarder" → `saveApiKeys()` + confirmation visuelle
- Note en bas : "Les clés sont stockées localement dans ton navigateur"

### Fonctionnement

- Au mount : `getApiKeys()` pour pré-remplir
- Input onChange : met à jour le state, reset le résultat de test pour cette clé
- Test : POST au backend avec les clés, affiche ✓ vert ou ✗ rouge par clé
- Save : `saveApiKeys()` + toast "Clés sauvegardées"

### Routing

Ajouter `<Route path="/settings" element={<Settings />} />` dans App.jsx (ou le router existant).

---

## 3. GUARD — src/hooks/useApiKeyGuard.js

Hook React qui vérifie les clés avant toute opération de recréation.

### API du hook

```js
const { guardAndGetKeys, goToSettings } = useApiKeyGuard({ onMissingKeys });
```

- `guardAndGetKeys()` : appelle `checkMissingKeys()`. Si valide → retourne `buildApiKeysPayload()`. Si manquantes → appelle `onMissingKeys(missing)` et retourne `null`.
- `goToSettings()` : `navigate('/settings')`

### Dépendances

- `react-router-dom` (useNavigate)
- `../utils/api-keys`

---

## 4. TOAST — src/components/MissingKeysToast.jsx

Composant affiché quand le guard détecte des clés manquantes.

### Props

- `missing` : Array<{ key, label, helpUrl }>
- `onClose` : () => void

### Design

- Position fixed bottom-right, z-50, animate-fade-in-up
- Fond blanc, border rouge, shadow-xl
- Header : icône 🔑 + "Clés API manquantes" + bouton fermer ×
- Liste des clés manquantes avec ✗ rouge
- Bouton CTA pleine largeur : "Configurer mes clés API →" → navigate('/settings') + onClose

---

## 5. BACKEND — Route POST /api/validate-keys

À brancher dans server.js existant.

### Body attendu

```json
{
  "api_keys": {
    "kie": "...",
    "cloudinary_cloud_name": "...",
    "cloudinary_api_key": "...",
    "cloudinary_api_secret": "...",
    "fal": "..."
  }
}
```

Note : le frontend envoie les clés à plat (pas le format buildApiKeysPayload) pour que le backend puisse tester chaque clé individuellement.

### Logique de validation

Pour chaque service, faire un appel de test léger :

- **KIE.ai** : `GET https://api.kie.ai/v1/user/info` avec header `Authorization: Bearer {key}`. OK si status 200. ⚠️ Vérifier l'endpoint exact dans la doc KIE.ai, ajuster si besoin.
- **Cloudinary** : `GET https://api.cloudinary.com/v1_1/{cloud_name}/usage` avec Basic auth `api_key:api_secret`. OK si status 200. Les 3 clés Cloudinary ont le même résultat (c'est un seul appel).
- **fal.ai** : `GET https://rest.fal.ai/tokens/current` avec header `Authorization: Key {key}`. OK si status 200. ⚠️ Vérifier l'endpoint exact dans la doc fal.ai, ajuster si besoin.

### Réponse

```json
{
  "results": {
    "kie": "ok",
    "cloudinary_cloud_name": "ok",
    "cloudinary_api_key": "ok",
    "cloudinary_api_secret": "ok",
    "fal": "error"
  }
}
```

Valeurs possibles : `"ok"` ou `"error"`.

### Gestion d'erreurs

- Si une clé est vide/absente → `"error"` sans appel réseau
- Si l'appel réseau échoue (timeout, DNS) → `"error"`
- Chaque test est indépendant : un échec n'empêche pas les autres

---

## 6. INTÉGRATION DANS LE PROJET

### Fichiers à créer
- `src/utils/api-keys.js`
- `src/pages/Settings.jsx`
- `src/hooks/useApiKeyGuard.js` (créer le dossier hooks si besoin)
- `src/components/MissingKeysToast.jsx`

### Fichiers à modifier
- **App.jsx** (ou router) : ajouter route `/settings`
- **server.js** : ajouter `POST /api/validate-keys`
- **Navigation** (si header/nav existant) : ajouter un lien vers /settings (icône ⚙️)

### Ne PAS modifier
- Les composants report existants
- Le pipeline V4
- Le design system (utiliser les tokens existants)

---

## 7. TEST RAPIDE

Après implémentation :
1. Aller sur /settings → les champs doivent être vides
2. Remplir une clé, sauvegarder, recharger la page → la clé doit persister
3. Cliquer "Tester toutes les clés" → doit afficher ✓ ou ✗ par clé
4. Depuis un futur bouton "Recréer" : appeler `guardAndGetKeys()` sans clés configurées → le MissingKeysToast doit apparaître avec le lien vers /settings
