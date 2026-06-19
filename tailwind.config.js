export default {
  content: [
    "./index.html",
    "./src/renderer/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}",
    "./src/pages/**/*.{js,jsx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#101828",
        support: {
          50: "#f2f8ff",
          100: "#dff0ff",
          500: "#177ddc",
          600: "#1169bb",
          700: "#0d5398"
        }
      },
      boxShadow: {
        soft: "0 18px 45px rgba(16, 24, 40, 0.08)"
      }
    }
  },
  plugins: []
};
