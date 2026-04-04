import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout'
import Onboarding from './pages/Onboarding'
import Radar from './pages/Radar'
import Videos from './pages/Videos'
import Clone from './pages/Clone'
import Publication from './pages/Publication'
import Settings from './pages/Settings'
import Hub from './pages/Hub'
import Analysis from './pages/Analysis'
import CloneProgress from './pages/CloneProgress'
import CloneResult from './pages/CloneResult'
import { hasSupabaseCredentials } from './lib/supabase'

function DefaultRedirect() {
  // Si Supabase est configuré dans localStorage, aller au Radar
  // Sinon, aller à l'onboarding
  const destination = hasSupabaseCredentials() ? '/radar' : '/onboarding'
  return <Navigate to={destination} replace />
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Onboarding — plein écran, pas de sidebar */}
        <Route path="/onboarding" element={<Onboarding />} />

        {/* App — avec sidebar */}
        <Route element={<Layout />}>
          <Route path="/radar" element={<Radar />} />
          <Route path="/videos" element={<Videos />} />
          <Route path="/analysis" element={<Analysis />} />
          <Route path="/clone" element={<Clone />} />
          <Route path="/clone/progress" element={<CloneProgress />} />
          <Route path="/clone/result" element={<CloneResult />} />
          <Route path="/publication" element={<Publication />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/hub" element={<Hub />} />
        </Route>

        {/* Redirection intelligente */}
        <Route path="*" element={<DefaultRedirect />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
