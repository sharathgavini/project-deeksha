import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today } from "../helpers/app.ts";
import type { Rec } from "../../src/contracts/records.ts";
import { previewJobs } from "../../src/contracts/jobs.ts";
import { sampleJobs } from "../../scripts/sample.ts";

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
