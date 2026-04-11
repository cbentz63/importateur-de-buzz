/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Primary NANAKIA (app globale)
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
        // Surfaces (app globale)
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

        // ─── Report Premium Dark Mode (via CSS variables) ───
        "rp-bg": "var(--bg-primary)",
        "rp-bg2": "var(--bg-secondary)",
        "rp-bg3": "var(--bg-tertiary)",
        "rp-glass": "var(--bg-glass)",
        "rp-accent": "var(--accent-primary)",
        "rp-accent2": "var(--accent-secondary)",
        "rp-success": "var(--accent-success)",
        "rp-warning": "var(--accent-warning)",
        "rp-danger": "var(--accent-danger)",
        "rp-info": "var(--accent-info)",
        "rp-cyan": "var(--accent-cyan)",
        "rp-text": "var(--text-primary)",
        "rp-text2": "var(--text-secondary)",
        "rp-muted": "var(--text-muted)",
        "rp-border": "var(--border-subtle)",
        "rp-border-active": "var(--border-active)",
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        lg: "0.5rem",
        xl: "12px",
        "2xl": "16px",
        full: "9999px",
      },
      fontFamily: {
        headline: ["Montserrat", "sans-serif"],
        body: ["Inter", "sans-serif"],
        label: ["Inter", "sans-serif"],
        // Report premium
        "rp": ["'Plus Jakarta Sans'", "Inter", "sans-serif"],
        "rp-mono": ["'JetBrains Mono'", "monospace"],
      },
      boxShadow: {
        "ambient": "4px 12px 32px rgba(17, 28, 45, 0.06)",
        "ambient-hover": "4px 16px 40px rgba(17, 28, 45, 0.10)",
        // Report premium (light mode — soft elevation)
        "rp": "0 1px 3px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.05)",
        "rp-glow": "var(--glow-primary)",
        "rp-glow-success": "var(--glow-success)",
      },
      keyframes: {
        fadeInUp: {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(20px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        pulseBadge: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.05)' },
        },
        countUp: {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          from: { opacity: '0', transform: 'scale(0)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: 'var(--glow-primary)' },
          '50%': { boxShadow: '0 0 30px rgba(99, 102, 241, 0.25)' },
        },
      },
      animation: {
        'fade-in-up': 'fadeInUp 0.4s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        'pulse-badge': 'pulseBadge 3s ease-in-out infinite',
        'count-up': 'countUp 0.3s ease-out',
        'scale-in': 'scaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
        'glow-pulse': 'glowPulse 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
