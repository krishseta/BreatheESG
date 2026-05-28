import { Outlet, NavLink } from 'react-router-dom'
import { LayoutDashboard, UploadCloud, FileCheck2, Database, LogOut } from 'lucide-react'
import { cn } from '../lib/utils'
import { useAuth } from '../lib/AuthContext'

export default function Layout() {
  const { user, logout } = useAuth()
  const navItems = [
    { name: 'DASHBOARD', to: '/dashboard', icon: LayoutDashboard },
    { name: 'UPLOAD DATA', to: '/upload', icon: UploadCloud },
    { name: 'REVIEW QUEUE', to: '/review', icon: FileCheck2 },
  ]

  return (
    <div className="h-dvh w-dvw bg-zinc-950 text-zinc-300 flex overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-zinc-950 border-r border-zinc-800 flex flex-col z-20 shrink-0">
        <div className="h-20 border-b border-zinc-800 flex items-center px-6">
          <div className="flex items-center gap-3">
            <Database className="w-5 h-5 text-zinc-100" />
            <span className="text-lg font-bold font-display tracking-widest text-zinc-100 uppercase">
              Breathe ESG
            </span>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.to}
              className={({ isActive }) => cn(
                "flex items-center gap-3 px-4 py-3 text-sm font-medium tracking-wider rounded-sm transition-colors border border-transparent",
                isActive 
                  ? "bg-zinc-900 text-zinc-100 border-zinc-800" 
                  : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900/50"
              )}
            >
              <item.icon className="w-4 h-4" />
              <span>{item.name}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-zinc-800">
          <div className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-sm border border-zinc-800">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="w-8 h-8 rounded-sm bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 text-xs font-bold shrink-0 mono-data">
                {user?.username?.substring(0, 2).toUpperCase() || 'AD'}
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-zinc-200 truncate">{user?.username || 'Admin User'}</p>
                <p className="text-[10px] text-zinc-500 uppercase tracking-wider truncate">{user?.email || 'Acme Corp'}</p>
              </div>
            </div>
            <button onClick={logout} title="Logout" className="p-2 text-zinc-500 hover:text-orange-500 hover:bg-orange-500/10 rounded-sm transition-colors shrink-0">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 bg-zinc-950 relative">
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

