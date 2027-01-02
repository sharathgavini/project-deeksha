import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today, unfold } from "../helpers/app.ts";
import { sampleGif } from "../../scripts/sample.ts";
import { routine } from "../../web/features/planner/schedule.ts";

test("a demonstration is suggested, changed, uploaded or left out", async (t) => {
  const { page, button, navigate, snapshot } = await openApp(t, {
    width: 375,
  });
  const routines = page.getByRole("dialog", { name: "Routines" });

  const category = routines.getByLabel("Category");
  await navigate("Planner");
  const demos = routines.getByRole("group", { name: "Demonstration" });
  const choose = async (at: number, query: string, name: RegExp) => {
    const demo = demos.nth(at);
    await demo.getByRole("button", { name: /^(Change|Choose)$/ }).click();
    await demo.getByLabel("Search demonstrations").fill(query);
    await demo.getByRole("listitem").getByRole("button", { name }).click();
    await demo.getByRole("button", { name: "Done" }).click();
  };
  const file = (buffer: Buffer, name = "drill.gif") => ({
    name,
    mimeType: "image/gif",
    buffer,
  });
  // Gym: an alias, a changed mind, then no animation at all.
  await button("Templates").click();
  await button("Routines").click();
  await button("+ New item").click();
  const name = routines.getByLabel("Name", { exact: true });
  await name.fill("RDL");
  await demos.getByText("Deadlift or hip hinge").waitFor();
  await demos.getByText("Suggested match").waitFor();
  assert.equal(await category.inputValue(), "Gym");
  const bar = await button("Use animation & save").boundingBox();
  assert(bar!.height < 60 && bar!.width > 150);
  await snapshot("demo-suggested");
  await button("Pause").click();
  await button("Replay").click();
  await choose(0, "lunge", /^Lunge/);
  await button("Use animation & save").waitFor();
  await button("Change").click();
  await snapshot("demo-change");
  await button("Clear selection").click();
  await button("Done").click();
  await button("Save").waitFor();
  await choose(0, "hinge", /^Deadlift/);
  // A refused form does not carry the choice over to the next button.
  await name.fill("");
  await button("Save without animation").click();
  await name.fill("RDL");
  await choose(0, "squat", /^Squat/);
  await button("Use animation & save").click();
  await button("Edit item: RDL").click();
  await demos.getByText("Squat", { exact: true }).waitFor();
  await button("Change").click();
  assert(!(await demos.getByLabel("Demonstration file").isVisible()));
  await button("Done").click();
  await choose(0, "hinge", /^Deadlift/);
  await button("Save without animation").click();
  await button("Edit item: RDL").click();
  await demos.getByText("None", { exact: true }).waitFor();
  await button("Cancel").click();
  // Gym: a custom exercise with nothing to suggest and its own file.
  await button("+ New item").click();
  await name.fill("Sled shove");
  await category.selectOption("Gym exercise");
  await demos.getByText("No match for this name").waitFor();
  const picker = demos.getByLabel("Demonstration file");
  await picker.setInputFiles(file(Buffer.from("not a picture")));
  await demos
    .getByRole("alert")
    .getByText(/Choose a GIF/)
    .waitFor();
  await picker.setInputFiles(file(Buffer.alloc(5242881)));
  await demos.getByRole("alert").getByText(/5 MB/).waitFor();
  await picker.setInputFiles(file(sampleGif(), "sled.gif"));
  await demos.locator(".demoNow").getByText("sled.gif").waitFor();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const moving = demos.locator(".demoStage img");
  await moving.waitFor();
  assert(
    await moving.evaluate((el: HTMLImageElement) =>
      el.decode().then(() => el.naturalWidth === 1),
    ),
  );
  // Without motion an upload is one still frame.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await demos.locator(".demoStage canvas").waitFor();
  assert.equal(await moving.count(), 0);
  assert.equal(await button("Pause").count(), 0);
  await page.emulateMedia({ reducedMotion: null });
  await snapshot("demo-upload");
  await button("Use animation & save").click();
  await button("Edit item: Sled shove").waitFor();
});

test("a rehab plan shows its demonstrations and keeps them later", async (t) => {
  const { page, button, agenda, navigate, snapshot } = await openApp(t, {
    width: 375,
    items: routine(today, "Normal"),
  });
  const routines = page.getByRole("dialog", { name: "Routines" });
  const steps = routines.getByLabel("Step", { exact: true });
  const category = routines.getByLabel("Category");
  const name = routines.getByLabel("Name", { exact: true });
  await navigate("Planner");
  await button("Templates").click();
  await button("Routines").click();
  const demos = routines.getByRole("group", { name: "Demonstration" });
  const choose = async (at: number, query: string, name: RegExp) => {
    const demo = demos.nth(at);
    await demo.getByRole("button", { name: /^(Change|Choose)$/ }).click();
    await demo.getByLabel("Search demonstrations").fill(query);
    await demo.getByRole("listitem").getByRole("button", { name }).click();
    await demo.getByRole("button", { name: "Done" }).click();
  };
  const file = (buffer: Buffer, name = "drill.gif") => ({
    name,
    mimeType: "image/gif",
    buffer,
  });
  const loops = (inside: ReturnType<typeof page.getByRole>) =>
    inside
      .locator("li [data-demo]")
      .evaluateAll((all) => all.map((el) => el.getAttribute("data-demo")));
  await button("+ New routine").click();
  await routines.getByLabel("Routine name").fill("Knee rehab");
  const rehabSteps = [
    "Glute bridge",
    "Bird dogs",
    "Flamingo drill",
    "Towel scrunch",
    "Notes",
  ];
  for (const [i, title] of rehabSteps.entries()) {
    if (i) await button("+ Add step").click();
    await steps.nth(i).fill(title);
  }
  await button("Use animation: Glute bridge").click();
  await category.nth(2).selectOption("Rehab exercise");
  await choose(2, "balance", /^Single-leg balance/);
  await category.nth(3).selectOption("Rehab exercise");
  await demos
    .nth(3)
    .getByLabel("Demonstration file")
    .setInputFiles(file(sampleGif(3), "towel.gif"));
  await demos.nth(3).getByText("towel.gif").first().waitFor();
  await category.nth(4).selectOption("Not an exercise");
  await snapshot("demo-routine");
  await button("Save").click();
  await button("Edit item: Bird dogs").waitFor();
  await page.keyboard.press("Escape");
  await navigate("Today");
  const openRehab = agenda.getByRole("button", { name: /^Rehab/ });
  const rehab = page.getByRole("dialog", { name: /^Rehab/ });
  await openRehab.click();
  await rehab.getByLabel("Routine").selectOption("Knee rehab");
  await button("Attach routine").click();
  await rehab.getByText("Flamingo drill").waitFor();
  const planned1 = await loops(rehab);
  assert.deepEqual(planned1.slice(0, 2), ["move:bridge", "move:balance"]);
  assert.match(planned1[2]!, /^file:/);
  assert.equal(planned1.length, 3);
  await rehab.locator("li img").waitFor();
  await snapshot("rehab");
  // The animation sits beside the title and tapping it opens YouTube search.
  const lookUp = rehab.getByRole("link", {
    name: "Search YouTube: Flamingo drill",
  });
  const thumbnail = rehab
    .getByRole("listitem")
    .filter({ hasText: "Flamingo drill" })
    .locator("[data-demo]");
  assert.equal(await rehab.locator("a [data-demo]").count(), 3);
  assert.equal(await lookUp.textContent(), "");
  const beside = await thumbnail.boundingBox();
  const titled = await rehab.getByText("Flamingo drill").boundingBox();
  assert(Math.abs(beside!.y - titled!.y) < 40);
  assert(beside!.x > titled!.x);
  const target = await lookUp.boundingBox();
  assert(target!.width >= 44 && target!.height >= 44);
  const asked: string[] = [];
  await page.context().route("https://www.youtube.com/**", (route) => {
    asked.push(route.request().url());
    return route.fulfill({ body: "Search" });
  });
  const [tab] = await Promise.all([page.waitForEvent("popup"), lookUp.click()]);
  await tab.waitForLoadState();
  assert.deepEqual(asked, [
    "https://www.youtube.com/results?search_query=Flamingo%20drill%20exercise",
  ]);
  await tab.close();
  // One control pauses all of them. Off screen they stop by themselves.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const figure = thumbnail.locator("svg");
  const settles = async (state: string) =>
    page.waitForFunction(
      ([el, state]) =>
        getComputedStyle((el as Element).querySelector(".joint")!)
          .animationPlayState === state,
      [await figure.elementHandle(), state] as const,
    );
  await thumbnail.scrollIntoViewIfNeeded();
  await settles("running");
  await unfold(page, "More actions");
  await button("Pause animations").click();
  await settles("paused");
  await rehab.locator("li canvas").waitFor();
  await unfold(page, "More actions");
  await button("Play animations").click();
  await settles("running");
  const view = page.viewportSize()!;
  await page.setViewportSize({ width: view.width, height: 320 });
  await rehab.getByText("Change routine").scrollIntoViewIfNeeded();
  await settles("paused");
  await page.setViewportSize(view);
  await thumbnail.scrollIntoViewIfNeeded();
  await settles("running");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button("Pause animations").waitFor({ state: "detached" });
  await page.emulateMedia({ reducedMotion: null });
  await page.keyboard.press("Escape");
  // Rename one, change another and confirm the one left open. The plan
  // already saved keeps what it had. A new one gets the new choices.
  await navigate("Planner");
  await button("Templates").click();
  await button("Routines").click();
  await button("Edit item: Glute bridge").click();
  await name.fill("Evening lift");
  await button("Save").click();
  await button("Edit item: Flamingo drill").click();
  await choose(0, "wall", /^Wall sit/);
  await button("Use animation & save").click();
  await button("Edit item: Bird dogs").click();
  await demos.getByText("Suggested match").waitFor();
  await button("Use animation & save").click();
  await button("Edit item: Evening lift").waitFor();
  await page.keyboard.press("Escape");
  await page.reload();
  await navigate("Planner");
  await page
    .getByRole("article")
    .filter({ hasText: "0 of 5 steps" })
    .getByRole("button", { name: /^Rehab/ })
    .click();
  await rehab.getByText("Glute bridge").waitFor();
  assert.deepEqual(await loops(rehab), planned1);
  await rehab.getByText("Change routine").click();
  await rehab.getByLabel("Routine").selectOption("Knee rehab");
  await button("Replace plan").click();
  await rehab
    .getByRole("listitem")
    .filter({ hasText: "Evening lift" })
    .waitFor();
  assert.deepEqual(await loops(rehab), [
    "move:bridge",
    "move:birdDog",
    "move:wallSit",
    planned1[2],
  ]);
  await page.keyboard.press("Escape");
});
