// ============================================================
// SplashScreen — Layar sambutan CoralLens
// ============================================================

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isAuthenticated, getUserRole } from '../../lib/auth';

export default function SplashScreen() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Animasi progress bar
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 2;
      });
    }, 40);

    // Redirect setelah 2 detik
    const timer = setTimeout(() => {
      if (isAuthenticated()) {
        const role = getUserRole();
        navigate(role === 'admin' ? '/admin/dashboard' : '/upload', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }, 2000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [navigate]);

  return (
    <div className="min-h-screen bg-coral-primary flex flex-col items-center justify-center px-6 relative overflow-hidden">
      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-16 w-96 h-96 rounded-full bg-white/5" />
        <div className="absolute top-1/3 -left-12 w-48 h-48 rounded-full bg-coral-primary-light/20" />
      </div>

      <div className="relative z-10 flex flex-col items-center w-full max-w-sm sm:max-w-md">
        {/* Logo */}
        <div className="mb-6 flex flex-col items-center">
          <div className="w-24 h-24 rounded-full bg-white/15 flex items-center justify-center mb-2 shadow-lg">
            <svg width="52" height="52" viewBox="0 0 52 52" fill="none" xmlns="http://www.w3.org/2000/svg">
              <ellipse cx="26" cy="30" rx="16" ry="18" fill="white" fillOpacity="0.95" />
              <ellipse cx="26" cy="20" rx="10" ry="12" fill="white" />
              <path d="M26 4 C26 4 14 18 14 28 C14 35.7 19.4 42 26 42 C32.6 42 38 35.7 38 28 C38 18 26 4 26 4Z" fill="white" fillOpacity="0.9" />
              <circle cx="26" cy="30" r="6" fill="#0B6E8A" fillOpacity="0.3" />
            </svg>
          </div>

          {/* App name */}
          <h1 className="text-4xl font-extrabold text-white tracking-tight">CoralLens</h1>
          <p className="text-white/80 text-sm font-medium mt-1">Bleached, Healthy, Dead</p>
        </div>

        {/* Tagline */}
        <div className="text-center mb-10">
          <p className="text-white/90 text-base font-semibold leading-snug">
            Platform Pemantauan Terumbu Karang
          </p>
          <p className="text-white/60 text-xs mt-1">Deteksi Dini Pemutihan &amp; Klasifikasi Kondisi Karang</p>
        </div>

        {/* Loading dots */}
        <div className="flex gap-2 mb-8">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-2 h-2 rounded-full bg-white/60"
              style={{
                animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
              }}
            />
          ))}
        </div>

        {/* Progress bar */}
        <div className="w-full bg-white/20 rounded-full h-1.5 overflow-hidden">
          <div
            className="h-full bg-white rounded-full transition-all duration-100 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Footer */}
        <p className="text-white/50 text-xs mt-8 text-center font-medium tracking-wide">
          Sistem Analisis Kesehatan Terumbu Karang
        </p>
      </div>
    </div>
  );
}
