/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7ff',
          100: '#d9edff',
          200: '#bce0ff',
          300: '#8ecdff',
          400: '#59b0ff',
          500: '#338ef5',
          600: '#1d70e6',
          700: '#175ac8',
          800: '#1a4ba1',
          900: '#1c417f',
          950: '#14294f',
        },
        teal: {
          50: '#effcf9',
          100: '#c9f8ef',
          200: '#94f0e1',
          300: '#58e1ce',
          400: '#28c7b6',
          500: '#12a99b',
          600: '#0b877f',
          700: '#0d6c66',
          800: '#105652',
          900: '#114845',
          950: '#032b2a',
        },
        ink: '#0b1f3a',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 18px 45px -25px rgba(15, 42, 76, 0.35)',
        card: '0 1px 2px rgba(15, 42, 76, 0.04), 0 12px 30px -18px rgba(15, 42, 76, 0.22)',
      },
      animation: {
        'pulse-ring': 'pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-up': 'fade-up 0.35s ease-out both',
        shimmer: 'shimmer 2.2s linear infinite',
      },
      keyframes: {
        'pulse-ring': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
        'fade-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-600px 0' },
          '100%': { backgroundPosition: '600px 0' },
        },
      },
    },
  },
  plugins: [],
};
