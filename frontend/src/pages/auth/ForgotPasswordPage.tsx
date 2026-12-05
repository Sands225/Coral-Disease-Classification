import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Droplet, Mail } from 'lucide-react'
import { forgotPassword, getErrorMessage } from '../../lib/api'

interface ForgotPasswordPageProps {
  isAdmin?: boolean
}

export default function ForgotPasswordPage({ isAdmin = false }: ForgotPasswordPageProps) {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const loginPath = isAdmin ? '/admin/login' : '/login'
  const resetBasePath = isAdmin ? '/admin/reset-password' : '/reset-password'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      setError('Masukkan alamat email yang valid.')
      return
    }
    setLoading(true)
    try {
      const res = await forgotPassword(email, isAdmin ? 'admin' : 'user')
      navigate(
        `${resetBasePath}?token=${encodeURIComponent(res.reset_token)}&email=${encodeURIComponent(email)}`
      )
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={
        isAdmin
          ? 'min-h-screen bg-gradient-to-br from-coral-primary via-[#0A627C] to-coral-primary-dark flex flex-col items-center justify-center p-4 sm:p-6'
          : 'min-h-screen bg-coral-bg flex flex-col items-center justify-center p-4 sm:p-6'
      }
    >
      <div
        className={
          isAdmin
            ? 'w-full sm:max-w-[500px] bg-white rounded-3xl shadow-2xl p-5 sm:p-8'
            : 'w-full sm:max-w-[500px] bg-white rounded-3xl shadow-md border border-slate-100 p-5 sm:p-8'
        }
      >
        <Link
          to={loginPath}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-coral-primary mb-5"
        >
          <ArrowLeft className="w-4 h-4" /> Kembali ke Masuk
        </Link>

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 text-coral-primary flex items-center justify-center mb-3">
            <Droplet className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-800">Lupa Kata Sandi</h1>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Masukkan alamat email terdaftar untuk melanjutkan ke halaman reset kata sandi.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="forgot-email" className="block text-xs font-bold text-slate-700 mb-1.5">
              Alamat Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isAdmin ? 'admin@corallens.id' : 'contoh: pemantau@corallens.id'}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-coral-primary"
              />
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
            {loading ? 'Memeriksa Email...' : 'Lanjutkan Reset Sandi'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  )
}
