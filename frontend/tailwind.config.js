/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        coral: {
          bg: '#FBF8F4',
          primary: '#0B6E8A',
          'primary-dark': '#0A5C75',
          'primary-light': '#1A8FA8',
          healthy: '#16A34A',
          'healthy-bg': '#DCFCE7',
          bleaching: '#D97706',
          'bleaching-bg': '#FEF3C7',
          dead: '#DC2626',
          'dead-bg': '#FEE2E2',
        },
      },
      maxWidth: {
        'mobile': '430px',
      },
      boxShadow: {
        'card': '0 4px 24px 0 rgba(11,110,138,0.08)',
        'card-hover': '0 8px 32px 0 rgba(11,110,138,0.14)',
      },
      borderRadius: {
        'xl': '0.9375rem',
        'xl2': '1rem',
        '2xl': '1.125rem',
        '3xl': '1.375rem',
      },
      animation: {
        'progress': 'progress 2s ease-in-out',
        'pulse-dot': 'pulse 1.2s ease-in-out infinite',
        'fade-in': 'fadeIn 0.4s ease-in',
        'slide-up': 'slideUp 0.4s ease-out',
      },
      keyframes: {
        progress: {
          '0%': { width: '0%' },
          '100%': { width: '100%' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
}
