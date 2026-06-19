/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          950: '#05070a',
          900: '#0a0d14',
          800: '#111827',
          700: '#1f2937',
          600: '#374151',
        },
        accent: {
          500: '#06b6d4', // Cyan
          400: '#22d3ee',
          600: '#0891b2',
        },
        sidebar: '#0d111a',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
