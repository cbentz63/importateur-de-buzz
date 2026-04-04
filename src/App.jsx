import { BrowserRouter, Routes, Route } from 'react-router-dom'

// Claude Code : commence par le Slice 1 — Fondations
// Voir docs/IDB_MEGA_PROMPT_CLAUDE_CODE.md pour le brief complet
// Voir CLAUDE.md pour le résumé du contexte

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen bg-surface-container-low">
        {/* TODO: Slice 1 — Onboarding + Layout + Settings */}
        <div className="flex items-center justify-center min-h-screen">
          <div className="bg-surface-container-lowest rounded-xl p-12 shadow-ambient max-w-2xl">
            <h1 className="font-headline font-black text-4xl text-on-surface tracking-tighter">
              Importateur de Buzz
            </h1>
            <p className="mt-4 font-body text-on-surface-variant">
              Projet prêt. Lance Claude Code pour commencer le Slice 1.
            </p>
          </div>
        </div>
      </div>
    </BrowserRouter>
  )
}

export default App
