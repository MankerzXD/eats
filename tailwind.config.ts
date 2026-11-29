import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "#09090B",
        card: "#18181B",
        cardSecondary: "#27272A",
        accent: {
          DEFAULT: "#FACC15",
          hover: "#EAB308",
          dark: "#CA8A04",
          light: "#FEF08A",
        },
      },
    },
  },
  plugins: [],
};
export default config;
