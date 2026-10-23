/** @type {import('tailwindcss').Config} */
export default {
  content: ["./public/**/*.{html,js}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#f4f8f6",
          900: "#ffffff",
          850: "#ffffff",
          800: "#f1f5f9",
          700: "#e2e8f0",
        },
        accent: {
          200: "#a7f3d0",
          300: "#6ee7b7",
          400: "#34d399",
          500: "#10b981",
          600: "#059669",
        },
      },
      boxShadow: {
        panel: "0 28px 70px -40px rgba(15, 23, 42, 0.32), 0 10px 30px -24px rgba(15, 23, 42, 0.18)",
        glow: "0 16px 36px -16px rgba(16, 185, 129, 0.5)",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
