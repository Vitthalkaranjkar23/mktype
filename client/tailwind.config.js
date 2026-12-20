/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--kf-bg)",
        surface: "var(--kf-surface)",
        "surface-hover": "var(--kf-surface-hover)",
        text: "var(--kf-text)",
        sub: "var(--kf-sub)",
        "sub-alt": "var(--kf-sub-alt)",
        accent: "var(--kf-accent)",
        "accent-hover": "var(--kf-accent-hover)",
        error: "var(--kf-error)",
        "error-extra": "var(--kf-error-extra)",
        caret: "var(--kf-caret)",
        border: "var(--kf-border)",
      },
      fontFamily: {
        sans: ["var(--kf-font-ui)", "Inter", "system-ui", "sans-serif"],
        mono: ["var(--kf-font-mono)", "JetBrains Mono", "ui-monospace", "monospace"],
      },
      animation: {
        "caret-blink": "kf-blink 1.05s ease-in-out infinite",
      },
      keyframes: {
        "kf-blink": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0" },
        },
      },
    },
  },
  plugins: [],
};
