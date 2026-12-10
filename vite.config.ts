import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base so the game works under /2187/ on GitHub Pages.
export default defineConfig({
  base: "./",
  plugins: [react()],
});
