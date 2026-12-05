export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Bricolage Grotesque"', '"DM Sans"', 'system-ui', 'sans-serif'],
      },
      colors: {
        ground: '#F7F8FA',
        surface: '#FFFFFF',
        subtle: '#F1F5F9',
        ink: {
          DEFAULT: '#0F172A',
          secondary: '#475569',
          muted: '#64748B',
        },
        line: '#E2E8F0',
        cobalt: {
          DEFAULT: '#1D4ED8',
          hover: '#1E40AF',
          soft: '#EFF6FF',
          border: '#BFDBFE',
        },
        ok: {
          DEFAULT: '#047857',
          soft: '#ECFDF5',
          border: '#A7F3D0',
        },
        err: {
          DEFAULT: '#BE123C',
          soft: '#FFF1F2',
          border: '#FECDD3',
        },
        warn: {
          DEFAULT: '#B45309',
          soft: '#FFFBEB',
          border: '#FDE68A',
        },
      },
      borderRadius: {
        xl: '12px',
        '2xl': '14px',
      },
    },
  },
  plugins: [],
};
