import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#080B12",
        surface: "#0E1420",
        card: "#111927",
        border: "#202B3B",
        accent: "#00D4AA",
        muted: "#8492A6",
        positive: "#16C784",
        negative: "#EA3943",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
