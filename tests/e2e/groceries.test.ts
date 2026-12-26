import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import {
  hold,
  openTwo,
  sharedOf,
  sharePorridge,
} from "../helpers/household.ts";

// Both people look at the same list, with milk not bought yet.
async function openLists(t: TestContext) {
  const [mine, theirs] = await openTwo(t);
  await sharePorridge(mine, theirs);
  await Promise.all([mine.openFood("Groceries"), theirs.openFood("Groceries")]);
  const [box, theirBox] = [mine, theirs].map((x) =>
    x.line("Milk").getByRole("checkbox"),
  );
  return {
    mine,
    theirs,
    box,
    theirBox,
    // What the server holds.
    milk: async () =>
      (await sharedOf(theirs, "tick")).find((s) => /milk/.test(s.id))?.body
        .done,
    saved: () => mine.page.waitForResponse((r) => r.url().endsWith("/tick")),
  };
}

test("quick taps end on the last one, even if the first arrives last", async (t) => {
  const { mine, theirs, box, theirBox, milk, saved } = await openLists(t);
  await Promise.all([saved(), box.check()]);
  const first = await hold(mine, "tick");
  await box.uncheck();
  await first.held;
  await Promise.all([saved(), box.check()]);
  await first.release();
  assert.equal(await milk(), true);
  await theirs.list.getByText("1 of 2 bought").waitFor();
  assert(await box.isChecked());
  // The partner's tap after that also outlives a late one.
  const second = await hold(mine, "tick");
  await box.uncheck();
  await second.held;
  await Promise.all([saved(), box.check()]);
  await theirBox.uncheck();
  await mine.list.getByText("0 of 2 bought").waitFor();
  await second.release();
  assert.equal(await milk(), false);
  assert(!(await theirBox.isChecked()));
});

test("a look sent before a tap never puts the old state back", async (t) => {
  const { mine, theirs, box, saved } = await openLists(t);
  const stale = await hold(mine, "home", (body) => !body.action);
  await stale.held;
  await Promise.all([saved(), box.check()]);
  await stale.release();
  await theirs.list.getByText("1 of 2 bought").waitFor();
  assert(await box.isChecked());
});

// The server saves a tick, but its answer is late. The partner's newer change
// must win on both phones without another tap or a reload.
test("a late answer to a tick gives way to a newer change", async (t) => {
  const { mine, theirs, box, theirBox, milk, saved } = await openLists(t);
  const { page } = mine;
  let releaseAnswer = () => {};
  const answerReleased = new Promise<void>((done) => (releaseAnswer = done));
  await page.route("**/tick", async (route) => {
    const response = await route.fetch();
    await answerReleased;
    await route.fulfill({ response });
  });
  await box.check();
  await theirs.list.getByText("1 of 2 bought").waitFor();
  const partnerChangeSeen = page.waitForResponse(
    async (r) =>
      r.url().endsWith("/home") &&
      (await r.json()).home?.shared.some(
        (s: any) => /milk/.test(s.id) && !s.body.done,
      ),
  );
  await theirBox.uncheck();
  await partnerChangeSeen;
  await Promise.all([saved(), releaseAnswer()]);
  await page.unroute("**/tick");
  await mine.list.getByText("0 of 2 bought").waitFor();
  await page.waitForResponse(
    async (r) => r.url().endsWith("/home") && (await r.json()).same === true,
  );
  assert(!(await box.isChecked()));
  assert(!(await theirBox.isChecked()));
  assert.equal(await milk(), false);
});
