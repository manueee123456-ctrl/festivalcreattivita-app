import { defineConfig } from "vite";

// Base relativa: la stessa build gira in Capacitor (file://-like),
// in Electron (file://) e come anteprima web.
export default defineConfig({
  base: "./",
  build: {
    outDir: "dist",
    target: "es2022",
    sourcemap: false,
  },
});
