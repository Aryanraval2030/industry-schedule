/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#ecfdf5',
          100: '#d1fae5',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
        },
        chat: {
          darkBg: '#0b141a',
          darkPanel: '#111b21',
          darkElevated: '#202c33',
          darkHover: '#2a3942',
          darkBorder: '#222e35',
          outgoingDark: '#005c4b',
          incomingDark: '#202c33',
          lightBg: '#efeae2',
          lightPanel: '#ffffff',
          lightElevated: '#f0f2f5',
          outgoingLight: '#d9fdd3',
          incomingLight: '#ffffff',
        },
      },
    },
  },
  plugins: [],
};
