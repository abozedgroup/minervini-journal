/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Carbon token aliases — existing class names keep working
        bg: '#ffffff',
        s1: '#ffffff',
        s2: '#f4f4f4',
        s3: '#e0e0e0',
        border: '#e0e0e0',
        gold: '#0f62fe',
        'gold-hover': '#0050e6',
        'gold-pressed': '#002d9c',
        'on-primary': '#ffffff',
        teal: '#24a148',
        red: '#da1e28',
        blue: '#0f62fe',
        purple: '#525252',
        muted: '#525252',
        'muted-subtle': '#8c8c8c',
        fg: '#161616',
        ink: '#161616',
        canvas: '#ffffff',
        inverse: '#161616',
        warning: '#f1c21b',
      },
      fontFamily: {
        sans: ['IBM Plex Sans Arabic', 'IBM Plex Sans', 'Helvetica Neue', 'Arial', 'sans-serif'],
        display: ['IBM Plex Sans Arabic', 'IBM Plex Sans', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
      fontWeight: {
        display: '300',
      },
      letterSpacing: {
        body: '0.16px',
        caption: '0.32px',
      },
      borderRadius: {
        none: '0px',
        sm: '0px',
        DEFAULT: '0px',
        md: '0px',
        lg: '0px',
        xl: '0px',
        '2xl': '0px',
        '3xl': '0px',
      },
      maxWidth: {
        carbon: '1584px',
      },
    },
  },
  plugins: [],
}
