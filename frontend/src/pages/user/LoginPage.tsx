// ============================================================
// LoginPage — Halaman login user (mobile-first)
// ============================================================

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { login } from '../../lib/api';
import { setToken } from '../../lib/auth';
import { getUserRole } from '../../lib/auth';
import { getErrorMessage } from '../../lib/api';
import clsx from 'clsx';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  function validate() {
    const errs: { email?: string; password?: string } = {};
    if (!email) errs.email = 'Email wajib diisi.';
    else if (!/\S+@\S+\.\S+/.test(email)) errs.email = 'Format email tidak valid.';
    if (!password) errs.password = 'Kata sandi wajib diisi.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError('');
    try {
      const res = await login(email, password);
      setToken(res.access_token);
      const role = getUserRole();
      navigate(role === 'admin' ? '/admin/dashboard' : '/upload', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-coral-bg flex flex-col items-center justify-start pb-10">
      <div className="w-full max-w-[430px] flex flex-col min-h-screen">
        {/* Top badge */}
        <div className="bg-coral-primary text-white text-center py-2 px-4">
          <p className="text-xs font-semibold tracking-wider">
            🌊 MODE LAPANGAN SANGSIT • Siap Catat Data
          </p>
        </div>

        <div className="flex-1 px-5 pt-8 pb-6 flex flex-col">
          {/* Logo + judul */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-coral-primary flex items-center justify-center mb-3 shadow-card">
              <svg width="32" height="32" viewBox="0 0 52 52" fill="none">
                <path d="M26 4 C26 4 14 18 14 28 C14 35.7 19.4 42 26 42 C32.6 42 38 35.7 38 28 C38 18 26 4 26 4Z" fill="white" fillOpacity="0.95" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-gray-900">Masuk Akun</h1>
            <p className="text-xs text-gray-500 text-center mt-1 leading-relaxed">
              Coral BHD Desa Sangsit •{' '}
              <span className="text-coral-primary font-medium">Gotong royong jaga karang pesisir kita</span>
            </p>
          </div>

          {/* Banner */}
          <div className="relative rounded-2xl overflow-hidden mb-6 h-32 bg-gradient-to-br from-[#0B6E8A] via-[#0d7fa0] to-[#1bafc8] flex items-end">
            <div className="absolute inset-0 opacity-20"
              style={{
                backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
              }}
            />
            <div className="relative z-10 p-4">
              <p className="text-white/80 text-xs font-semibold tracking-wide">
                📸 POKMASWAS & PEMANTAU TERUMBU BULELENG
              </p>
              <p className="text-white/60 text-[10px] mt-0.5">
                Laut Desa Sangsit, Kec. Sawan
              </p>
            </div>
            {/* Wave decoration */}
            <div className="absolute right-4 top-4 w-20 h-20 rounded-full bg-white/10" />
            <div className="absolute right-10 top-8 w-10 h-10 rounded-full bg-white/10" />
          </div>

          {/* Error alert */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3 mb-4 animate-fade-in" role="alert">
              ⚠️ {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setFieldErrors((p) => ({ ...p, email: '' })); }}
                placeholder="contoh: pokmwas@sangsit.id"
                className={clsx('input-field', fieldErrors.email && 'input-error')}
                aria-describedby={fieldErrors.email ? 'email-error' : 'email-hint'}
                aria-invalid={!!fieldErrors.email}
              />
              {fieldErrors.email ? (
                <p id="email-error" className="text-red-500 text-xs mt-1">{fieldErrors.email}</p>
              ) : (
                <p id="email-hint" className="text-gray-400 text-xs mt-1">
                  Gunakan email yang terdaftar pada kelompok nelayan / pemantau
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label htmlFor="password" className="block text-sm font-semibold text-gray-700">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  className="text-xs text-coral-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-primary rounded"
                  tabIndex={-1}
                >
                  Lupa Sandi?
                </button>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setFieldErrors((p) => ({ ...p, password: '' })); }}
                  placeholder="Kata sandi Anda"
                  className={clsx('input-field pr-11', fieldErrors.password && 'input-error')}
                  aria-invalid={!!fieldErrors.password}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-primary rounded p-0.5"
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="text-red-500 text-xs mt-1">{fieldErrors.password}</p>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 mt-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Memproses...
                </>
              ) : (
                <>
                  <LogIn size={18} />
                  Masuk →
                </>
              )}
            </button>
          </form>

          {/* Register link */}
          <p className="text-center text-sm text-gray-500 mt-5">
            Belum punya akun?{' '}
            <Link to="/register" className="text-coral-primary font-semibold hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-primary rounded">
              Daftar
            </Link>
          </p>

          {/* Admin link */}
          <p className="text-center text-xs text-gray-400 mt-2">
            Admin desa?{' '}
            <Link to="/admin/login" className="text-gray-500 hover:underline">
              Masuk Admin
            </Link>
          </p>
        </div>

        {/* Bottom badge */}
        <div className="bg-gray-100 text-gray-500 text-center py-3 px-4 mt-auto">
          <p className="text-[10px] font-medium tracking-wide leading-relaxed">
            INISIATIF SWAKELOLA MASYARAKAT BAHARI DESA SANGSIT
            <br />KEC. SAWAN, BULELENG
          </p>
        </div>
      </div>
    </div>
  );
}
