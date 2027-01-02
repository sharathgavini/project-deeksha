import assert from "node:assert/strict";
import { test } from "node:test";
import { block } from "../fixtures/plan.ts";
import { on, openApp, today, unfold, type App } from "../helpers/app.ts";

const phone = { width: 390, touch: true };
const scrolled = (page: App["page"]) =>
  page.evaluate(() => {
    const main = document.querySelector("main")!;
    return {
      down: main.scrollHeight - main.clientHeight,
      // The page itself never moves, so the bar cannot move with it.
      page: document.documentElement.scrollHeight - innerHeight,
      side: main.scrollWidth - main.clientWidth,
    };
  });

test("the bar of a phone stays at the bottom, however far a screen is scrolled", async (t) => {
  const { page, navigate } = await openApp(t, {
    ...phone,
    items: Array.from({ length: 30 }, (_, i) =>
      block("e" + i, "Entry " + i, on(i % 7), "09:00"),
    ),
  });
  const bar = async () => (await page.locator(".mobile").boundingBox())!;
  await navigate("Planner");
  const first = await bar();
  const { height } = page.viewportSize()!;
  assert(height - (first.y + first.height) <= 12);
  const { down, page: outer } = await scrolled(page);
  assert(down > 500);
  assert.equal(outer, 0);
  for (const y of [400, down]) {
    await page.evaluate(
      (to) => document.querySelector("main")!.scrollTo(0, to),
      y,
    );
    assert.deepEqual(await bar(), first);
  }
  // The end of the page is above it.
  const last = page.locator("main article").last();
  const end = (await last.boundingBox())!;
  assert(end.y + end.height <= first.y);
  // Another screen starts at its top.
  await navigate("Progress");
  assert.equal(
    await page.evaluate(() => document.querySelector("main")!.scrollTop),
    0,
  );
});

test("a screen without records has nothing to scroll", async (t) => {
  const { page, navigate } = await openApp(t, phone);
  await page.setViewportSize({ width: 390, height: 780 });
  for (const screen of [
    "Today",
    "Planner",
    "Progress",
    "Inbox",
    "Meals",
    "Learn",
    "Career",
    "Health",
    "Create",
    "Life",
  ]) {
    await navigate(screen);
    await page.waitForFunction(() => !document.querySelector(".skeleton"));
    const { down, side } = await scrolled(page);
    assert(down <= 1, `${screen} scrolls by ${down}`);
    assert.equal(side, 0, screen);
  }
});

test("Access shows one part at a time, and More has the screens apart from it", async (t) => {
  const { page, button, navigate, snapshot } = await openApp(t, phone);
  await button("More").click();
  const more = page.locator("dialog.menu");
  await more.getByRole("button", { name: "Sign out" }).waitFor();
  await snapshot("more");
  await page.keyboard.press("Escape");
  await navigate("Access");
  const seen = {
    Assistants: page.getByText("No assistant has access."),
    Sync: page.getByText(/^Garmin sync/),
    Account: page.getByText("This device"),
  };
  for (const part of Object.keys(seen) as (keyof typeof seen)[]) {
    await button(part).click();
    for (const [name, it] of Object.entries(seen))
      assert.equal(await it.isVisible(), name === part, `${name} in ${part}`);
    await snapshot("access-" + part);
  }
});

test("a sheet follows the finger down, and asks before it loses a change", async (t) => {
  const { page, agenda, drawer, button } = await openApp(t, {
    width: 390,
    items: [block("a", "Gym", today, "18:00")],
  });
  await agenda.getByRole("button", { name: /^Gym/ }).click();
  await drawer.waitFor();
  const pull = async (by: number) => {
    await page.evaluate(() =>
      Promise.all(
        document.getAnimations().map((a) => a.finished.catch(() => {})),
      ),
    );
    const head = (await page.locator(".drawerhead").last().boundingBox())!;
    await page.mouse.move(60, head.y + 12);
    await page.mouse.down();
    await page.mouse.move(60, head.y + 12 + by / 2, { steps: 8 });
    await page.mouse.move(60, head.y + 12 + by, { steps: 8 });
    await page.waitForTimeout(300);
    await page.mouse.up();
  };
  await pull(60);
  assert(await drawer.isVisible());
  await unfold(page, "More actions");
  await button("Log symptom").click();
  await drawer.getByLabel("Body part").fill("Knee");
  await pull(260);
  await button("Discard").waitFor();
  await button("Discard").click();
  await drawer.waitFor({ state: "hidden" });
});

test("a graph is read with a finger, and what stands out leads to it", async (t) => {
  const { page, navigate, snapshot } = await openApp(t, {
    ...phone,
    records: [20, 30, 40, 50, 60, 45].map((km, i) => ({
      ...{ kind: "ride" as const, id: "r" + i, parent: null, archived: false },
      body: {
        ...{ day: on(-7 * (6 - i)), time: "06:00", km, minutes: 60 },
        ...{ power: null, entry: "", note: "" },
      },
    })),
  });
  await navigate("Progress");
  const notable = page.getByRole("region", { name: "What stands out" });
  await notable.getByRole("button", { name: /Best week: 60 km/ }).click();
  const graph = page.locator(".pg-chart");
  await graph.waitFor();
  // The third of eight weeks has the second ride.
  const { width, height } = (await graph.boundingBox())!;
  await graph.tap({
    position: {
      x: (width * (6 + (308 / 8) * 2.5)) / 360,
      y: height / 2,
    },
  });
  await graph.getByText(/^30 km/).waitFor();
  await page.locator(".pg-point").getByText(/30 km/).first().waitFor();
  await snapshot("graph");
  // Another range starts without it.
  await page.getByRole("button", { name: "1M", exact: true }).click();
  await page.locator(".pg-point").waitFor({ state: "detached" });
});

test("a tap between the tiles of More leaves it open, and one beside it closes it", async (t) => {
  const { page, button } = await openApp(t, phone);
  await button("More").click();
  const sheet = page.getByRole("dialog", { name: "More" });
  await sheet.waitFor();
  await page.waitForTimeout(450);
  const box = (await sheet.boundingBox())!;
  const nav = (await sheet.locator("nav").boundingBox())!;
  for (const [x, y] of [
    [box.x + 5, nav.y + 30],
    [box.x + box.width / 2, nav.y + nav.height + 8],
  ])
    await page.mouse.click(x, y);
  await page.waitForTimeout(450);
  assert(await sheet.isVisible());
  await page.mouse.click(box.x + box.width / 2, box.y - 20);
  await sheet.waitFor({ state: "hidden" });
});

test("all devices can be signed out when the list of Access fails", async (t) => {
  const { page, navigate, button } = await openApp(t, phone);
  let asked = "";
  page.on("dialog", (d) => d.accept());
  await page.route("**/access", (route) => {
    asked = route.request().postDataJSON().action;
    return route.fulfill({ status: 503 });
  });
  await navigate("Access");
  await page.getByText("Access unavailable. Try again.").waitFor();
  await button("Account").click();
  await button("Sign out on all devices").click();
  await page.waitForTimeout(200);
  assert.equal(asked, "signOutAll");
});

test("the dock of a computer leaves the save bar of a week free", async (t) => {
  const { page, navigate } = await openApp(t, {
    width: 900,
    items: Array.from({ length: 30 }, (_, i) =>
      block("e" + i, "Entry " + i, on(i % 7), "09:00"),
    ),
  });
  await navigate("Planner");
  await page
    .getByRole("button", { name: /^Plan.*week/ })
    .first()
    .click();
  // The bar shows once there is something to save.
  await unfold(page, "Fill this week");
  await page.getByRole("button", { name: "Add template" }).click();
  const save = page.locator(".weekSave");
  await save.waitFor();
  const dock = (await page.locator(".dock").boundingBox())!;
  const bar = (await save.boundingBox())!;
  assert(bar.y + bar.height <= dock.y);
});
