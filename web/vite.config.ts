import { defineConfig } from "vite";

export default defineConfig({
  build: {
    // The page has nothing to preload before its script runs, and browsers
    // without `modulepreload` load each screen when it is opened anyway.
    modulePreload: { polyfill: false },
    // Keep the shared block rules lazy for Agenda and Week. Smaller pieces compress
    // badly on its own.
    rollupOptions: { output: { experimentalMinChunkSize: 500 } },
  },
});
