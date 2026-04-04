import { NavLink, useNavigate } from 'react-router-dom'
import { Radar, Video, Copy, Send, Settings } from 'lucide-react'

const navItems = [
  { to: '/radar', label: 'Radar', icon: Radar },
  { to: '/videos', label: 'Vidéos', icon: Video },
  { to: '/clone', label: 'Clone', icon: Copy },
  { to: '/publication', label: 'Publication', icon: Send },
]

export default function Sidebar() {
  const navigate = useNavigate()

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

      {/* Crédits Apify (placeholder) */}
      <div className="px-4 pb-3">
        <div className="bg-white/10 rounded-lg px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-white/60 font-body">Crédits restants</span>
            <span className="text-sm text-white font-body font-medium">$4.50</span>
          </div>
          <div className="mt-2 h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-primary rounded-full" style={{ width: '45%' }} />
          </div>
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
