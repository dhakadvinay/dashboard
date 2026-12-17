/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
        },
        ws: {
          page: 'var(--bg-page)',
          card: 'var(--bg-card)',
          subtle: 'var(--bg-subtle)',
          border: 'var(--border-subtle)',
          sidebar: 'var(--sidebar-bg)',
          sidebarPill: 'var(--sidebar-pill)',
          sidebarCard: 'var(--sidebar-card)',
          lime: 'var(--accent-lime)',
          primary: 'var(--btn-primary)',
          primaryHover: 'var(--btn-primary-hover)',
          primaryText: 'var(--btn-primary-text)',
          ink: 'var(--text-primary)',
          muted: 'var(--text-secondary)',
          faint: 'var(--text-muted)',
        },
      },
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
    },
  },
  plugins: [],
};
