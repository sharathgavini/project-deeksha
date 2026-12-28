import assert from "node:assert/strict";
import { test } from "node:test";
import { homeOf, openTwo } from "../helpers/household.ts";
import { password } from "../helpers/server.ts";

test("a link joins two accounts once, after signing in and agreeing", async (t) => {
  const [mine, theirs] = await openTwo(t);
  await mine.navigate("Meals");
  await mine.tap("Start a household");
  await mine.tap("Invite your partner");
  const field = mine.page.getByLabel("Link for your partner");
  const link = await field.inputValue();
  await mine.snapshot("partner-link-375");
  const code = link.split("#join=")[1];
  assert.match(code, /^[0-9a-f]{12}$/);
  assert.equal(link, mine.server.origin + "/#join=" + code);

  // Signed out, as on a phone that never opened Deeksha.
  const { page } = theirs;
  const sent: string[] = [];
  page.on("request", (r) =>
    sent.push(r.url() + JSON.stringify(r.headers()) + (r.postData() ?? "")),
  );
  await page.context().clearCookies();
  await page.goto("about:blank");
  await page.goto(link);
  await page.getByText(/^Sign in to join your partner/).waitFor();
  await page.getByLabel("Username").fill(theirs.name);
  await page.getByLabel(/^Password/).fill(password);
  await theirs.tap("Sign in");
  const invitation = page.getByRole("region", { name: "Invitation" });
  await invitation.waitFor();
  // Nothing happened by opening it, and a reload keeps it.
  await page.reload();
  await invitation.waitFor();
  assert.equal((await theirs.read()).home, null);
  await theirs.snapshot("partner-join-375");
  assert(!sent.some((s) => s.includes(code)), "the code left the page");
  await invitation.getByRole("button", { name: "Join" }).click();
  await page
    .getByText(new RegExp("^You share this plan .* " + mine.name))
    .waitFor();
  assert.equal(await invitation.count(), 0);
  assert.equal(page.url(), mine.server.origin + "/");
  assert.equal((await homeOf(mine)).members.length, 2);

  // The same link again changes nothing.
  await page.goto(link);
  await invitation.getByText(/^You already share a household/).waitFor();
  await invitation.getByRole("button", { name: "Close" }).click();
  await invitation.waitFor({ state: "hidden" });
});

test("a link that was used or is too old is refused", async (t) => {
  const [mine, theirs] = await openTwo(t);
  const { page } = theirs;
  await mine.send("home", { action: "start" });
  const { code } = await mine.send("home", { action: "invite" });
  await mine.server.db.query(
    `UPDATE households SET expires=now()-interval '1 minute' WHERE id=${(await homeOf(mine)).id}`,
  );
  // Opened in a page that is already there.
  await page.evaluate((c) => {
    location.hash = "join=" + c;
  }, code);
  const invitation = page.getByRole("region", { name: "Invitation" });
  await invitation.getByRole("button", { name: "Join" }).click();
  await page.getByText(/^That code is not valid or has expired/).waitFor();
  assert.equal((await theirs.read()).home, null);
  await invitation.getByRole("button", { name: "Not now" }).click();
  await invitation.waitFor({ state: "hidden" });
  assert.equal(page.url(), mine.server.origin + "/");
});
