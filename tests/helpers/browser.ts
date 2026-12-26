// Browser tests use the built app. `npm run test:e2e` builds it first.

// Edge on Windows, the bundled Chromium elsewhere.
export async function launchBrowser() {
  const { chromium } = await import("@playwright/test");
  const bundled = (await import("@sparticuz/chromium")).default;
  return chromium.launch({
    ...(process.platform === "win32"
      ? { channel: "msedge" }
      : { executablePath: await bundled.executablePath() }),
    args: ["--no-sandbox", "--disable-gpu"],
  });
}
