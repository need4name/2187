import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { mapSign, offline } from "./tools/build/offline";

// Relative base so the game works under /2187/ on GitHub Pages.
export default defineConfig({
  base: "./",
  define: { __MAPS__: JSON.stringify(mapSign()) },
  plugins: [react(), offline()],
});
