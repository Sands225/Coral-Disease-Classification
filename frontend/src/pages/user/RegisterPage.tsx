// ============================================================
// RegisterPage — Halaman daftar akun user (mobile-first)
// ============================================================

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, Eye, EyeOff, Info, ShieldCheck, UserPlus, Waves } from 'lucide-react';
import { register, login, getErrorMessage } from '../../lib/api';
import { setToken } from '../../lib/auth';
import ThemeToggle from '../../components/ThemeToggle';
import clsx from 'clsx';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    confirm_password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function setField(key: string, val: string) {
    setForm((p) => ({ ...p, [key]: val }));
    setFieldErrors((p) => ({ ...p, [key]: '' }));
  }

  function validate() {
    const errs: Record<string, string> = {};
    if (!form.full_name.trim()) errs.full_name = 'Nama lengkap wajib diisi.';
    if (!form.email) errs.email = 'Email wajib diisi.';
    else if (!/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Format email tidak valid.';
    if (!form.password) errs.password = 'Kata sandi wajib diisi.';
    else if (form.password.length < 8) errs.password = 'Kata sandi minimal 8 karakter.';
    if (!form.confirm_password) errs.confirm_password = 'Konfirmasi kata sandi wajib diisi.';
    else if (form.password !== form.confirm_password) errs.confirm_password = 'Kata sandi tidak cocok.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError('');
    try {
      await register({ full_name: form.full_name, email: form.email, password: form.password });
      // Auto login setelah daftar
      const tokenRes = await login(form.email, form.password);
      setToken(tokenRes.access_token);
      navigate('/upload', { replace: true });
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
        <div className="bg-coral-primary/90 text-white text-center py-2.5 px-4">
          <p className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold tracking-wide">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Registrasi Pengguna CoralLens
          </p>
        </div>

        <div className="flex-1 px-4 sm:px-6 md:px-8 pt-6 md:pt-8 pb-6 flex flex-col relative">
          <div className="absolute top-4 right-4 sm:right-6">
            <ThemeToggle />
          </div>
          {/* Logo + judul */}
          <div className="flex flex-col items-center mb-5">
            <div className="w-14 h-14 rounded-2xl bg-coral-primary flex items-center justify-center mb-3 shadow-card">
              <svg width="28" height="28" viewBox="0 0 52 52" fill="none">
                <path d="M26 4 C26 4 14 18 14 28 C14 35.7 19.4 42 26 42 C32.6 42 38 35.7 38 28 C38 18 26 4 26 4Z" fill="white" />
              </svg>
            </div>
            <h1 className="text-2xl font-extrabold text-gray-900">Buat Akun Baru</h1>
            <p className="text-xs text-gray-500 text-center mt-1.5 leading-relaxed px-4 max-w-sm">
              Daftarkan akun untuk mulai mendokumentasikan dan menganalisis kondisi terumbu karang.
            </p>
          </div>

          {/* Banner */}
          <div className="relative rounded-2xl overflow-hidden mb-5 h-32 sm:h-40 bg-[#0B6E8A] flex items-end shadow-sm">
            <img
              src="/images/coral-register-banner.jpg"
              alt="Ekosistem Terumbu Karang"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent" />
            <div className="relative z-10 p-4">
              <p className="inline-flex items-center gap-1.5 text-white text-xs font-semibold drop-shadow-sm">
                <Waves className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Dokumentasi &amp; Pemantauan Lapangan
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
            {/* Nama lengkap */}
            <div>
              <label htmlFor="full_name" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Nama Lengkap
              </label>
              <input
                id="full_name"
                type="text"
                autoComplete="name"
                value={form.full_name}
                onChange={(e) => setField('full_name', e.target.value)}
                placeholder="Nama lengkap Anda"
                className={clsx('input-field', fieldErrors.full_name && 'input-error')}
                aria-invalid={!!fieldErrors.full_name}
              />
              {fieldErrors.full_name && <p className="text-red-500 text-xs mt-1">{fieldErrors.full_name}</p>}
            </div>

            {/* Email */}
            <div>
              <label htmlFor="reg-email" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Email
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                placeholder="nama@corallens.id"
                className={clsx('input-field', fieldErrors.email && 'input-error')}
                aria-invalid={!!fieldErrors.email}
              />
              {fieldErrors.email && <p className="text-red-500 text-xs mt-1">{fieldErrors.email}</p>}
            </div>

            {/* Kata sandi */}
            <div>
              <label htmlFor="reg-password" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => setField('password', e.target.value)}
                  placeholder="Minimal 8 karakter"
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
              {fieldErrors.password && <p className="text-red-500 text-xs mt-1">{fieldErrors.password}</p>}
            </div>

            {/* Konfirmasi kata sandi */}
            <div>
              <label htmlFor="confirm-password" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Konfirmasi Kata Sandi
              </label>
              <div className="relative">
                <input
                  id="confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={form.confirm_password}
                  onChange={(e) => setField('confirm_password', e.target.value)}
                  placeholder="Ulangi kata sandi"
                  className={clsx('input-field pr-11', fieldErrors.confirm_password && 'input-error')}
                  aria-invalid={!!fieldErrors.confirm_password}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-primary rounded p-0.5"
                  aria-label={showConfirm ? 'Sembunyikan konfirmasi' : 'Tampilkan konfirmasi'}
                >
                  {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {fieldErrors.confirm_password && <p className="text-red-500 text-xs mt-1">{fieldErrors.confirm_password}</p>}
            </div>

            {/* Info sync */}
            <div className="flex items-start gap-2 bg-blue-50 border border-blue-100 rounded-xl px-3 py-2.5">
              <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" aria-hidden="true" />
              <p className="text-xs text-blue-700 leading-relaxed">
                Unggahan yang tersimpan saat offline akan disinkronkan otomatis ketika koneksi tersedia.
              </p>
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
                  Mendaftar...
                </>
              ) : (
                <>
                  <UserPlus size={18} />
                  <span>Daftar</span>
                </>
              )}
            </button>
          </form>

          <p className="text-center text-sm text-gray-500 mt-5">
            Sudah punya akun?{' '}
            <Link to="/login" className="text-coral-primary font-semibold hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-coral-primary rounded">
              Masuk
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
