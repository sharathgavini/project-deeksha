import assert from "node:assert/strict";
import { test } from "node:test";
import type { Rec } from "../../src/contracts/records.ts";
import { followUpsDue } from "../../web/features/career/followUps.ts";

const row = (
  kind: string,
  id: string,
  parent: string | null,
  body: object,
  archived = false,
) => ({ kind, id, parent, body, archived }) as Rec;
const job = (id: string, followUp: string, stage = "", archived = false) => [
  row("posting", "p" + id, null, {}),
  row("application", id, "p" + id, { followUp }, archived),
  ...(stage ? [row("stage", "s" + id, id, { stage, day: "2026-03-01" })] : []),
];

test("follow-ups due are those of applications still in play", () => {
  const records = [
    ...job("today", "2026-03-18"),
    ...job("late", "2026-03-01", "Hold"),
    ...job("later", "2026-03-19"),
    ...job("none", ""),
    ...job("accepted", "2026-03-18", "Accepted"),
    ...job("rejected", "2026-03-18", "Rejected"),
    ...job("withdrawn", "2026-03-18", "Withdrawn"),
    ...job("archived", "2026-03-18", "", true),
    row("posting", "old", null, {}, true),
    row("application", "ofOld", "old", { followUp: "2026-03-18" }),
  ];
  assert.deepEqual(
    followUpsDue(records, "2026-03-18").map((a) => a.id),
    ["today", "late"],
  );
});
