import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // The page has nothing to preload before its script runs, and browsers
    // without `modulepreload` load each screen when it is opened anyway.
    modulePreload: { polyfill: false },
    // Joins pieces of a few hundred bytes. Each is a request, and compresses
    // badly on its own.
    rollupOptions: { output: { experimentalMinChunkSize: 3000 } },
  },
});
