// Browser tests use the built app, so run npm run build before them.
export const browserTest = process.env.BROWSER_TEST
  ? {}
  : { skip: "Set BROWSER_TEST=1 to run it" };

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
