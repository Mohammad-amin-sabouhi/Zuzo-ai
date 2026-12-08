/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        surface2: 'var(--surface-2)',
        surface3: 'var(--surface-3)',
        line: 'var(--border)',
        ink: 'var(--text)',
        muted: 'var(--muted)',
        accent: 'var(--accent)',
        accentSoft: 'var(--accent-soft)',
        accentInk: 'var(--accent-ink)',
      },
      fontFamily: {
        sans: ['Vazirmatn', 'system-ui', '-apple-system', 'Segoe UI', 'Tahoma', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: {
        xl2: '1.15rem',
        '3xl': '1.6rem',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(0,0,0,.05), 0 8px 30px rgba(0,0,0,.06)',
        lift: '0 10px 40px -10px rgba(0,0,0,.25)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-dot': {
          '0%,80%,100%': { opacity: '0.25', transform: 'scale(.85)' },
          '40%': { opacity: '1', transform: 'scale(1)' },
        },
        'sheet-in': {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up .22s ease-out both',
        'sheet-in': 'sheet-in .26s cubic-bezier(.32,.72,0,1) both',
      },
    },
  },
  plugins: [],
};
