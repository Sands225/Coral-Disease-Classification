import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Droplet, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react'
import { getMe, login } from '../../lib/api'
import { setToken } from '../../lib/auth'
import ThemeToggle from '../../components/ThemeToggle'

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const res = await login(email, password)
      setToken(res.access_token)
      const me = await getMe()
      if (me.role !== 'admin') {
        setError('Akun ini bukan Administrator. Gunakan halaman masuk pemantau.')
        return
      }
      navigate('/admin/dashboard')
    } catch {
      setError('Email atau kata sandi admin tidak valid.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-coral-primary via-[#0A627C] to-coral-primary-dark flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="relative w-full sm:max-w-[500px] bg-white rounded-3xl shadow-2xl p-5 sm:p-8">
        <div className="absolute top-4 right-4 sm:top-5 sm:right-5">
          <ThemeToggle />
        </div>
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 text-coral-primary flex items-center justify-center mb-3">
            <Droplet className="w-6 h-6" />
          </div>
          <div className="text-lg font-extrabold text-coral-primary">CoralLens</div>
          <span className="mt-1 inline-block text-[11px] font-bold tracking-wider uppercase bg-sky-50 text-coral-primary px-3 py-1 rounded-full">
            Portal Administrator
          </span>
          <h1 className="text-2xl font-extrabold text-slate-800 mt-4">Masuk Admin</h1>
          <p className="text-xs text-slate-500 mt-1">
            Sistem Pemantauan Kesehatan Terumbu Karang
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@corallens.id"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-coral-primary"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700">Kata Sandi</label>
              <Link
                to="/admin/forgot-password"
                className="text-xs text-coral-primary hover:underline"
              >
                Lupa kata sandi?
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-coral-primary"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-coral-primary hover:bg-coral-primary-dark text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition disabled:opacity-60"
          >
            {loading ? 'Memproses...' : 'Masuk'} <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link
            to="/login"
            className="text-xs font-semibold text-coral-primary hover:underline"
          >
            Masuk sebagai Pengguna / Pemantau →
          </Link>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-400">
          <ShieldCheck className="w-4 h-4 text-coral-primary" />
          Akses Terproteksi • Portal Administrator
        </div>
      </div>

      <p className="text-xs text-white/75 mt-5">
        CoralLens — Portal Manajemen Data &amp; Verifikasi
      </p>
    </div>
  )
}
