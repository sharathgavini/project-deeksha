import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today } from "../helpers/app.ts";
import { previewJobs } from "../../src/contracts/jobs.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { sampleChanges, sampleJobs } from "../../scripts/sample.ts";

const { jobs } = sampleJobs;
const keystone: Rec = {
  kind: "posting",
  id: "keystone",
  parent: null,
  archived: false,
  body: previewJobs(jobs, [])[0].body,
};

test("roles are filtered, and closing details returns to the row", async (t) => {
  const { page, navigate, snapshot } = await openApp(t, {
    width: 375,
    records: sampleChanges(today),
  });
  await navigate("Career");
  const referral = page.getByRole("button", {
    name: /Northstar, Referral/,
  });
  const direct = page.getByRole("button", { name: /Northstar, Direct/ });
  const drawer = page.getByRole("dialog", {
    name: "Senior Platform Engineer",
  });
  const query = page.getByRole("searchbox");
  const stage = page.getByRole("combobox", { name: "Stage" });
  for (const width of [1320, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await referral.waitFor();
    await snapshot("career-" + width);
    await query.fill("northstar");
    await stage.selectOption("Offer");
    await page.getByText("No matching roles").waitFor();
    await stage.selectOption({ label: "All stages" });
    assert.equal(await page.locator("tbody tr").count(), 2);
    await referral.press("Enter");
    await drawer.getByText(/Rohan Das/).waitFor();
    await snapshot("rounds-" + width);
    await drawer.getByRole("button", { name: /Direct/ }).press("Enter");
    await drawer.getByText("Portfolio review").waitFor();
    assert.equal(await drawer.getByText("Technical screening").count(), 0);
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    assert(await referral.evaluate((el) => document.activeElement === el));
    await direct.click();
    await drawer.getByText("Portfolio review").waitFor();
    await drawer.getByRole("button", { name: "Close details" }).click();
    await query.fill("");
  }
  await page.getByRole("button", { name: "Career entries" }).click();
  await page.getByText("+ New entry").waitFor();
});

test("jobs are imported once", async (t) => {
  const { page, button, navigate, snapshot } = await openApp(t, {
    width: 375,
    records: sampleChanges(today),
  });
  await navigate("Career");
  await button("Import jobs").click();
  const importer = page.getByRole("dialog", { name: "Import jobs" });
  const paste = importer.getByLabel("Or paste JSON");
  await paste.fill("{");
  await importer.getByText("This is not valid JSON.").waitFor();
  await paste.fill(JSON.stringify(sampleJobs));
  await importer.getByRole("button", { name: "Import 2 new" }).click();
  await importer.getByText("2 jobs added.").waitFor();
  await paste.fill(" " + JSON.stringify(sampleJobs));
  assert.equal(await importer.getByText("Already saved").count(), 2);
  assert(
    await importer.getByRole("button", { name: "No new jobs" }).isDisabled(),
  );
  await snapshot("import");
  await page.keyboard.press("Escape");
});

test("an application keeps its draft, its rounds and their time zones", async (t) => {
  const { page, button, navigate, snapshot } = await openApp(t, {
    width: 375,
    records: [keystone],
  });
  await navigate("Career");

  await page.getByRole("button", { name: /Keystone, not applied/ }).click();
  const details = page.getByRole("dialog", {
    name: "Senior Platform Engineer",
  });
  await button("+ New application").click();
  await details.getByLabel("CV version").fill("Platform v4");
  await page.route("**/track", (route) => route.fulfill({ status: 409 }));
  await button("Save").click();
  await details.getByText(/Conflict/).waitFor();
  // Removed only now. Dropping it while the app reloads loses that request.
  await page.unroute("**/track");
  await snapshot("application-form");
  await button("Save").click();
  await details.getByText("Platform v4").waitFor();
  assert(await details.evaluate((el) => el.contains(document.activeElement)));
  await button("+ Add round").click();
  await details.getByLabel("Round", { exact: true }).fill("Coding round");
  await details.getByLabel("Date", { exact: true }).fill("2035-07-01");
  await details.getByLabel("From", { exact: true }).fill("09:00");
  await details.getByLabel("Time zone").fill("Mars/Base");
  await button("Save").click();
  await details.getByText(/Enter a time zone/).waitFor();
  await details.getByLabel("Time zone").fill("America/New_York");
  await details.getByLabel("Date", { exact: true }).fill("2035-03-11");
  await details.getByLabel("From", { exact: true }).fill("02:30");
  await button("Save").click();
  await details.getByText(/02:30 does not exist/).waitFor();
  await details.getByLabel("Date", { exact: true }).fill("2035-11-04");
  await details.getByLabel("From", { exact: true }).fill("01:30");
  await button("Save").click();
  await details.getByText(/01:30 happens twice/).waitFor();
  await details
    .getByLabel("Which 01:30?")
    .selectOption({ label: "Second, 12:00 IST" });
  await snapshot("repeated-time");
  await button("Save").click();
  await details.getByText(/second 01:30.*12:00 IST/).waitFor();
  await button("Edit round: Coding round").click();
  assert.equal(await details.getByLabel("Which 01:30?").inputValue(), "Second");
  await details.getByLabel("Date", { exact: true }).fill("2035-07-01");
  await details.getByLabel("From", { exact: true }).fill("09:00");
  await details.getByLabel("Mistakes").fill("Missed the empty input");
  await snapshot("round-form");
  await button("Save").click();
  await details.getByText(/18:30 IST/).waitFor();
  const download = page.waitForEvent("download");
  await button("Calendar file").click();
  assert.equal(
    (await download).suggestedFilename(),
    "interview-2035-07-01.ics",
  );
  await button("Review this mistake").click();
  assert.equal(
    await details.getByLabel("Mistakes").inputValue(),
    "Missed the empty input",
  );
  await details.getByLabel("Term or topic").fill("Empty input");
  await button("Save").click();
  await details.getByText("In Learn as “Empty input”").waitFor();
  await button("+ Add stage").click();
  await details
    .getByRole("combobox", { name: "Stage" })
    .selectOption("Interviewing");
  await button("Save").click();
  await button("Edit stage: Interviewing").waitFor();
  await button("Archive round: Coding round").click();
  await details.getByText("Archived (1)").click();
  await button("Restore Coding round").click();
  await button("Edit round: Coding round").waitFor();
  await snapshot("application");
  await page.reload();
  await navigate("Career");
  await page.getByRole("button", { name: /Keystone, Direct/ }).click();
  await details.getByText("Coding round").waitFor();
  await page.keyboard.press("Escape");
  await navigate("Learn");
  await button(/^Empty input/).waitFor();
});

test("offers are compared, two from one company apart", async (t) => {
  const { page, button, navigate, snapshot } = await openApp(t, {
    width: 375,
    records: sampleChanges(today),
  });
  await navigate("Career");
  await button("Compare offers").click();
  const offers = page.getByRole("dialog", { name: "Compare offers" });
  await offers.getByText("₹56,00,000 + unknown").waitFor();
  assert.equal(await offers.getByText("Not given").count(), 2);
  await snapshot("offers");
  await page.keyboard.press("Escape");
  // A second offer from the same company keeps its own label.
  await page.getByRole("button", { name: /Forma Labs, Direct/ }).click();
  await button("+ New application").click();
  const forma = page.getByRole("dialog", {
    name: "Staff Backend Engineer",
  });
  await forma.getByLabel("Channel").selectOption("Recruiter");
  await forma.locator("summary").click();
  await forma.getByLabel("Base per year").fill("5100000");
  await button("Save").click();
  await button("Edit application").waitFor();
  await page.keyboard.press("Escape");
  await button("Compare offers").click();
  for (const name of [
    /Forma Labs, Staff Backend Engineer.*Application 1 of 2 · Direct/,
    /Forma Labs, Staff Backend Engineer.*Application 2 of 2 · Recruiter/,
  ])
    assert.equal(await offers.getByRole("region", { name }).count(), 1);
  await snapshot("same-company");
  await page.keyboard.press("Escape");
});
