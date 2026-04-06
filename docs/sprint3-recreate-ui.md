# Sprint 3 — Interface Recréation (onglet Prompts de Recréation)
# Spec pour implémentation Claude Code
# Date : 6 avril 2026
# Pré-requis : sprint3-settings-guard.md + sprint3-recreate-pipeline.md implémentés

---

## OBJECTIF

Ajouter un panneau "Recréer cette vidéo" dans l'onglet Prompts de Recréation de la page Analysis. L'utilisateur sélectionne ses clips, son mode, son modèle, et lance la recréation. Un stepper SSE affiche la progression en temps réel. Les résultats (clips générés + vidéo finale) s'affichent en bas.

---

## 1. COMPOSANT — RecreatePanel.jsx

Emplacement : `src/components/report/RecreatePanel.jsx`

### Props

```js
{
  videoAnalysisId: string,  // UUID de l'analyse en cours
  clips: Array,             // cloning.clips depuis l'analyse normalisée
}
```

### Structure du composant

Le panneau se place EN HAUT de l'onglet Prompts de Recréation, avant le ClonePromptsPanel existant.

```
┌─────────────────────────────────────────────────────┐
│  🎬 Recréer cette vidéo                             │
│                                                      │
│  Mode :  [● Fidèle] [○ Intelligente]                │
│                                                      │
│  Modèle : [▼ Seedance 1.5]                          │
│                                                      │
│  Clips à recréer :                                   │
│  [✓] Clip 1 — 0:00→0:05 "description courte..."    │
│  [✓] Clip 2 — 0:05→0:10 "description courte..."    │
│  [ ] Clip 3 — 0:10→0:18 "description courte..."    │
│  [Tout sélectionner / Tout désélectionner]           │
│                                                      │
│  [🚀 Lancer la recréation]                           │
│                                                      │
│  ─── Stepper SSE (visible pendant/après) ───         │
│  ✅ Validation des clés API                          │
│  ✅ Chargement de l'analyse                          │
│  🔄 Extraction frames (2/3)                          │
│  ⏳ Génération clips                                 │
│  ○  Assemblage                                       │
│  ○  Sauvegarde                                       │
│                                                      │
│  ─── Résultats (après completion) ───                │
│  [▶ Clip 1]  [▶ Clip 2]  [📥 Vidéo finale]         │
└─────────────────────────────────────────────────────┘
```

---

## 2. ÉTAT LOCAL (useState)

```js
const [mode, setMode] = useState('faithful');           // 'faithful' | 'smart'
const [model, setModel] = useState('seedance_1.5');     // select parmi les 4
const [selectedClips, setSelectedClips] = useState([]);  // indices cochés
const [isRunning, setIsRunning] = useState(false);
const [steps, setSteps] = useState([]);                  // événements SSE reçus
const [currentStep, setCurrentStep] = useState(null);
const [result, setResult] = useState(null);              // { job_id, final_video_url, clips_urls }
const [error, setError] = useState(null);
const [missingKeys, setMissingKeys] = useState(null);    // pour MissingKeysToast
```

---

## 3. SÉLECTION DU MODÈLE

Dropdown ou radio group avec les 4 modèles :

```js
const MODELS = [
  { value: 'seedance_1.5', label: 'Seedance 1.5' },
  { value: 'seedance_2.0', label: 'Seedance 2.0' },
  { value: 'kling_3.0', label: 'Kling 3.0' },
  { value: 'grok_imagine', label: 'Grok Imagine' },
];
```

---

## 4. SÉLECTION DES CLIPS

Afficher chaque clip comme une checkbox avec :
- Index (Clip 1, Clip 2...)
- Timecode : `start_time_sec` → `end_time_sec` (formater en MM:SS)
- Description courte : les 60 premiers caractères de `main_prompt` ou `description`
- Durée : `duration_sec`s

Boutons utilitaires :
- "Tout sélectionner" → sélectionne tous les indices
- "Tout désélectionner" → vide la sélection

Au mount, tous les clips sont sélectionnés par défaut.

---

## 5. GUARD AVANT LANCEMENT

Au clic sur "Lancer la recréation" :

```js
import { useApiKeyGuard } from '../../hooks/useApiKeyGuard';

const { guardAndGetKeys } = useApiKeyGuard({
  onMissingKeys: (missing) => setMissingKeys(missing)
});

const handleLaunch = () => {
  if (selectedClips.length === 0) return; // bouton disabled si rien sélectionné

  const apiKeys = guardAndGetKeys();
  if (!apiKeys) return; // toast clés manquantes affiché par le guard

  startRecreation(apiKeys);
};
```

---

## 6. CONNEXION SSE

```js
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

const startRecreation = async (apiKeys) => {
  setIsRunning(true);
  setSteps([]);
  setResult(null);
  setError(null);

  try {
    const response = await fetch(`${API_BASE}/api/recreate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
      },
      body: JSON.stringify({
        video_analysis_id: videoAnalysisId,
        mode,
        model,
        clips: selectedClips,
        api_keys: apiKeys,
      }),
    });

    // Vérifier si c'est du JSON (erreur de validation) ou du SSE
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
      const data = await response.json();
      setError(data.error || 'Erreur inconnue');
      setIsRunning(false);
      return;
    }

    // Lire le flux SSE
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // garder le dernier fragment incomplet

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const event = JSON.parse(line.slice(6));
            setSteps((prev) => [...prev, event]);
            setCurrentStep(event);

            if (event.status === 'done' && event.final_video_url) {
              setResult({
                job_id: event.job_id,
                final_video_url: event.final_video_url,
                clips_urls: event.clips_urls || [],
              });
            }

            if (event.status === 'error') {
              setError(event.error || 'Erreur pendant la recréation');
            }
          } catch {
            // ligne SSE malformée, ignorer
          }
        }
      }
    }
  } catch (err) {
    setError(`Connexion perdue : ${err.message}`);
  }

  setIsRunning(false);
};
```

---

## 7. STEPPER VISUEL

Composant interne ou inline qui affiche la liste des étapes SSE reçues.

Pour chaque étape :
- `status === 'done'` → ✅ vert + label
- `status === 'running'` → 🔄 spinner animé (ou icône pulse) + label
- `status === 'error'` → ❌ rouge + label + message d'erreur
- Étapes futures (pas encore reçues) → ○ gris + label

Utiliser les animations existantes : `animate-fade-in-up` pour l'apparition de chaque nouvelle étape, `animate-pulse` pour l'étape en cours.

---

## 8. AFFICHAGE DES RÉSULTATS

Après `status === 'done'` :

### Clips individuels
Pour chaque URL dans `clips_urls` :
- Vignette vidéo avec `<video>` en poster mode ou autoplay muted loop
- Bouton "Télécharger" (lien direct vers l'URL)

### Vidéo finale (si assemblage)
- Player vidéo `<video controls>` avec l'URL finale
- Bouton "Télécharger la vidéo finale"

### Design
- Cartes `bg-rp-secondary rounded-xl shadow-rp` pour chaque clip
- Grille responsive : 2 colonnes sur desktop, 1 sur mobile
- Vidéo finale en pleine largeur avec bordure accent

---

## 9. INTÉGRATION DANS LA PAGE ANALYSIS

### Dans l'onglet Prompts de Recréation (onglet 3)

Importer et placer RecreatePanel AVANT ClonePromptsPanel :

```jsx
{activeTab === 'prompts' && (
  <>
    <RecreatePanel
      videoAnalysisId={analysis.id}
      clips={cloning?.clips || []}
    />
    <ClonePromptsPanel ... />
  </>
)}
```

### MissingKeysToast

Ajouter le MissingKeysToast au niveau de la page Analysis (ou du layout) :

```jsx
{missingKeys && (
  <MissingKeysToast
    missing={missingKeys}
    onClose={() => setMissingKeys(null)}
  />
)}
```

Note : le state `missingKeys` doit être remonté au niveau Analysis si le toast est rendu là, ou le RecreatePanel peut rendre le toast lui-même en position fixed.

Choix recommandé : le RecreatePanel rend le MissingKeysToast lui-même (auto-contenu, pas besoin de remonter le state).

---

## 10. DESIGN

- Utiliser les tokens existants : `bg-rp-*`, `text-rp-*`, `border-rp-*`, `shadow-rp`, `font-rp`, `font-rp-mono`
- Accent orange `bg-rp-accent` pour le bouton principal et les éléments actifs
- Radio buttons mode : style pill/toggle, l'option active en `bg-rp-accent text-white`, l'inactive en `bg-rp-primary text-rp-secondary border`
- Select modèle : style cohérent avec les autres inputs du projet
- Checkboxes clips : style custom avec `accent-rp-accent` ou checkbox Tailwind
- Le bouton "Lancer" est disabled (opacity-50 + cursor-not-allowed) si aucun clip sélectionné ou si `isRunning`
- Pendant l'exécution, le panneau de config (mode/modèle/clips) est `opacity-50 pointer-events-none`

---

## 11. FICHIERS À CRÉER / MODIFIER

### Créer
- `src/components/report/RecreatePanel.jsx`

### Modifier
- `src/pages/Analysis.jsx` : importer RecreatePanel et le placer dans l'onglet prompts, avant ClonePromptsPanel

### Ne PAS modifier
- ClonePromptsPanel (il reste en dessous, inchangé)
- Les autres onglets
- server.js (déjà fait)
- Le pipeline V4

---

## 12. TEST

1. Aller sur une analyse existante → onglet Prompts de Recréation
2. Le RecreatePanel doit apparaître en haut avec les clips listés (tous cochés par défaut)
3. Changer de mode, de modèle → le state doit refléter
4. Décocher tout → le bouton "Lancer" doit être disabled
5. Cliquer "Lancer" sans clés API configurées → MissingKeysToast avec lien vers /settings
6. Avec clés configurées → le stepper SSE doit s'afficher et progresser
7. En cas d'erreur KIE.ai (clé invalide) → le stepper doit s'arrêter à l'étape en erreur avec le message
8. Après succès → les vidéos générées s'affichent en bas avec player et download
