import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Droplet, Eye, EyeOff, Lock } from 'lucide-react'
import { getErrorMessage, resetPassword } from '../../lib/api'

interface ResetPasswordPageProps {
  isAdmin?: boolean
}

export default function ResetPasswordPage({ isAdmin = false }: ResetPasswordPageProps) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') || ''
  const email = searchParams.get('email') || ''

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const loginPath = isAdmin ? '/admin/login' : '/login'
  const forgotPath = isAdmin ? '/admin/forgot-password' : '/forgot-password'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (!token) {
      setError('Token reset tidak ditemukan. Silakan ulangi dari halaman Lupa Kata Sandi.')
      return
    }
    if (newPassword.length < 8) {
      setError('Kata sandi baru minimal 8 karakter.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.')
      return
    }

    setLoading(true)
    try {
      await resetPassword(token, newPassword)
      setSuccess(true)
      setTimeout(() => navigate(loginPath, { replace: true }), 1500)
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
          to={forgotPath}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-coral-primary mb-5"
        >
          <ArrowLeft className="w-4 h-4" /> Ganti Email
        </Link>

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 text-coral-primary flex items-center justify-center mb-3">
            <Droplet className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-800">Reset Kata Sandi</h1>
          {email && (
            <p className="text-xs text-slate-500 mt-1">
              Akun: <span className="font-semibold text-slate-700">{email}</span>
            </p>
          )}
        </div>

        {success ? (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <p className="text-sm font-bold text-emerald-800">Kata sandi berhasil diperbarui!</p>
            <p className="text-xs text-emerald-600">Mengalihkan ke halaman masuk...</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="new-pass" className="block text-xs font-bold text-slate-700 mb-1.5">
                Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="new-pass"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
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

            <div>
              <label htmlFor="confirm-pass" className="block text-xs font-bold text-slate-700 mb-1.5">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="confirm-pass"
                  type={showConfirm ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-coral-primary"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
              className="w-full py-3 rounded-xl bg-coral-primary hover:bg-coral-primary-dark text-white font-bold text-sm shadow-md transition disabled:opacity-60"
            >
              {loading ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
