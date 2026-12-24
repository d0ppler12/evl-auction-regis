/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#FFFBF5',
        surface: '#FFFFFF',
        primary: '#111827',
        secondary: '#374151',
        muted: '#6B7280',
        accent: '#EA580C',
        gold: '#F59E0B',
        crimson: '#DC2626',
        mint: '#10B981',
      },
      fontFamily: {
        sans: ['var(--font-rajdhani)', 'system-ui', 'sans-serif'],
        display: ['var(--font-rajdhani)', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'glass-card': 'linear-gradient(145deg, rgba(255,255,255,0.94) 0%, rgba(255,251,245,0.85) 100%)',
      },
    },
  },
  plugins: [],
};
