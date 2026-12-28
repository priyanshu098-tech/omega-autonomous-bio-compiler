import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        void: "#010604",
        abyss: "#02100a",
        deep: "#041a11",
        panel: "#03150e",
        neon: "#00ff88",
        mint: "#00ffcc",
        lime2: "#a3ff12",
        emerald2: "#10b981",
        amberx: "#ffb300",
        rose2: "#ff2a55",
      },
      fontFamily: {
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
        display: ["Orbitron", "'Space Grotesk'", "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ["'Space Grotesk'", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        neon: "0 0 25px rgba(0,255,136,0.15)",
        neonlg: "0 0 45px rgba(0,255,136,0.28)",
        danger: "0 0 35px rgba(255,42,85,0.35)",
      },
      keyframes: {
        gridmove: {
          "0%": { transform: "translateY(0)" },
          "100%": { transform: "translateY(44px)" },
        },
        pulseorb: {
          "0%,100%": { transform: "scale(1)", opacity: "1" },
          "50%": { transform: "scale(1.35)", opacity: "0.65" },
        },
        scan: {
          "0%": { transform: "translateY(-10%)" },
          "100%": { transform: "translateY(1100%)" },
        },
        radar: {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        beam: {
          "0%": { left: "0%", opacity: "0" },
          "15%": { opacity: "1" },
          "85%": { opacity: "1" },
          "100%": { left: "100%", opacity: "0" },
        },
        blink: { "0%,100%": { opacity: "1" }, "50%": { opacity: "0" } },
        floaty: {
          "0%,100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
        ringspin: { "0%": { transform: "rotate(0deg)" }, "100%": { transform: "rotate(360deg)" } },
      },
      animation: {
        scan: "scan 7s linear infinite",
        gridmove: "gridmove 2.8s linear infinite",
        pulseorb: "pulseorb 1.6s ease-in-out infinite",
        radar: "radar 2.6s linear infinite",
        beam: "beam 1.8s ease-in-out infinite",
        blink: "blink 1s step-end infinite",
        floaty: "floaty 5s ease-in-out infinite",
        ringspin: "ringspin 14s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;
