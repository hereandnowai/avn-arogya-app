import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// The interpreter screen and engine are shared with the main app (../src), so fixes land in both.
const src = fileURLToPath(new URL("../src", import.meta.url));
const worklet = fileURLToPath(new URL("../public/interpreter-worklet.js", import.meta.url));

/** The mic worklet is loaded from /interpreter-worklet.js; take it from the main app's public folder. */
function copyWorklet(): Plugin {
  return {
    name: "copy-interpreter-worklet",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "interpreter-worklet.js", source: readFileSync(worklet) });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), copyWorklet()],
  resolve: {
    alias: { "@": src },
    // Shared files sit outside this folder; make them use this project's single copy of these packages.
    dedupe: ["react", "react-dom", "@google/genai"],
  },
  publicDir: false,
  build: { outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 800 }, // mostly the Gemini SDK
});
