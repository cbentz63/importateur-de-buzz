import { useState, useEffect } from 'react'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { Radar, Video, Copy, Send, Settings } from 'lucide-react'
import { hasApifyToken, fetchApifyUsage } from '../utils/apify'

const navItems = [
  { to: '/radar', label: 'Radar', icon: Radar },
  { to: '/videos', label: 'Vidéos', icon: Video },
  { to: '/clone', label: 'Clone', icon: Copy },
  { to: '/publication', label: 'Publication', icon: Send },
]

export default function Sidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const [usage, setUsage] = useState({ planAmount: null, usageAmount: null, usagePercent: null, error: null })
  const [loading, setLoading] = useState(false)

  const loadUsage = async () => {
    if (!hasApifyToken()) {
      setUsage({ planAmount: null, usageAmount: null, usagePercent: null, error: 'no_token' })
      return
    }
    setLoading(true)
    const result = await fetchApifyUsage()
    setUsage(result)
    setLoading(false)
  }

  // Charger au montage et à chaque changement de page (rafraîchit après un scan)
  useEffect(() => {
    loadUsage()
  }, [location.pathname])

  const barColor = () => {
    if (usage.usagePercent === null) return 'bg-white/30'
    if (usage.usagePercent > 80) return 'bg-red-400'
    if (usage.usagePercent > 50) return 'bg-orange-400'
    return 'bg-green-400'
  }

  const renderUsage = () => {
    if (usage.error === 'no_token') {
      return (
        <span className="text-xs text-white/30 font-body">Non configuré</span>
      )
    }
    if (usage.error || (usage.usageAmount === null && usage.planAmount === null)) {
      return (
        <span className="text-sm text-white/50 font-body">—</span>
      )
    }
    if (usage.planAmount !== null && usage.usageAmount !== null) {
      return (
        <span className="text-sm text-white font-body font-medium">
          ${typeof usage.usageAmount === 'number' ? usage.usageAmount.toFixed(2) : usage.usageAmount} / ${typeof usage.planAmount === 'number' ? usage.planAmount.toFixed(0) : usage.planAmount}
        </span>
      )
    }
    if (usage.usageAmount !== null) {
      return (
        <span className="text-sm text-white font-body font-medium">
          ${typeof usage.usageAmount === 'number' ? usage.usageAmount.toFixed(2) : usage.usageAmount}
        </span>
      )
    }
    return <span className="text-sm text-white/50 font-body">—</span>
  }

  return (
    <aside className="fixed left-0 top-0 bottom-0 w-[240px] bg-sidebar flex flex-col z-50">
      {/* Logo */}
      <div
        className="px-6 pt-6 pb-2 cursor-pointer"
        onClick={() => navigate('/hub')}
      >
        <h1 className="font-headline font-black text-white text-lg tracking-tight">
          NANAKIA
        </h1>
        <p className="text-xs text-white/50 font-body mt-0.5">
          IMPORTATEUR DE BUZZ
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 mt-6 space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 rounded-lg font-body text-sm transition-colors ${
                isActive
                  ? 'bg-primary text-white font-medium'
                  : 'text-white/60 hover:text-white/90 hover:bg-white/5'
              }`
            }
          >
            <Icon size={20} strokeWidth={1.5} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Crédits Apify — vrai solde */}
      <div className="px-4 pb-3">
        <div className="bg-white/10 rounded-lg px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-white/60 font-body">
              {usage.error === 'no_token' ? 'Crédits Apify' : 'Utilisé ce mois'}
            </span>
            {renderUsage()}
          </div>
          {usage.usagePercent !== null && (
            <div className="mt-2 h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${barColor()}`}
                style={{ width: `${Math.min(usage.usagePercent, 100)}%` }}
              />
            </div>
          )}
          {usage.error === 'no_token' && (
            <p className="mt-1.5 text-[10px] text-white/30 font-body">
              Configurez Apify dans Settings
            </p>
          )}
        </div>
      </div>

      {/* Settings */}
      <div className="px-3 pb-6">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 px-4 py-2.5 rounded-lg font-body text-sm transition-colors ${
              isActive
                ? 'bg-primary text-white font-medium'
                : 'text-white/60 hover:text-white/90 hover:bg-white/5'
            }`
          }
        >
          <Settings size={20} strokeWidth={1.5} />
          Settings
        </NavLink>
      </div>
    </aside>
  )
}
