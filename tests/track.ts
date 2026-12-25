import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { schema } from "../src/planner.ts";
import {
  trackSchema,
  readRecords,
  writeRecords,
  importRecords,
} from "../src/track.ts";
import {
  canonicalUrl,
  previewJobs,
  validChanges,
  type Change,
  type Rec,
} from "../src/trackTypes.ts";
import {
  calendar,
  instant,
  instants,
  nextRecall,
  stageOf,
} from "../web/track.ts";
import { sampleChanges, sampleJobs } from "../scripts/sample.ts";

async function database() {
  const db = new PGlite();
  await db.exec(
    "CREATE TABLE users(id serial primary key,name text,rev int default 0,data jsonb);CREATE TABLE sessions(owner int,token text,expires timestamptz);INSERT INTO users(name) VALUES('a'),('b')",
  );
  for (let i = 0; i < 2; i++)
    for (const sql of [...schema, ...trackSchema]) await db.query(sql);
  const records = async (owner = 1) =>
    (await db.query<{ records: Rec[] }>(readRecords, [owner])).rows[0].records;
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

test("tracked records reject unknown fields and unsafe values", () => {
  const [posting] = sampleChanges("2026-12-25");
  const round = sampleChanges("2026-12-25").find((c) => c.kind === "round")!;
  const topic = sampleChanges("2026-12-25").find((c) => c.kind === "topic")!;
  assert(validChanges([posting, round, topic]));
  for (const bad of [
    null,
    { ...posting, kind: "job" },
    { ...posting, kind: "constructor" },
    { ...posting, id: "" },
    { ...posting, parent: "x" },
    { ...posting, body: { ...posting.body, role: " " } },
    { ...posting, body: { ...posting.body, extra: 1 } },
    { ...posting, body: { ...posting.body, url: "javascript:alert(1)" } },
    { ...posting, body: { ...posting.body, canonical: "other" } },
    { ...round, parent: null },
    { ...round, body: null },
    { ...round, body: undefined },
    { ...round, body: { ...round.body, zone: "Mars/Base" } },
    { ...round, body: { ...round.body, time: "24:00" } },
    { ...round, body: { ...round.body, minutes: 0 } },
    { ...round, body: { ...round.body, link: "javascript:alert(1)" } },
    { ...topic, body: { ...topic.body, confidence: 6 } },
    { ...topic, body: { ...topic.body, learned: "2026-02-30" } },
  ])
    assert(!validChanges([bad]), JSON.stringify(bad));
  assert(!validChanges([posting, posting]));
  assert(!validChanges([]));
  assert.equal(
    canonicalUrl("http://www.Example.com/jobs/7/?b=2&utm_medium=x&a=1#top"),
    canonicalUrl("https://example.com/jobs/7?a=1&b=2"),
  );
  assert.notEqual(
    canonicalUrl("https://example.com/jobs?id=1"),
    canonicalUrl("https://example.com/jobs?id=2"),
  );
  // Some job sites keep the job in the fragment. Plain anchors still match.
  const routed = [1, 2].map((n) => ({
    role: "Engineer",
    company: "Hashtag",
    provider: "routed",
    externalId: "R-" + n,
    url: "https://jobs.example/#/jobs/" + n,
  }));
  assert.deepEqual(
    previewJobs(routed, []).map((row) => row.state),
    ["New", "New"],
  );
  assert.notEqual(
    canonicalUrl("https://jobs.example/#!/jobs/1"),
    canonicalUrl("https://jobs.example/#!/jobs/2"),
  );
  assert.equal(
    canonicalUrl("https://jobs.example/#/jobs/1/?utm_source=mail"),
    canonicalUrl("https://jobs.example/#/jobs/1"),
  );
  assert.throws(() => previewJobs({ version: 2, jobs: [] }, []));
  assert.deepEqual(
    previewJobs(
      [{ role: "Engineer", company: "" }, sampleJobs.jobs[0]],
      [],
    ).map((row) => row.state),
    ["Invalid", "New"],
  );
});

test("recall follows days 1, 3, 7, 14 and 30 and retries a miss next day", () => {
  const learned = "2026-12-25";
  const log = (day: string, passed: boolean, direction = "Cue to term") =>
    ({
      type: "Recall",
      day,
      passed,
      direction,
      minutes: null,
      note: "",
    }) as const;
  const due = (...logs: ReturnType<typeof log>[]) =>
    nextRecall(learned, logs as any);
  assert.equal(due(), "2026-12-26");
  assert.equal(due(log("2026-12-26", true)), "2026-12-28");
  assert.equal(due(log("2026-12-28", true)), "2027-01-01");
  assert.equal(due(log("2027-01-01", true)), "2027-01-08");
  assert.equal(due(log("2027-01-08", true)), "2027-01-24");
  assert.equal(due(log("2027-01-24", true)), "");
  assert.equal(due(log("2026-12-28", false)), "2026-12-29");
  assert.equal(
    due(log("2026-12-28", false), log("2026-12-29", true)),
    "2027-01-01",
  );
  // One missed direction is enough to retry. A same-day correction clears it.
  assert.equal(
    due(log("2026-12-28", false), log("2026-12-28", true, "Term to cue")),
    "2026-12-29",
  );
  assert.equal(
    due(log("2026-12-28", false), log("2026-12-28", true)),
    "2027-01-01",
  );
  assert.equal(nextRecall("", []), "");
});

test("an interview exports to a calendar at the right moment", () => {
  assert.equal(
    new Date(instant("2026-12-28", "14:30", "Asia/Kolkata")).toISOString(),
    "2026-12-28T09:00:00.000Z",
  );
  assert.equal(
    new Date(instant("2026-07-01", "09:00", "America/New_York")).toISOString(),
    "2026-07-01T13:00:00.000Z",
  );
  const round = sampleChanges("2026-12-25").find(
    (c) => c.kind === "round",
  ) as Rec<"round">;
  const at = (day: string, time: string, zone: string) =>
    validChanges([{ ...round, body: { ...round.body, day, time, zone } }]);
  // Clocks skip these times, so the interview could not happen then.
  assert(!at("2027-03-14", "02:30", "America/New_York"));
  assert(!at("2027-03-28", "02:00", "Europe/Berlin"));
  assert(at("2027-03-14", "01:59", "America/New_York"));
  assert(at("2027-03-14", "03:00", "America/New_York"));
  assert.deepEqual(instants("2027-03-14", "02:30", "America/New_York"), []);
  // A repeated hour names two instants, so the choice must be explicit.
  const repeated = (fold?: string) =>
    validChanges([
      {
        ...round,
        body: {
          ...round.body,
          day: "2027-11-07",
          time: "01:30",
          zone: "America/New_York",
          ...(fold !== undefined && { fold }),
        },
      },
    ]);
  assert(!repeated());
  assert(!repeated("Third"));
  assert(repeated("First"));
  assert(repeated("Second"));
  // An ordinary time has nothing to choose between.
  assert(!validChanges([{ ...round, body: { ...round.body, fold: "First" } }]));
  for (const [fold, start] of [
    ["First", "20271107T053000Z"],
    ["Second", "20271107T063000Z"],
  ] as const) {
    const body = { ...round.body, day: "2027-11-07", time: "01:30", fold };
    const file = calendar(
      { ...round, body: { ...body, zone: "America/New_York" } },
      "Northstar",
    );
    assert(file.includes("\r\nDTSTART:" + start + "\r\n"));
  }
  // Every quarter hour around both changes maps back to the time entered.
  for (const [day, zone, skipped, twice] of [
    ["2027-03-14", "America/New_York", 4, 0],
    ["2027-11-07", "America/New_York", 0, 4],
    ["2027-03-28", "Europe/Berlin", 4, 0],
    ["2027-10-31", "Europe/Berlin", 0, 4],
    ["2027-04-04", "Australia/Lord_Howe", 0, 2],
  ] as const) {
    const counts = [0, 0, 0];
    for (let q = 0; q < 96; q++) {
      const time =
        String(Math.floor(q / 4)).padStart(2, "0") +
        ":" +
        String((q % 4) * 15).padStart(2, "0");
      const found = instants(day, time, zone);
      counts[found.length]++;
      for (const t of found)
        assert.equal(
          new Date(t).toLocaleTimeString("en-GB", {
            timeZone: zone,
            hour: "2-digit",
            minute: "2-digit",
          }),
          time,
        );
    }
    assert.deepEqual(counts, [skipped, 96 - skipped - twice, twice], zone);
  }
  assert(at("2027-03-14", "02:30", "Asia/Kolkata"));
  const text = calendar(
    {
      ...round,
      body: {
        ...round.body,
        title: "Design; part 1, " + "é".repeat(60),
        prep: "Line one\nBEGIN:VALARM",
        day: "2026-12-28",
        time: "23:30",
        minutes: 60,
      },
    },
    "Northstar",
  );
  assert.match(
    text,
    /\r\nDTSTART:20261228T180000Z\r\nDTEND:20261228T190000Z\r\n/,
  );
  assert(text.includes("Design\\; part 1\\,"));
  assert(!text.includes("\r\nBEGIN:VALARM"));
  for (const line of text.split("\r\n"))
    assert(new TextEncoder().encode(line).length <= 75);
});
