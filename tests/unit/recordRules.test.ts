import assert from "node:assert/strict";
import { test } from "node:test";
import { sampleChanges, sampleJobs } from "../../scripts/sample.ts";
import { canonicalUrl } from "../../src/contracts/career.ts";
import { previewJobs } from "../../src/contracts/jobs.ts";
import { validChanges, type Rec } from "../../src/contracts/records.ts";
import { instant, instants } from "../../src/contracts/zones.ts";
import { calendar } from "../../web/features/career/calendar.ts";
import { nextRecall } from "../../web/features/learn/schedule.ts";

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
  assert.equal(due(log("2027-01-24", true)), "2027-02-23");
  assert.equal(due(log("2027-02-23", true)), "2027-03-25");
  assert.equal(due(log("2027-04-20", true)), "2027-05-20");
  assert.equal(due(log("2027-04-20", false)), "2027-04-21");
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
