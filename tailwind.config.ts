import type { Config } from "tailwindcss";

/**
 * CQMS design tokens.
 *
 * Palette and type system are deliberately "job-site" rather than generic
 * SaaS-dashboard: a dark charcoal base (screen glare on site, battery life
 * on outdoor mobile use) with a safety-orange primary action color and a
 * severity scale that mirrors how Critical/Major/Minor are already color
 * coded on physical site signage and PPE. See src/app/globals.css for the
 * font setup that pairs with these tokens.
 */
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        charcoal: {
          950: "#14171A",
          900: "#1C2024",
          800: "#262B30",
          700: "#343B41",
          600: "#4A535B",
        },
        concrete: {
          50: "#FAF9F7",
          100: "#F4F3F0",
          200: "#E8E6E1",
        },
        site: {
          orange: "#FF6A1A",
          "orange-dark": "#D9550F",
          amber: "#FFC233",
          blue: "#2D6CDF",
          green: "#1F8A56",
          red: "#E0382D",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        sans: ["var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
      borderRadius: {
        sm: "2px",
        DEFAULT: "4px",
        md: "6px",
        lg: "8px",
      },
    },
  },
  plugins: [],
};

export default config;
