/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        chalk: '#F7F4EE',
        paper: '#FDFBF7',
        raised: '#EFE9DF',
        stoneRule: '#E3DDD2',
        blackboard: '#18362B',
        blackboardSoft: '#122920',
        marigold: '#B45309',
        marigoldSoft: '#FEF6E7',
        river: '#15803D',
        riverSoft: '#ECFDF3',
        terracotta: '#B91C1C',
        terracottaSoft: '#FEF2F2',
        ink: '#1F1B16',
        inkSecondary: '#5E554A',
        mutedStone: '#7B7266',
      },
      fontFamily: {
        sans: [
          'Instrument Sans',
          'Noto Sans Devanagari',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'sans-serif',
        ],
        mono: [
          'IBM Plex Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};
