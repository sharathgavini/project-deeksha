// Browser tests use the built app. `npm run test:e2e` builds it first.

// Edge on Windows, the installed Chrome on a Mac, the bundled Chromium elsewhere.
export async function launchBrowser() {
  const { chromium } = await import("@playwright/test");
  const bundled = (await import("@sparticuz/chromium")).default;
  return chromium.launch({
    ...(process.platform === "win32"
      ? { channel: "msedge" }
      : process.platform === "darwin"
        ? { channel: "chrome" }
        : { executablePath: await bundled.executablePath() }),
    args: ["--no-sandbox", "--disable-gpu"],
  });
}
