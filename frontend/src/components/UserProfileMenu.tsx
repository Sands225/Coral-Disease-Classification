import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LayoutDashboard, LogOut, Mail, Shield, User } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

export default function UserProfileMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Profil Pengguna"
        aria-expanded={open}
        className="w-9 h-9 rounded-full bg-coral-primary hover:bg-coral-primary-dark text-white flex items-center justify-center shadow-sm transition"
      >
        <User className="w-4 h-4" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-white shadow-xl border border-slate-100 p-3.5 z-50">
          <div className="pb-3 border-b border-slate-100">
            <div className="text-sm font-bold text-slate-800 truncate">
              {user?.full_name || 'Pemantau'}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 truncate">
              <Mail className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{user?.email || '-'}</span>
            </div>
            <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-50 text-coral-primary text-[11px] font-semibold">
              <Shield className="w-3 h-3" />
              {user?.role === 'admin' ? 'Admin Pokmaswas' : 'Pemantau Lapangan'}
            </div>
          </div>

          <div className="pt-2 space-y-1">
            {user?.role === 'admin' && (
              <Link
                to="/admin/dashboard"
                onClick={() => setOpen(false)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
              >
                <LayoutDashboard className="w-4 h-4 text-coral-primary" />
                Dashboard Admin
              </Link>
            )}
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition"
            >
              <LogOut className="w-4 h-4" />
              Keluar dari Akun
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
