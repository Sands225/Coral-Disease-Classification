import { Link, useLocation } from 'react-router-dom'
import { Droplet, LogOut, User as UserIcon } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import ThemeToggle from './ThemeToggle'

const LAST_DETAIL_KEY = 'coral_bhd_last_admin_detail_id'

export function setLastAdminDetailId(id: string | number) {
  sessionStorage.setItem(LAST_DETAIL_KEY, String(id))
}

export function clearLastAdminDetailId() {
  sessionStorage.removeItem(LAST_DETAIL_KEY)
}

export function getLastAdminDetailId(): string | null {
  return sessionStorage.getItem(LAST_DETAIL_KEY)
}

interface AdminNavbarProps {
  detailId?: string
}

export default function AdminNavbar({ detailId }: AdminNavbarProps) {
  const { user, logoutAdmin } = useAuth()
  const location = useLocation()
  const isDetailPage = location.pathname.startsWith('/admin/detail/')
  const isUsersPage = location.pathname.startsWith('/admin/users')
  const targetDetailId = detailId || getLastAdminDetailId()

  return (
    <nav className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 sticky top-0 z-20 print:hidden">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-4 md:gap-6 min-w-0">
          <Link to="/admin/dashboard" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 rounded-xl bg-coral-primary text-white flex items-center justify-center group-hover:bg-coral-primary-dark transition">
              <Droplet className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-800 leading-tight group-hover:text-coral-primary transition">
                CoralLens
              </div>
              <div className="text-[11px] text-slate-500">Portal Admin</div>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-1.5 ml-4">
            <Link
              to="/admin/dashboard"
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${!isDetailPage && !isUsersPage
                  ? 'bg-sky-50 text-coral-primary'
                  : 'text-slate-600 hover:bg-slate-100'
                }`}
            >
              Ringkasan
            </Link>
            {targetDetailId && (
              <Link
                to={`/admin/detail/${targetDetailId}`}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${isDetailPage
                    ? 'bg-sky-50 text-coral-primary'
                    : 'text-slate-600 hover:bg-slate-100'
                  }`}
              >
                Detail
              </Link>
            )}
            <Link
              to="/admin/users"
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${isUsersPage
                  ? 'bg-sky-50 text-coral-primary'
                  : 'text-slate-600 hover:bg-slate-100'
                }`}
            >
              Kelola User
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <ThemeToggle />
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-coral-primary text-white flex items-center justify-center shrink-0">
              <UserIcon className="w-4 h-4" />
            </div>
            <div className="hidden sm:block leading-tight">
              <div className="text-xs font-bold text-slate-800">
                {user?.full_name || 'Administrator'}
              </div>
              <div className="text-[11px] text-slate-500">
                {user?.role === 'admin' ? 'Administrator' : 'Pemantau'}
              </div>
            </div>
          </div>
          <button
            onClick={logoutAdmin}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Keluar
          </button>
        </div>
      </div>

      {/* Mobile navigation bar */}
      <div className="flex md:hidden items-center gap-1.5 pt-2.5 mt-2.5 border-t border-slate-100 overflow-x-auto max-w-7xl mx-auto">
        <Link
          to="/admin/dashboard"
          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${!isDetailPage && !isUsersPage
              ? 'bg-sky-50 text-coral-primary'
              : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          Ringkasan
        </Link>
        {targetDetailId && (
          <Link
            to={`/admin/detail/${targetDetailId}`}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${isDetailPage
                ? 'bg-sky-50 text-coral-primary'
                : 'text-slate-600 hover:bg-slate-100'
              }`}
          >
            Detail
          </Link>
        )}
        <Link
          to="/admin/users"
          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${isUsersPage
              ? 'bg-sky-50 text-coral-primary'
              : 'text-slate-600 hover:bg-slate-100'
            }`}
        >
          Kelola User
        </Link>
      </div>
    </nav>
  )
}
