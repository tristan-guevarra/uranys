/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      colors: {
        brand: {
          50: '#f0f7ff',
          100: '#e0eefb',
          200: '#b9d9f7',
          300: '#7fb8ed',
          400: '#7BA8D8',
          500: '#5a8ec5',
          600: '#4573a8',
          700: '#385e89',
          800: '#314f72',
          900: '#2c4460',
        },
        carbon: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          950: '#020617',
        },
        danger: { DEFAULT: '#ef4444', muted: 'rgba(239,68,68,0.08)' },
        success: { DEFAULT: '#10b981', muted: 'rgba(16,185,129,0.08)' },
        warning: { DEFAULT: '#f59e0b', muted: 'rgba(245,158,11,0.08)' },
      },
      borderRadius: {
        '2xl': '16px',
        '3xl': '20px',
      },
      animation: {
        'fade-in': 'fadeIn 0.35s cubic-bezier(0.4, 0, 0.2, 1) forwards',
        'scale-in': 'scaleIn 0.25s cubic-bezier(0.4, 0, 0.2, 1) forwards',
        'glow': 'glow 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
