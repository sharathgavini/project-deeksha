import { dueOf } from "../../web/features/learn/schedule.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleChanges, sampleJobs } from "../../scripts/sample.ts";
import { previewJobs } from "../../src/contracts/jobs.ts";
import {
  validChanges,
  type Change,
  type Rec,
} from "../../src/contracts/records.ts";
import { importRecords, writeRecords } from "../../src/planning/records.ts";
import { stageOf } from "../../web/features/career/applications.ts";
import { createDatabase, savedBy } from "../helpers/database.ts";

async function database() {
  const db = await createDatabase();
  const records = async (owner = 1) => (await savedBy(db, owner)).records;
  const save = async (rev: number, changes: Change[], owner = 1) => {
    assert(validChanges(changes));
    return (await db.query(writeRecords, [JSON.stringify(changes), owner, rev]))
      .rows.length;
  };
  const load = async (rev: number, input: unknown, owner = 1) =>
    (
      await db.query<{ rev: number; added: Rec[] }>(importRecords, [
        JSON.stringify(
          previewJobs(input, [])
            .filter((row) => row.state === "New")
            .map((row, i) => ({ id: "job-" + rev + "-" + i, body: row.body })),
        ),
        owner,
        rev,
      ])
    ).rows[0];
  return { db, records, save, load };
}

test("importing the same jobs twice adds nothing and keeps edited notes", async () => {
  const { db, records, save, load } = await database();
  try {
    const first = await load(0, sampleJobs);
    assert.equal(first.added.length, sampleJobs.jobs.length);
    const [job] = await records();
    assert.equal(
      await save(1, [
        { ...job, body: { ...job.body, notes: "Ask about on-call" } } as Change,
      ]),
      1,
    );
    assert.equal((await load(2, sampleJobs)).added.length, 0);
    const after = await records();
    assert.equal(after.length, sampleJobs.jobs.length);
    assert.equal((after[0] as Rec<"posting">).body.notes, "Ask about on-call");
    // The same page with tracking parameters, and the same ID with a new page.
    const variants = {
      version: 1,
      jobs: [
        {
          ...sampleJobs.jobs[0],
          provider: "",
          externalId: "",
          url: sampleJobs.jobs[0].url + "/?utm_source=mail#apply",
        },
        { ...sampleJobs.jobs[0], url: "https://jobs.example/moved" },
      ],
    };
    assert.equal((await load(3, variants)).added.length, 0);
    assert.deepEqual(
      previewJobs(variants, after).map((row) => row.state),
      ["Already saved", "Already saved"],
    );
    const routed = [1, 2].map((n) => ({
      ...sampleJobs.jobs[0],
      externalId: "R-" + n,
      url: "https://jobs.example/#/jobs/" + n + "?utm_source=mail",
    }));
    assert.equal((await load(4, routed)).added.length, 2);
    assert.equal((await load(5, routed)).added.length, 0);
    // Another account can import the same posting.
    assert.equal(
      (await load(0, sampleJobs, 2)).added.length,
      sampleJobs.jobs.length,
    );
  } finally {
    await db.close();
  }
});

test("two applications to one posting keep separate stages and rounds", async () => {
  const { db, records, save } = await database();
  try {
    assert.equal(await save(0, sampleChanges("2026-12-25")), 1);
    let all = await records();
    const applications = all.filter(
      (r) => r.kind === "application" && r.parent === "northstar",
    );
    assert.equal(applications.length, 2);
    const rounds = (parent: string) =>
      all.filter((r) => r.kind === "round" && r.parent === parent);
    assert.equal(rounds("northstar-referral").length, 3);
    assert.equal(rounds("northstar-direct").length, 1);
    assert.equal(
      stageOf(all, "northstar-referral")?.body.stage,
      "Interviewing",
    );
    const [round] = rounds("northstar-referral") as Rec<"round">[];
    const before = rounds("northstar-direct");
    await save(1, [
      { ...round, body: { ...round.body, outcome: "Passed" } },
      {
        kind: "stage",
        id: "offer",
        parent: "northstar-referral",
        archived: false,
        body: { stage: "Offer", day: "2026-12-26", note: "" },
      },
    ]);
    all = await records();
    assert.equal(stageOf(all, "northstar-referral")?.body.stage, "Offer");
    assert.equal(stageOf(all, "northstar-direct")?.body.stage, "Withdrawn");
    assert.deepEqual(rounds("northstar-direct"), before);
    // Stale revisions change nothing, and a failed change set is all or nothing.
    assert.equal(await save(1, [{ ...round, archived: true }]), 0);
    await assert.rejects(
      save(2, [
        { ...round, archived: true },
        { ...before[0], id: "stray", parent: "missing" } as Change,
      ]),
    );
    assert.deepEqual(await records(), all);
    // A parent belonging to another account is not reachable.
    await assert.rejects(save(0, [{ ...round, id: "theft" }], 2));
    assert.deepEqual(await records(2), []);
  } finally {
    await db.close();
  }
});

test("correcting practice preserves both log IDs and recalculates the next recall after reload", async (t) => {
  const { db, records, save } = await database();
  t.after(() => db.close());
  const initial = sampleChanges("2026-03-01");
  const attempt = initial.find(
    (r) => r.kind === "log" && r.id === "two-pointers-1",
  ) as Rec<"log">;
  const recall: Rec<"log"> = {
    ...attempt,
    id: "late",
    body: {
      ...attempt.body,
      day: "2026-04-10",
      time: "10:45",
      type: "Recall",
      passed: false,
      direction: "Cue to term",
      minutes: null,
    },
  };
  assert.equal(await save(0, [...initial, recall]), 1);
  const corrected = [
    { ...attempt, body: { ...attempt.body, minutes: 15, independent: false } },
    { ...recall, body: { ...recall.body, passed: true } },
  ];
  assert.equal(await save(1, corrected), 1);
  const loaded = await records();
  const logs = loaded.filter(
    (r) => r.kind === "log" && r.parent === "two-pointers",
  );
  assert.deepEqual(logs, corrected);
  const topic = loaded.find(
    (r) => r.kind === "topic" && r.id === "two-pointers",
  ) as Rec<"topic">;
  assert.equal(dueOf(loaded, topic), "2026-05-10");
});
