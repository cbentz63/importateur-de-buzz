import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'

export default function Layout() {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="ml-[240px] min-h-screen">
        <div className="p-8">
          <Outlet />
        </div>
        <footer className="px-8 py-4 text-center">
          <p className="text-xs text-on-surface-variant/50 font-body">
            NANAKIA — IMPORTATEUR DE BUZZ v{__APP_VERSION__}
          </p>
        </footer>
      </main>
    </div>
  )
}
