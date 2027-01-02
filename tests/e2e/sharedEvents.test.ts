import { unfold } from "../helpers/app.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { openTwo, sharedOf } from "../helpers/household.ts";

test("shared activity appears in both partner accounts and disappears when unshared", async (t) => {
  const [mine, theirs] = await openTwo(t);

  // Start household on account 1 and join on account 2.
  await mine.openFood("Week");
  await mine.tap("Start a household");
  await mine.tap("Invite your partner");
  const code = await mine.page.locator(".code").innerText();
  await theirs.navigate("Meals");
  await theirs.page.getByLabel("Code from your partner").fill(code);
  await theirs.tap("Join household");
  await theirs.page
    .getByText(new RegExp("^You share this plan .* " + mine.name))
    .waitFor();
  await mine.page
    .getByText(new RegExp("^You share this plan .* " + theirs.name))
    .waitFor();

  // Account 1 adds a shared block on Planner.
  await mine.navigate("Planner");
  await mine.tap("+ New entry");
  await mine.page.getByLabel("Title", { exact: true }).fill("Gym with partner");
  await mine.page.getByLabel("Time", { exact: true }).fill("09:00");
  await unfold(mine.page, "More options");
  await mine.page
    .getByRole("checkbox", { name: /Share with partner/i })
    .check();
  const shareSaved = mine.page.waitForResponse((r) =>
    r.url().endsWith("/share"),
  );
  await mine.tap("Save");
  assert.equal((await shareSaved).status(), 200);
  await mine.page.getByRole("button", { name: "+ New entry" }).waitFor();

  // Verify the shared event exists in the household store.
  const events = await sharedOf(mine, "event");
  assert.equal(events.length, 1);
  assert.equal(events[0].body.title, "Gym with partner");

  // Account 2 reloads and sees the shared block on Planner and Today.
  await theirs.page.reload();
  await theirs.navigate("Planner");
  await theirs.page.getByText("Gym with partner").waitFor();
  await theirs.navigate("Today");
  await theirs.page.getByText("Gym with partner").first().waitFor();

  // Account 1 unshares it; account 2 no longer sees it after refresh.
  await mine.page.getByRole("button", { name: /^Gym with partner/ }).click();
  await mine.press("Edit block");
  await unfold(mine.page, "More options");
  await mine.page
    .getByRole("checkbox", { name: /Share with partner/i })
    .uncheck();
  const unshareSaved = mine.page.waitForResponse((r) =>
    r.url().endsWith("/share"),
  );
  await mine.tap("Save");
  assert.equal((await unshareSaved).status(), 200);
  await mine.page.getByRole("button", { name: "+ New entry" }).waitFor();
  assert.equal((await sharedOf(mine, "event")).length, 0);

  await theirs.page.reload();
  await theirs.navigate("Planner");
  assert.equal(await theirs.page.getByText("Gym with partner").count(), 0);
});
