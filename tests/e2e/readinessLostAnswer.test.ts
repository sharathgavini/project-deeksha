// EXPECTED TO FAIL at b3b4e81. It reproduces a defect that is not fixed yet: a
// record is saved twice when the answer to its first save is lost.
// docs/SYSTEM_DESIGN.md says that nothing is applied twice.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp } from "../helpers/app.ts";

test("a drink whose answer was lost is counted once after saving again", async (t) => {
  const { page, drawer, button, navigate, recordsOf } = await openApp(t, {
    width: 375,
  });
  await navigate("Health");
  await button("Food").click();
  await button("+ Log drink").click();
  await drawer.getByLabel("Volume (ml)").fill("500");

  // The server saves the first one, and the connection breaks before the page
  // hears of it.
  let first = true;
  await page.route("**/track", async (route) => {
    if (!first) return route.continue();
    first = false;
    await route.fetch();
    await route.abort("connectionreset");
  });
  const save = drawer.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await drawer.getByText(/^Save failed/).waitFor();
  assert.equal((await recordsOf("drink")).length, 1);

  // What the page asks for: check it and save again.
  await save.click();
  await drawer
    .getByText(/^Conflict/)
    .or(page.getByText("500 ml"))
    .first()
    .waitFor();
  if (await drawer.isVisible()) await save.click();
  await drawer.waitFor({ state: "hidden" });
  assert.equal((await recordsOf("drink")).length, 1);
});
