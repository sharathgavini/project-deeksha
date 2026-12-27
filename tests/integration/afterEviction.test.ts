import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import type { Account } from "../../src/contracts/api.ts";
import type { HistoryRequest, Page, Ref } from "../../src/contracts/history.ts";
import type { Item } from "../../src/contracts/plan.ts";
import type { Rec } from "../../src/contracts/records.ts";
import {
  afterSave,
  claimOf,
  merged,
  opened,
  keyOf,
  type Held,
} from "../../web/app/historyState.ts";
import { appointments } from "../../web/features/career/applications.ts";
import { day, monday, shift } from "../../web/shared/dates.ts";
import { lifted, logsOf, planOf } from "../fixtures/replaced.ts";
import { item, make } from "../fixtures/training.ts";
import { fill } from "../helpers/database.ts";
import { startServer } from "../helpers/server.ts";

// A screen of old rows is open, something is saved from it, and its answer then
// leaves. The page has to show what the server would send for the saved rows.
const today = day();
const from = shift(monday(today), -49);
const old = shift(from, -14);

async function saveFrom(
  t: TestContext,
  rows: { items?: Item[]; records?: Rec[] },
  request: HistoryRequest,
  saved: { items?: Item[]; records?: Rec[] },
) {
  const server = await startServer();
  t.after(server.stop);
  const cookie = await server.join("ann");
  const ask = async <T>(path: string, body: object): Promise<T> => {
    const answer = await server.call(path, body, cookie);
    assert.equal(answer.status, 200, path);
    return answer.json();
  };
  await fill(server.db, 1, rows);
  const before = opened(await ask<Account>("read", { from }));
  const page = await ask<Page>("history", request);
  const held: Held = {
    ...before,
    scopes: { [keyOf(request)]: { request, pages: [page], failed: false } },
  };
  const refs: Ref[] = [
    ...(saved.items ?? []).map(({ id }) => ({ kind: "entry" as const, id })),
    ...(saved.records ?? []).map(({ kind, id }) => ({ kind, id })),
  ];
  const { items, records: changes } = saved;
  const answer = await ask<{ rev: number }>("save", {
    ...claimOf(held, refs),
    data: { items: items ?? [], modes: {} },
    ...(changes && { changes }),
  });
  const now = merged({
    ...afterSave(held, { ...saved, ...answer }),
    scopes: {},
  });
  const read = await ask<Account>("read", { from, keep: refs });
  const byId = <T extends { id: string }>(list: T[]) =>
    list.toSorted((a, b) => (a.id < b.id ? -1 : 1));
  assert.deepEqual(byId(now.items), byId(read.data!.items));
  assert.deepEqual(byId(now.records), byId(read.records));
  return now;
}

test("an interview of an old application stays on the agenda", async (t) => {
  const interviewing = (id: string, date: string) =>
    make("stage", id, { stage: "Interviewing", day: date, note: "" }, "app");
  const { records } = await saveFrom(
    t,
    {
      records: [
        make("posting", "job", {
          ...{ role: "Engineer", company: "Forma", city: "", work: "" },
          ...{
            pay: "",
            provider: "",
            source: "",
            externalId: "",
            url: "https://jobs.example/a",
          },
          ...{ canonical: "jobs.example/a", description: "", gaps: "" },
          notes: "",
        }),
        make(
          "application",
          "app",
          {
            ...{ channel: "Direct", cv: "", referral: "", contact: "" },
            ...{ step: "", followUp: "", offer: null },
          },
          "job",
        ),
        interviewing("first", old),
      ],
    },
    { view: "career" },
    {
      records: [
        make(
          "round",
          "round",
          {
            ...{ title: "System design", day: shift(today, 1), time: "10:00" },
            ...{ zone: "Asia/Kolkata", minutes: 60, link: "", interviewer: "" },
            ...{ prep: "", outcome: "Scheduled", questions: "", feedback: "" },
            mistakes: "",
          },
          "app",
        ),
        interviewing("again", today),
      ],
    },
  );
  assert.equal(appointments(records).length, 1);
});

const [block, moved] = [item("block", old), item("moved", old)];
const routine = make("routine", "routine", {
  title: "Gym",
  area: "Health",
  objective: "",
  steps: [{ item: "Squat", amount: "", minutes: null }],
});
const plan = planOf("plan", block, "Gym", ["Squat"]);
const agenda: HistoryRequest = {
  ...{ view: "period", lanes: ["agenda"], from: old, to: old },
};

test("a log of today in an old session keeps its session", async (t) => {
  await saveFrom(t, { items: [block], records: [routine, plan] }, agenda, {
    records: logsOf(plan, today, [{ sets: lifted(50) }]),
  });
});

test("an old block that moves to today brings its routine", async (t) => {
  await saveFrom(
    t,
    {
      items: [moved],
      records: [routine, planOf("press", moved, "Gym", ["Press"])],
    },
    agenda,
    { items: [{ ...moved, date: today }] },
  );
});
