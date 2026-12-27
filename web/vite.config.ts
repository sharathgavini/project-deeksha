import { defineConfig } from "vite";

export default defineConfig({
  // The page has nothing to preload before its script runs, and browsers
  // without `modulepreload` load each screen when it is opened anyway.
  build: { modulePreload: { polyfill: false } },
});
