/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Primary NANAKIA
        "primary": "#E85D22",
        "primary-container": "#E85D22",
        "on-primary": "#ffffff",
        "on-primary-container": "#fffbff",
        "primary-fixed": "#ffdbcf",
        "primary-fixed-dim": "#ffb59b",
        "on-primary-fixed": "#380d00",
        "on-primary-fixed-variant": "#812900",
        "inverse-primary": "#ffb59b",
        // Secondary
        "secondary": "#924a2e",
        "secondary-container": "#fea17f",
        "on-secondary": "#ffffff",
        "on-secondary-container": "#78361c",
        "secondary-fixed": "#ffdbcf",
        "secondary-fixed-dim": "#ffb59b",
        "on-secondary-fixed": "#380d00",
        "on-secondary-fixed-variant": "#75331a",
        // Tertiary
        "tertiary": "#006195",
        "tertiary-container": "#007abb",
        "on-tertiary": "#ffffff",
        "on-tertiary-container": "#fdfcff",
        "tertiary-fixed": "#cde5ff",
        "tertiary-fixed-dim": "#94ccff",
        "on-tertiary-fixed": "#001d32",
        "on-tertiary-fixed-variant": "#004b74",
        // Surfaces
        "surface": "#F5F5F3",
        "surface-dim": "#e0e0e0",
        "surface-bright": "#ffffff",
        "surface-container-lowest": "#ffffff",
        "surface-container-low": "#F5F5F3",
        "surface-container": "#f0f0f0",
        "surface-container-high": "#ebebeb",
        "surface-container-highest": "#e0e0e0",
        "surface-variant": "#eeeeee",
        "surface-tint": "#E85D22",
        "on-surface": "#1a1a1a",
        "on-surface-variant": "#595959",
        // Background
        "background": "#F5F5F3",
        "on-background": "#1a1a1a",
        // Error
        "error": "#ba1a1a",
        "error-container": "#ffdad6",
        "on-error": "#ffffff",
        "on-error-container": "#93000a",
        // Outline
        "outline": "#8d7167",
        "outline-variant": "#d0d0d0",
        // Inverse
        "inverse-surface": "#2d2d2d",
        "inverse-on-surface": "#f5f5f5",
        // Sidebar
        "sidebar": "#1A1A2E",
        "sidebar-active": "#E85D22",
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        lg: "0.5rem",
        xl: "12px",
        full: "9999px",
      },
      fontFamily: {
        headline: ["Montserrat", "sans-serif"],
        body: ["Inter", "sans-serif"],
        label: ["Inter", "sans-serif"],
      },
      boxShadow: {
        "ambient": "4px 12px 32px rgba(17, 28, 45, 0.06)",
        "ambient-hover": "4px 16px 40px rgba(17, 28, 45, 0.10)",
      },
    },
  },
  plugins: [],
}
