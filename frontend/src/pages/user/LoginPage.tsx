// ============================================================
// LoginPage — Halaman login user (mobile-first)
// ============================================================

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Camera, Eye, EyeOff, LogIn, Waves } from 'lucide-react';
import { login } from '../../lib/api';
import { setToken } from '../../lib/auth';
import { getUserRole } from '../../lib/auth';
import { getErrorMessage } from '../../lib/api';
import ThemeToggle from '../../components/ThemeToggle';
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
    <div className="min-h-screen bg-coral-bg flex flex-col items-center justify-start md:justify-center md:py-10 md:px-6">
      <div className="w-full md:max-w-[540px] flex flex-col min-h-screen md:min-h-0 bg-white md:rounded-3xl md:shadow-xl md:border md:border-slate-100 md:overflow-hidden">
        {/* Top badge */}
        <div className="bg-coral-primary text-white text-center py-2.5 px-4">
          <p className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold tracking-wide">
            <Waves className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Sistem Analisis Kesehatan Terumbu Karang
          </p>
        </div>

        <div className="flex-1 px-4 sm:px-6 md:px-8 pt-6 md:pt-8 pb-6 flex flex-col relative">
          <div className="absolute top-4 right-4 sm:right-6">
            <ThemeToggle />
          </div>
          {/* Logo + judul */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-coral-primary flex items-center justify-center mb-3 shadow-card">
              <svg width="32" height="32" viewBox="0 0 52 52" fill="none">
                <path d="M26 4 C26 4 14 18 14 28 C14 35.7 19.4 42 26 42 C32.6 42 38 35.7 38 28 C38 18 26 4 26 4Z" fill="white" fillOpacity="0.95" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-gray-900">Masuk ke CoralLens</h1>
            <p className="text-xs text-gray-500 text-center mt-1.5 leading-relaxed max-w-sm">
              Akses ruang kerja untuk mendokumentasikan dan menganalisis kondisi terumbu karang.
            </p>
          </div>

          {/* Banner */}
          <div className="relative rounded-2xl overflow-hidden mb-6 h-36 sm:h-44 bg-[#0B6E8A] flex items-end shadow-sm">
            <img
              src="/images/coral-banner.jpg"
              alt="Terumbu Karang Bawah Air"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/25 to-transparent" />
            <div className="relative z-10 p-4">
              <p className="inline-flex items-center gap-1.5 text-white text-xs font-semibold tracking-wide drop-shadow-sm">
                <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Deteksi Berbasis Citra
              </p>
              <p className="text-white/85 text-[11px] mt-0.5">
                Klasifikasi otomatis kondisi sehat, memutih, dan mati
              </p>
            </div>
          </div>

          {/* Error alert */}
          {error && (
            <div
              className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl px-4 py-3 mb-4 animate-fade-in flex items-start gap-2"
              role="alert"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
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
                placeholder="contoh: pemantau@corallens.id"
                className={clsx('input-field', fieldErrors.email && 'input-error')}
                aria-describedby={fieldErrors.email ? 'email-error' : 'email-hint'}
                aria-invalid={!!fieldErrors.email}
              />
              {fieldErrors.email ? (
                <p id="email-error" className="text-red-500 text-xs mt-1">{fieldErrors.email}</p>
              ) : (
                <p id="email-hint" className="text-gray-400 text-xs mt-1">
                  Masukkan email yang terdaftar pada akun Anda.
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label htmlFor="password" className="block text-sm font-semibold text-gray-700">
                  Kata Sandi
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs text-coral-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-primary rounded"
                >
                  Lupa Sandi?
                </Link>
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
                  <span>Masuk</span>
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
            Administrator?{' '}
            <Link to="/admin/login" className="text-gray-500 hover:underline">
              Masuk Admin
            </Link>
          </p>
        </div>

        {/* Bottom badge */}
        <div className="bg-gray-100 text-gray-500 text-center py-3 px-4 mt-auto">
          <p className="text-[11px] font-medium text-gray-500">
            CoralLens — Klasifikasi Bleached, Healthy &amp; Dead
          </p>
        </div>
      </div>
    </div>
  );
}
