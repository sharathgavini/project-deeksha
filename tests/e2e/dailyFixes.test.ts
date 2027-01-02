import assert from "node:assert/strict";
import { test } from "node:test";
import { on, openApp, today, unfold } from "../helpers/app.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { previewJobs } from "../../src/contracts/jobs.ts";
import { sampleGif, sampleJobs } from "../../scripts/sample.ts";
import { block } from "../fixtures/plan.ts";

const posting: Rec = {
  kind: "posting",
  id: "job",
  parent: null,
  archived: false,
  body: previewJobs(sampleJobs.jobs, [])[0].body,
};
const application = (followUp: string, archived = false): Rec => ({
  kind: "application",
  id: "sent",
  parent: "job",
  archived,
  body: {
    channel: "Direct",
    cv: "",
    referral: "",
    contact: "",
    step: "Send portfolio",
    followUp,
    offer: null,
  },
});

test("a due follow-up is on Today and opens Career", async (t) => {
  const { page, button, snapshot, smallTargets } = await openApp(t, {
    width: 375,
    records: [posting, application(today)],
  });
  const row = button("1 follow-up due Career");
  await row.waitFor();
  assert.deepEqual(
    await smallTargets("section[aria-label=Follow-ups] button"),
    [],
  );
  await snapshot("follow-ups");
  await row.click();
  await page.getByRole("table", { name: "Applications" }).waitFor();
});

test("a job whose applications are all archived is Saved again", async (t) => {
  const { page, navigate } = await openApp(t, {
    records: [posting, application("", true)],
  });
  await navigate("Career");
  const rows = page.locator("tbody tr");
  await rows.getByText("Saved").waitFor();
  assert.equal(await rows.count(), 1);
  const stage = page.getByRole("combobox", { name: "Stage" });
  await stage.selectOption("Archived");
  await rows.getByText("Direct").waitFor();
  assert.equal(await rows.count(), 1);
});

const goal = (id: string, target: number, archived: boolean): Rec => ({
  kind: "milestone",
  id,
  parent: null,
  archived,
  body: {
    metric: "weight",
    start: 82,
    target,
    from: on(-14),
    due: on(60),
    exercise: "",
  },
});

test("an archived goal is restored unless its measure has one", async (t) => {
  const app = await openApp(t, {
    width: 375,
    records: [goal("first", 75, true), goal("second", 70, false)],
  });
  const { page, button, navigate, recordsOf, snapshot, smallTargets } = app;
  await navigate("Progress");
  await button("Goals").click();
  await page.getByText("Archived (1)").click();
  const restore = button(/^Restore Body weight/);
  await restore.click();
  await page
    .getByRole("alert")
    .getByText(/Archive the current Body weight goal first/)
    .waitFor();
  assert.deepEqual(await smallTargets("details summary, details button"), []);
  await snapshot("goal-restore");
  const read = async () =>
    (await recordsOf("milestone")).map((r) => [r.id, r.archived]).sort();
  assert.deepEqual(await read(), [
    ["first", true],
    ["second", false],
  ]);
  await page.locator(".pg-grow").click();
  await button("Edit goal").click();
  await button("Archive goal").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await button("Goals").click();
  await page.getByText("Archived (2)").click();
  await restore.first().click();
  await page.locator(".pg-grow").waitFor();
  assert.equal((await read()).filter(([, archived]) => !archived).length, 1);
});

test("a block is skipped from its drawer, and that can be undone", async (t) => {
  const app = await openApp(t, {
    width: 375,
    items: [block("a", "Gym", today, "18:00")],
  });
  const { page, agenda, drawer, itemsOf, smallTargets } = app;
  const status = async () => (await itemsOf())[0].status;
  await agenda.getByRole("button", { name: /^Gym/ }).click();
  await unfold(page, "More actions");
  await drawer.getByRole("button", { name: "Skip", exact: true }).click();
  const undo = drawer.getByRole("button", { name: "Undo skip" });
  await unfold(page, "More actions");
  await undo.waitFor();
  assert.equal(await status(), "Skipped");
  assert.deepEqual(await smallTargets("dialog .actions button"), []);
  await undo.click();
  await unfold(page, "More actions");
  await drawer.getByRole("button", { name: "Skip", exact: true }).waitFor();
  assert.equal(await status(), "Pending");
});

test("a block removed elsewhere can only be restored", async (t) => {
  const app = await openApp(t, {
    items: [block("a", "Gym", today, "18:00")],
  });
  const { agenda, drawer, itemsOf, elsewhere, button } = app;
  await agenda.getByRole("button", { name: /^Gym/ }).click();
  await elsewhere((items) => ({ ...items[0], removed: today }));
  // The first try meets the newer copy, which the screen then takes over.
  await drawer.getByRole("button", { name: "Mark block done" }).click();
  await drawer.getByText("This block was removed.").waitFor();
  for (const name of ["Mark block done", "Edit block", "Skip", "Remove"])
    assert.equal(await button(name).count(), 0, name);
  await drawer.getByRole("button", { name: "Restore", exact: true }).click();
  await drawer.getByRole("button", { name: "Mark block done" }).waitFor();
  const [saved] = await itemsOf();
  assert.deepEqual([saved.removed, saved.status], [undefined, "Pending"]);
});

test("Earlier entries reaches an interview older than every entry", async (t) => {
  const { button, navigate, agenda } = await openApp(t, {
    records: [
      posting,
      application(""),
      {
        kind: "round",
        id: "screen",
        parent: "sent",
        archived: false,
        body: {
          title: "Old screen",
          day: on(-7),
          time: "11:00",
          zone: "Asia/Kolkata",
          minutes: 30,
          link: "",
          interviewer: "",
          prep: "",
          outcome: "Scheduled",
          questions: "",
          feedback: "",
          mistakes: "",
        },
      },
    ],
  });
  await navigate("Planner");
  await button("Earlier entries").click();
  await agenda.getByText(/^Old screen/).waitFor();
});

test("Enter in a library form never assigns a suggested animation", async (t) => {
  const { page, button, navigate, recordsOf } = await openApp(t);
  await navigate("Planner");
  await button("Templates").click();
  await button("Routines").click();
  await button("+ New item").click();
  const form = page.getByRole("form", { name: "New library item" });
  const name = form.getByLabel("Name", { exact: true });
  await name.fill("RDL");
  await form.getByText("Suggested match").waitFor();
  await name.press("Enter");
  await form.getByLabel("Equipment").press("Enter");
  await button("Use animation & save").waitFor();
  assert.deepEqual(await recordsOf("library"), []);
  await button("Use animation & save").press("Enter");
  await button("Edit item: RDL").waitFor();
  assert.match((await recordsOf("library"))[0].body.demo!, /^move:/);
});

test("saving waits for an upload, and a late one changes nothing", async (t) => {
  const { page, button, navigate, recordsOf } = await openApp(t);
  let release = () => {};
  await page.route("**/media?*", async (route) => {
    await new Promise<void>((done) => (release = done));
    await route.continue();
  });
  const upload = async () => {
    await form.getByLabel("Demonstration file").setInputFiles({
      name: "drill.gif",
      mimeType: "image/gif",
      buffer: sampleGif(),
    });
    await form.getByRole("button", { name: "Uploading…" }).waitFor();
  };
  const finish = async () => {
    const answered = page.waitForResponse("**/media?*");
    release();
    await answered;
    await button("Upload your own").waitFor();
  };
  await navigate("Planner");
  await button("Templates").click();
  await button("Routines").click();
  await button("+ New routine").click();
  const form = page.getByRole("form", { name: "New routine" });
  await form.getByLabel("Routine name").fill("Drills");
  const step = form.getByLabel("Step", { exact: true });
  await step.fill("Sled shove");
  await form.getByLabel("Category").selectOption("Gym exercise");
  await upload();
  await button("Save").click();
  await form.getByText("Wait for the upload to finish.").waitFor();
  assert.deepEqual(await recordsOf("routine"), []);
  // Meanwhile the person types on and picks another one. Both stay.
  await step.fill("Sled push");
  const demo = form.getByRole("group", { name: "Demonstration" });
  await demo.getByRole("button", { name: /^(Change|Choose)$/ }).click();
  await demo.getByLabel("Search demonstrations").fill("squat");
  await demo.getByRole("listitem").getByRole("button").first().click();
  const chosen = await demo.locator(".demoNow b").textContent();
  await finish();
  assert.equal(await step.inputValue(), "Sled push");
  assert.equal(await demo.locator(".demoNow b").textContent(), chosen);
});
