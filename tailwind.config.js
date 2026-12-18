/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        ink: '#070b12',
        panel: '#0d141f',
        panel2: '#111b2a',
        line: '#1c2a3d',
        brand: {
          DEFAULT: '#ff7a1a',
          soft: '#ffb066',
          deep: '#c2410c',
        },
        run: '#22c55e',
        danger: '#ef4444',
        info: '#38bdf8',
      },
      fontFamily: {
        display: ['"Space Grotesk Variable"', '"Inter Variable"', 'system-ui', 'sans-serif'],
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 32px -8px rgba(255,122,26,.55)',
        card: '0 24px 60px -32px rgba(0,0,0,.9)',
      },
    },
  },
  plugins: [],
};
