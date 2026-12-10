import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Builds the café page alone, with fixture data, for screenshots.
export default defineConfig({
  root: here("."),
  base: "./",
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@\/auth\/AuthProvider$/, replacement: here("./stubs/auth.tsx") },
      { find: /^@\/location\/LocationProvider$/, replacement: here("./stubs/location.tsx") },
      { find: /^@\/screens\/map\/useMapStyle$/, replacement: here("./stubs/mapStyle.ts") },
      { find: /^\.\/useMapStyle$/, replacement: here("./stubs/mapStyle.ts") },
      { find: /^@\//, replacement: here("../src/") },
    ],
  },
  build: { outDir: here("./dist"), emptyOutDir: true },
});
