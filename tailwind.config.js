/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F4F6F3',
        surface: '#FFFFFF',
        ink: '#16201B',
        muted: '#66716B',
        line: '#E2E7E1',
        brand: { DEFAULT: '#17483A', dark: '#0F3328', soft: '#E3EDE7' },
        expense: '#B04A3C',
        income: '#17483A',
      },
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      keyframes: {
        sheet: {
          '0%': { transform: 'translateY(24px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        fade: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
      },
      animation: {
        sheet: 'sheet 200ms ease-out',
        fade: 'fade 150ms ease-out',
      },
    },
  },
  plugins: [],
}
