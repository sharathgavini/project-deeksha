import assert from "node:assert/strict";
import { test } from "node:test";
import { validChanges, type Rec } from "../../src/contracts/records.ts";
import {
  emptyContent,
  isOverdue,
  planItems,
  shotsFrom,
} from "../../web/features/create/plans.ts";

const own = { parent: "film", archived: false };
const film: Rec<"content"> = {
  ...{ kind: "content", id: "film", parent: null, archived: false },
  body: emptyContent("Film"),
};
const post = (id: string, day: string, published = ""): Rec<"post"> => ({
  ...{ kind: "post", id, ...own },
  body: { platform: "YouTube", day, time: "", published, link: "", note: "" },
});
const shoot = (id: string, day: string, done = false): Rec<"session"> => ({
  ...{ kind: "session", id, ...own },
  body: { type: "Shoot", day, time: "06:00", minutes: 60, done, note: "" },
});

test("only what is open and has a day comes to Today, never of archived content", () => {
  const records = [
    film,
    shoot("s1", "2026-03-18"),
    shoot("s2", "2026-03-18", true),
    post("p1", "2026-03-17"),
    post("p2", "2026-03-17", "2026-03-18"),
    post("p3", ""),
    { ...shoot("s3", "2026-03-18"), archived: true },
  ];
  assert.deepEqual(
    planItems(records).map((i) => [i.id, i.title, i.date]),
    [
      ["post-p1", "Post on YouTube · Film", "2026-03-17"],
      ["session-s1", "Shoot · Film", "2026-03-18"],
    ],
  );
  assert.deepEqual(
    planItems([{ ...film, archived: true }, ...records.slice(1)]),
    [],
  );
});

test("a post is overdue from the day after until it is published", () => {
  assert(!isOverdue(post("p", "2026-03-18"), "2026-03-18"));
  assert(isOverdue(post("p", "2026-03-18"), "2026-03-19"));
  assert(!isOverdue(post("p", "2026-03-18", "2026-03-20"), "2026-03-21"));
  assert(!isOverdue(post("p", ""), "2026-03-19"));
});

test("a changed shot list keeps the ticks of the lines that stay", () => {
  const wide = { text: "Wide", done: true };
  assert.deepEqual(
    shotsFrom("Close\n\n Wide \nWide", [wide, { text: "Pan", done: true }]),
    [{ text: "Close", done: false }, wide, { text: "Wide", done: false }],
  );
});

test("a session needs a day and a post needs a platform", () => {
  assert(validChanges([film, shoot("s", "2026-03-18"), post("p", "")]));
  assert(!validChanges([shoot("s", "")]));
  const { body, ...rest } = post("p", "");
  assert(!validChanges([{ ...rest, body: { ...body, platform: " " } }]));
  assert(!validChanges([{ ...shoot("s", "2026-03-18"), parent: null }]));
});
