import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef6f3',
          100: '#d4eae2',
          200: '#a9d5c5',
          500: '#1f7a5c',
          600: '#18634a',
          700: '#134e3a',
          800: '#0f3c2d',
          900: '#0a291f',
        },
        gold: {
          500: '#c89b3c',
          600: '#a87d28',
        },
      },
    },
  },
  plugins: [],
};

export default config;
