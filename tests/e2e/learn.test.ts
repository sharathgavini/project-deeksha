import assert from "node:assert/strict";
import { test } from "node:test";
import { openApp, today } from "../helpers/app.ts";
import { sampleChanges } from "../../scripts/sample.ts";
import { routine } from "../../web/features/planner/schedule.ts";

test("a missed recall comes back tomorrow, and an attempt adds its minutes", async (t) => {
  const { page, button, navigate, snapshot } = await openApp(t, {
    width: 375,
    records: sampleChanges(today),
  });
  await navigate("Learn");
  await button("What lets a server recognise a repeated request?").click();
  const recall = page.getByRole("dialog", { name: "Recall" });
  assert.equal(await recall.getByText("Idempotency key").count(), 0);
  await snapshot("recall");
  await recall.getByRole("button", { name: "Show answer" }).click();
  await recall.getByText("Idempotency key").waitFor();
  await button("Missed, retry tomorrow").click();
  const topic = page.getByRole("dialog", { name: "Idempotency key" });
  await topic.getByText("Missed · Cue to term").waitFor();
  await button("Log attempt").click();
  await topic.getByLabel("Minutes spent").fill("25");
  await topic.getByLabel("Result").selectOption("Not solved");
  await topic.getByLabel("Help").selectOption("With help");
  await button("Save").click();
  await topic.getByText("Not solved with help · 25 min").waitFor();
  await topic.getByText("25 logged · 30 planned").waitFor();
  await snapshot("topic");
  await page.reload();
  await navigate("Learn");
  await page.getByText("Nothing due today.").waitFor();
});

test("a new topic can be archived and found again", async (t) => {
  const { page, button, navigate, snapshot } = await openApp(t, {
    width: 375,
    records: sampleChanges(today),
  });
  await navigate("Learn");
  await button("+ New topic").click();
  const added = page.getByRole("dialog", { name: "New topic" });
  await added.getByLabel("Subject").fill("DSA");
  await added.getByLabel("Term or topic").fill("Binary search");
  await added.getByLabel("Problem link").fill("https://problems.example/1");
  await snapshot("topic-form");
  await button("Save").click();
  await button(/^Binary search/).click();
  await button("Archive topic").click();
  await button("Restore topic").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await button(/^Binary search/).count(), 0);
  await page.getByLabel("Subject").selectOption("Archived topics");
  await button(/^Binary search/).waitFor();
  await snapshot("learn");
});

test("a study block opens its topic, and recall works in place", async (t) => {
  const { page, button, agenda, snapshot } = await openApp(t, {
    width: 375,
    records: sampleChanges(today),
    items: routine(today, "Normal"),
  });
  const recall = page.getByRole("dialog", { name: "Recall" });
  await agenda.getByRole("button", { name: /^Study/ }).click();
  const study = page.getByRole("dialog", { name: /^Study/ });
  await study.getByLabel("Topic or interview").selectOption("Two pointers");
  await button("Link").click();
  await study.getByRole("region", { name: "Topic: Two pointers" }).waitFor();
  await study.getByRole("region", { name: "Recalls due" }).waitFor();
  await snapshot("study");
  await button("Start recall: Two pointers").click();
  await recall.getByText(/finds a pair in a sorted array/).waitFor();
  await button("Show answer").click();
  await button("Got it").click();
  await study.getByRole("region", { name: "Topic: Two pointers" }).waitFor();
  await button("Remove link: Two pointers").click();
  await study
    .getByRole("region", { name: "Topic: Two pointers" })
    .waitFor({ state: "hidden" });
  await page.keyboard.press("Escape");
});
