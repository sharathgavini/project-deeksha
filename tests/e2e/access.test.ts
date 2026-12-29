import { test } from "node:test";
import assert from "node:assert/strict";
import { openApp } from "../helpers/app.ts";
for (const width of [390, 1280])
  test("MCP grant and revoke in More at " + width, async (t) => {
    const { button, page, navigate } = await openApp(t, { width });
    await navigate("Access");
    await page.getByText("Google Calendar is not configured.").waitFor();
    await page.getByText("Create manual access key").click();
    const create = button("Create access key");
    assert.ok(await create.isDisabled());
    await page.getByRole("checkbox", { name: "pending" }).check();
    await create.click();
    const code = page.getByLabel(/Copy now/);
    await code.waitFor();
    assert.equal((await code.inputValue()).length, 64);
    await button("Revoke").click();
    await code.waitFor({ state: "hidden" });
    assert.equal(await button("Revoke").count(), 0);
    assert.ok(
      await page
        .locator(".connections")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
  });
