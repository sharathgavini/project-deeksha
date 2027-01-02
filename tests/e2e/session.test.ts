// A session that ends while the page is in use, and a load that fails.
import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today, type App, unfold } from "../helpers/app.ts";
import { password } from "../helpers/server.ts";

const rent = {
  ...{ id: "a", title: "Ann's rent", area: "Life" as const, date: today },
  ...{ time: "", note: "", status: "Pending" as const },
};
const endSession = ({ server, name }: App) =>
  server.db.query(
    "UPDATE sessions SET expires=now()-interval '1 minute' WHERE owner=(SELECT id FROM users WHERE name=$1)",
    [name],
  );
// Types a note into the only entry and tries to save it after the session ended.
async function writeNote(app: App) {
  const { page, agenda, button } = app;
  await agenda.locator("#entry-a").click();
  await button("Edit block").click();
  await unfold(page, "More options");
  await page.getByLabel("Notes").fill("Private note");
  await endSession(app);
  await button("Save").click();
}
const overlayOf = ({ page }: App) => {
  const overlay = page.getByRole("dialog", { name: "Sign in again" });
  return {
    overlay,
    signIn: async (name: string, word = password) => {
      await overlay.getByLabel("Username").fill(name);
      await overlay.getByLabel(/^Password/).fill(word);
      await overlay
        .getByRole("button", { name: "Sign in", exact: true })
        .click();
    },
  };
};

test("signing in over the page keeps the form, and then it saves", async (t) => {
  const app = await openApp(t, { items: [rent], width: 375 });
  const { page, name, button, server } = app;
  const { overlay, signIn } = overlayOf(app);
  await writeNote(app);
  await overlay.waitFor();
  await app.snapshot("sign-in-again");
  // A wrong password is told there.
  await signIn(name, "Not-the-passphrase");
  await overlay.getByRole("alert").waitFor();
  await signIn(name);
  await overlay.waitFor({ state: "detached" });
  assert.equal(await page.getByLabel("Notes").inputValue(), "Private note");
  await button("Save").click();
  await page.getByLabel("Notes").waitFor({ state: "detached" });
  const { rows } = await server.db.query<{ note: string }>(
    "SELECT note FROM entries e JOIN users u ON u.id=e.owner WHERE u.name=$1",
    [name],
  );
  assert.deepEqual(rows, [{ note: "Private note" }]);
});

test("signing in over an open drawer keeps what was typed in it", async (t) => {
  const app = await openApp(t);
  const { page, name, button, drawer, navigate } = app;
  const { overlay, signIn } = overlayOf(app);
  await navigate("Health");
  await button("Food").click();
  await button("+ Log drink").click();
  const form = page.locator("dialog.drawer");
  await form.getByLabel("Volume (ml)").fill("500");
  await endSession(app);
  const save = form.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await overlay.waitFor();
  // It can also wait.
  await page.keyboard.press("Escape");
  await overlay.waitFor({ state: "detached" });
  assert.equal(await form.getByLabel("Volume (ml)").inputValue(), "500");
  await save.click();
  await signIn(name);
  await overlay.waitFor({ state: "detached" });
  await save.click();
  await drawer.waitFor({ state: "hidden" });
  await page
    .getByText(/500 ml/)
    .first()
    .waitFor();
});

test("another person who signs in there finds nothing of the first", async (t) => {
  const app = await openApp(t, { items: [rent] });
  const { page, server, name } = app;
  const { overlay, signIn } = overlayOf(app);
  const other = "other-" + name;
  const cookie = await server.join(other);
  await writeNote(app);
  await overlay.waitFor();
  const loaded = page.waitForEvent("load");
  await signIn(other);
  await loaded;
  await page.getByRole("region", { name: "Agenda" }).waitFor();
  const text = await page.locator("body").innerHTML();
  assert(!text.includes("Ann's rent") && !text.includes("Private note"));
  assert(text.includes(other));
  const theirs = await server.read(cookie);
  assert.deepEqual([theirs.rev, theirs.data], [0, null]);
});

test("a page never saves into the account that another tab signed in", async (t) => {
  const app = await openApp(t);
  const { page, server, name, button } = app;
  const { overlay } = overlayOf(app);
  const cookie = await server.join("tab-" + name);
  const [key, value] = cookie.split("=");
  await page
    .context()
    .addCookies([{ name: key, value, url: server.origin, httpOnly: true }]);
  await button("Quick capture").click();
  await page.getByRole("textbox", { name: "Quick capture" }).fill("Film idea");
  await button("Save to inbox").click();
  await overlay.waitFor();
  assert.equal((await server.read(cookie)).rev, 0);
});

test("a load that fails offers to try again, not to sign in", async (t) => {
  const { page, agenda, button } = await openApp(t, { items: [rent] });
  for (const fail of ["500", "offline"]) {
    await page.route("**/read", (route) =>
      fail === "500" ? route.fulfill({ status: 500 }) : route.abort(),
    );
    await page.reload();
    await button("Retry").waitFor();
    assert.equal(await page.getByLabel("Username").count(), 0);
    await page.unroute("**/read");
    await button("Retry").click();
    await agenda.getByText("Ann's rent").first().waitFor();
  }
});
