// The page before anyone has signed in.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp } from "../helpers/app.ts";

test("sign-in fits a phone and scrolls only when it has to", async (t) => {
  const { page, button, snapshot } = await openApp(t, { signedOut: true });
  await button("Sign in").waitFor();
  const hidden = () =>
    page.evaluate(
      () =>
        document.documentElement.scrollHeight -
        document.documentElement.clientHeight,
    );
  for (const [width, height] of [
    [375, 667],
    [390, 844],
    // What Safari and its bars leave of the smallest one.
    [375, 548],
    // Most of the rest behind a keyboard.
    [375, 407],
  ]) {
    await page.setViewportSize({ width, height });
    assert.equal(await hidden(), 0, `${width} by ${height}`);
    await snapshot(`sign-in-${width}-${height}`);
  }
  // Nor does a finger drag a page that fits.
  assert.equal(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).overscrollBehaviorY,
    ),
    "none",
  );
  await button("Use invitation").click();
  await page.setViewportSize({ width: 375, height: 667 });
  assert.equal(await hidden(), 0, "with an invitation");
  await page.setViewportSize({ width: 667, height: 320 });
  assert((await hidden()) > 0);
  await button("Back").scrollIntoViewIfNeeded();
  const last = await button("Back").boundingBox();
  assert(last && last.y + last.height <= 320);
});

test("a username that cannot exist is refused with the reason", async (t) => {
  const { page, button } = await openApp(t, { signedOut: true });
  let asked = 0;
  await page.route("**/login", (route) => {
    asked++;
    return route.continue();
  });
  const name = page.getByLabel("Username");
  await name.fill("two words");
  await page.getByLabel(/^Password/).fill("synthetic password");
  await button("Sign in").click();
  assert.equal(asked, 0);
  assert.match((await name.getAttribute("title"))!, /no spaces/);
  assert(
    await name.evaluate((el: HTMLInputElement) => el.validity.patternMismatch),
  );
  // The server ignores case and spaces around it, so those stay allowed.
  await name.fill(" Person.One ");
  await button("Sign in").click();
  await page.getByRole("alert").waitFor();
  assert.equal(asked, 1);
});
