import { test } from "node:test";
import assert from "node:assert/strict";
import { openApp } from "../helpers/app.ts";

test("stale lazy screen chunk shows Reload needed instead of a blank screen", async (t) => {
  const { page, navigate } = await openApp(t, { width: 375 });
  await page.route("**/assets/Meals-*.js", (route) =>
    route.fulfill({ status: 404, body: "Not found" }),
  );
  await navigate("Meals");
  await page.getByRole("heading", { name: "Reload needed" }).waitFor();
  assert.ok(await page.getByRole("button", { name: "Reload" }).isVisible());
});
