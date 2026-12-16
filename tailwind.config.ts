import type { Config } from 'tailwindcss'
export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#111111', mute: '#8A8F98', line: '#ECECEC', canvas: '#F6F6F6',
        accent: { DEFAULT: '#E8590C', soft: '#FDEDE4' },
        sky: { DEFAULT: '#3B82F6', soft: '#E6F0FF' },
        up: { DEFAULT: '#16A34A', soft: '#E7F6EC' }, down: { DEFAULT: '#DC2626', soft: '#FCECEC' },
      },
      boxShadow: { card: '0 1px 2px rgba(0,0,0,.04), 0 12px 32px -12px rgba(0,0,0,.10)' },
      fontFamily: { sans: ['var(--font-inter)', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
} satisfies Config
