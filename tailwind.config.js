/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Coco brand palette
        cream: '#FAF6F0', // Primary background — warm cream
        cocoa: '#3B2316', // Primary brand / text / dark accents
        taupe: '#7A6356', // Secondary muted text
        coral: '#F25C43', // Action / highlight accent
        line: '#EAE2D6', // Soft warm borders
      },
      fontFamily: {
        // Bold rounded display headings for the Coco logo & titles.
        display: ['"Baloo 2"', '"Nunito"', 'system-ui', 'sans-serif'],
        // Clean sans-serif body text.
        sans: ['"Inter"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 30px -12px rgba(59, 35, 22, 0.18)',
        card: '0 2px 10px -4px rgba(59, 35, 22, 0.10)',
      },
      keyframes: {
        'slide-up': {
          '0%': { transform: 'translateY(12px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pop': {
          '0%': { transform: 'scale(0.9)' },
          '60%': { transform: 'scale(1.08)' },
          '100%': { transform: 'scale(1)' },
        },
        'pulse-live': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
      },
      animation: {
        'slide-up': 'slide-up 0.32s cubic-bezier(0.22, 1, 0.36, 1)',
        'fade-in': 'fade-in 0.25s ease-out',
        'pop': 'pop 0.28s ease-out',
        'pulse-live': 'pulse-live 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
