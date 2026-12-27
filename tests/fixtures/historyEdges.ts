// Records placed exactly on the first day of what a page loads, each with its
// other half on the other side. Every edge gets blocks and IDs of its own, so
// several can go into one account.
import type { Data, Item } from "../../src/contracts/plan.ts";
import type { Bodies, Kind, Rec } from "../../src/contracts/records.ts";
import { shift } from "../../web/shared/dates.ts";
import { lifted, logsOf, planOf, session } from "./replaced.ts";

export type Account = Pick<Data, "items" | "modes"> & { records: Rec[] };

function record<K extends Kind>(
  kind: K,
  id: string,
  body: Bodies[K],
  parent: string | null = null,
  archived = false,
): Rec {
  return { kind, id, parent, archived, body } as Rec;
}
const names = ["press", "row", "bridge", "clam", "swing", "carry", "dip"];
const gone = "retired-press";

// What the edges below refer to, once for each account. Two exercises have
// no category in their plans, as in plans of the first versions. In the plan of
// the retired one it was left blank, which is an answer of its own.
export const edgeLibrary = (): Rec[] => [
  ...[...names, gone].map((id) =>
    record(
      "library",
      id,
      {
        title: "Edge " + id,
        instructions: "",
        link: "",
        amount: "",
        minutes: null,
        ...((id === "swing" || id === gone) && { category: "Gym" as const }),
      },
      null,
      id === gone,
    ),
  ),
  record("routine", "routine", {
    title: "Edge routine",
    area: "Health",
    objective: "",
    steps: [{ item: "press", amount: "", minutes: null }],
  }),
];

// Goals of a lift that rests, one that is trained, and one from the middle of a
// week on.
export const edgeGoals = (midweek: string): Rec[] =>
  (
    [
      ["strength", 40, 80, "2025-01-08", "dip"],
      ["strength", 30, 60, "2024-06-01", "bench-press"],
      ["cycling", 20, 90, midweek, ""],
      ["sleep", 400, 480, "2025-03-01", ""],
    ] as const
  ).map(([metric, start, target, from, exercise]) =>
    record("milestone", `goal-${metric}-${exercise || from}`, {
      metric,
      start,
      target,
      from,
      due: "2027-01-01",
      exercise,
    }),
  );

export function edgesOf(edge: string): Account {
  const items: Item[] = [];
  const records: Rec[] = [];
  const name = (id: string) => `edge-${edge}-${id}`;
  const on = (days: number) => shift(edge, days);
  const add = (...args: Parameters<typeof record>) =>
    records.push(record(...args));
  const block = (id: string, days: number) => {
    const item = { ...session(name(id), on(days)), note: "At the edge" };
    items.push(item);
    return item;
  };
  const task = (id: string, day: string, more: Partial<Item> = {}) =>
    items.push({
      id: name(id),
      title: id,
      area: "Create",
      date: day,
      time: "",
      status: "Done",
      note: "",
      ...more,
    });

  // Plans that were replaced, with work on both sides of the edge.
  for (const category of ["Gym", "Rehab"] as const) {
    const own = (id: string) => category + "-" + id;
    const pair = category === "Gym" ? ["press", "row"] : ["bridge", "clam"];
    const plan = (
      id: string,
      entry: Pick<Item, "id" | "date">,
      archived = false,
      steps = pair,
    ) => {
      const made = planOf(name(own(id)), entry, category, steps, archived);
      records.push(made);
      return made;
    };
    const log = (...args: Parameters<typeof logsOf>) =>
      records.push(...logsOf(...args));

    // Replaced the day before the edge, and done again a day late.
    const late = block(own("late"), -1);
    log(plan("late-old", late, true), on(-1), [{ sets: lifted(61) }, null]);
    log(plan("late-new", late), on(0), [
      { sets: lifted(51) },
      { state: "Partial", sets: lifted(20) },
    ]);
    // The other way round: the replaced plan holds the late work.
    const back = block(own("back"), -1);
    log(plan("back-old", back, true), on(0), [{ sets: lifted(62) }]);
    log(plan("back-new", back), on(-1), [null, { sets: lifted(21) }]);
    // Done, then moved over the edge, given a new plan and done again.
    const moved = block(own("moved"), 0);
    log(plan("moved-old", { ...moved, date: on(-1) }, true), on(-1), [
      { sets: lifted(63) },
      { state: "Skipped" },
    ]);
    log(plan("moved-new", moved), on(0), [{ sets: lifted(53) }]);
    // Planned for the edge and moved far back, with work on the edge.
    const far = block(own("far"), -30);
    log(plan("far-old", { ...far, date: on(1) }, true), on(0), [
      { sets: lifted(64) },
    ]);
    plan("far-new", far);
    // Done long before its block, which is inside.
    const early = block(own("early"), 2);
    log(plan("early-old", { ...early, date: on(-40) }, true), on(-40), [
      { sets: lifted(65) },
      { state: "Partial" },
    ]);
    log(plan("early-new", early), on(2), [{ state: "Partial" }]);
    // Logs that were removed, one on each side.
    const removed = block(own("removed"), 0);
    log(plan("removed", removed), on(0), [{ sets: lifted(299) }, {}]);
    records.push(
      ...records.splice(-2).map((r) => ({ ...r, archived: true }) as Rec),
    );
    // A late log that was removed. Its block still shows it.
    const lost = block(own("lost"), -1);
    log(plan("lost", lost), on(0), [{ sets: lifted(298) }]);
    records.push({ ...records.pop()!, archived: true });
    // Replaced before anything was done in it.
    const unused = block(own("unused"), 0);
    log(plan("unused-old", unused, true), on(-1), [
      { state: "Pending" },
      { state: "Skipped" },
    ]);
    // One plan done over both days, holding an exercise twice.
    const twice = block(own("twice"), -1);
    const both = plan("twice", twice, false, [pair[0], pair[0]]);
    log(both, on(-1), [{ sets: lifted(40) }]);
    log(both, on(0), [null, { sets: lifted(42) }]);
  }
  // Exercises without a category in the plan, and one that changed it.
  const uncategorised = block("uncategorised", 0);
  const plain = planOf(name("plain"), uncategorised, "Gym", [
    "swing",
    "carry",
    "press",
    gone,
  ]);
  plain.body.steps = plain.body.steps.map(({ category, ...step }, i) => ({
    ...step,
    ...(i === 2 && { category: "Rehab" as const }),
    ...(i === 3 && { category: "" as const }),
  }));
  records.push(
    plain,
    ...logsOf(
      plain,
      on(-1),
      [16, 17, 18, 19].map((load) => ({ sets: lifted(load) })),
    ),
  );

  // A lift that had a load long ago and none since.
  for (const [id, days, load] of [
    ["heavy", -70, 10],
    ["light", 3, null],
  ] as const) {
    const plan = planOf(name(id), block(id, days), "Gym", ["dip"]);
    const sets = [{ reps: 12, load, unit: "kg" as const, seconds: null }];
    records.push(plan, ...logsOf(plan, on(days), [{ sets }]));
  }

  // Rides, targets and symptoms of a block on the other side.
  const riding = { time: "", power: null, note: "" };
  const before = block("ride-before", -1);
  const after = block("ride-after", 0);
  for (const [id, days, entry] of [
    ["ride-1", 0, before.id],
    ["ride-2", -1, before.id],
    ["ride-3", -2, after.id],
    ["ride-4", 0, after.id],
    ["ride-5", 0, ""],
  ] as const)
    add("ride", name(id), {
      ...riding,
      day: on(days),
      km: id === "ride-5" ? null : 10 + days,
      minutes: id === "ride-4" ? null : 31,
      entry,
    });
  for (const [entry, day] of [
    [before.id, on(0)],
    [after.id, on(-1)],
  ])
    add("rideTarget", "target-" + entry, {
      entry,
      day,
      km: 30,
      minutes: null,
      power: null,
      note: "",
    });
  for (const [id, days, entry] of [
    ["symptom-1", -1, after.id],
    ["symptom-2", 0, before.id],
  ] as const)
    add("symptom", name(id), {
      day: on(days),
      time: "",
      area: "Edge " + id,
      type: "Pain",
      severity: null,
      when: "",
      entry,
      note: "",
    });

  // Meals eaten on another day than they were planned for. The last log of each
  // was removed.
  const food = [
    {
      name: "Edge oats",
      quantity: 50,
      unit: "g" as const,
      kcal: 190,
      protein: null,
      carbs: 33,
      fat: 3.5,
      fibre: 5,
    },
  ];
  const eaten = { time: "", slot: "Lunch", portions: 1, note: "" } as const;
  for (const [id, planned, days, archived] of [
    ["ahead", -1, 0, false],
    ["behind", 0, -1, false],
    ["removed", 0, -2, true],
  ] as const) {
    const base = { ...eaten, title: "Edge " + id, items: food };
    add("meal", name("meal-" + id), { ...base, day: on(planned), steps: "" });
    for (const at of [days, days + 14])
      add(
        "food",
        name(`food-${id}-${at}`),
        { ...base, day: on(at) },
        name("meal-" + id),
        archived,
      );
  }
  add(
    "meal",
    name("meal-gone"),
    { ...eaten, title: "Gone", items: food, day: on(0), steps: "" },
    null,
    true,
  );
  add(
    "food",
    name("food-of-gone"),
    { ...eaten, title: "Gone", items: food, day: on(-1) },
    name("meal-gone"),
  );

  // Two recalls on the last day of a topic, both sides, and one removed later.
  const topic = (id: string) =>
    add("topic", name(id), {
      subject: "Edges",
      title: id,
      cue: "Why?",
      learned: on(-60),
      minutes: null,
      confidence: null,
      notebook: "",
      link: "",
      mistakes: "",
    });
  const recall = (
    id: string,
    topicId: string,
    day: string,
    more: Partial<Bodies["log"]> = {},
    archived = false,
  ) =>
    add(
      "log",
      name(id),
      {
        type: "Recall",
        day,
        passed: true,
        independent: true,
        direction: "Cue to term",
        minutes: null,
        note: "",
        ...more,
      },
      name(topicId),
      archived,
    );
  for (const [id, days] of [
    ["topic-in", 0],
    ["topic-out", -1],
  ] as const) {
    topic(id);
    recall(id + "-a", id, on(days), { passed: false });
    recall(id + "-b", id, on(days), { direction: "Term to cue" });
    recall(id + "-c", id, on(days));
    recall(id + "-old", id, on(-5), { passed: false });
    recall(id + "-gone", id, on(1), { passed: false }, true);
    recall(id + "-try", id, on(-20), { type: "Attempt", direction: "" });
  }
  topic("topic-missed");
  recall("missed-old", "topic-missed", on(-1), { passed: false });
  recall("missed-try", "topic-missed", on(3), { type: "Attempt" });
  topic("topic-tried");
  recall("tried", "topic-tried", on(-50), { type: "Attempt", direction: "" });
  topic("topic-untouched");

  // Applications whose first interview is on the other side of the edge.
  const job = (id: string, archived = false) => {
    const url = "https://edge.example/" + edge + "/" + id;
    add(
      "posting",
      name("posting-" + id),
      {
        role: "Engineer",
        company: "Edge " + id,
        city: "",
        work: "",
        pay: "",
        source: "",
        provider: "",
        externalId: "",
        url,
        canonical: url.slice(8),
        description: "",
        gaps: "",
        notes: "",
      },
      null,
      archived,
    );
    add(
      "application",
      name("application-" + id),
      {
        channel: "Direct",
        cv: "",
        referral: "",
        contact: "",
        step: "",
        followUp: "",
        offer: null,
      },
      name("posting-" + id),
    );
  };
  const interviewing = (id: string, days: number, archived = false) =>
    add(
      "stage",
      name(`stage-${id}-${days}`),
      { stage: "Interviewing", day: on(days), note: "" },
      name("application-" + id),
      archived,
    );
  job("first-before");
  interviewing("first-before", 3);
  interviewing("first-before", -1);
  job("first-inside");
  interviewing("first-inside", 0);
  interviewing("first-inside", -3, true);
  job("only-before");
  interviewing("only-before", -1);
  const round = (id: string, day: string, archived = false) =>
    add(
      "round",
      name("round-" + id),
      {
        title: "Edge " + id,
        day,
        time: "02:00",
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
      name("application-" + id),
      archived,
    );
  round("only-before", on(-90));
  round("first-before", on(5), true);
  job("closed", true);
  round("closed", on(1));
  // Preparation for an old round, in a block on the edge.
  const prep = block("prep", 0);
  add("prep", name("prep"), { entry: prep.id }, name("round-first-before"));
  // A study block from before, linked to a topic that is still in use.
  const study = block("study", -1);
  add("study", name("study"), { entry: study.id }, name("topic-in"));
  add("study", name("study-gone"), { entry: study.id }, name("topic-out"));
  records[records.length - 1].archived = true;

  // One entry of each sort on both sides, and without a day.
  for (const [where, day] of [
    ["before", on(-1)],
    ["on", on(0)],
    ["undated", ""],
  ])
    for (const status of ["Pending", "Done", "Skipped"] as const)
      for (const kind of [undefined, "goal", "routine", "custom"] as const)
        task(`${where}-${status}-${kind ?? "task"}`, day, {
          status,
          ...(kind && { kind }),
          ...(kind === "custom" && {
            timing: { minutes: 30, actual: 25, focused: true },
          }),
        });

  // Days that hold what the account of years leaves out by chance.
  const modes: Data["modes"] = {
    [on(-1)]: "Recovery",
    [on(0)]: "Minimum",
  };
  return { items, modes, records };
}

// What the forms suggest and what a search has to find, all of it old.
export function oldNames(day: string): Account {
  const records: Rec[] = [];
  const named = (title: string, i: number, days: number) =>
    records.push(
      record("drink", `old-drink-${i}-${days}`, {
        day: shift(day, days),
        time: "",
        title,
        ml: 300,
        sodium: i % 2 ? 0 : null,
        potassium: null,
        magnesium: null,
        note: "",
      }),
      record("supplement", `old-supplement-${i}-${days}`, {
        day: shift(day, days),
        time: "",
        title,
        quantity: i % 3 ? i : null,
        unit: "g",
        note: "",
      }),
    );
  for (let i = 0; i < 12; i++) named("Old " + i, i, -i);
  // The same one in other letters, and one that was removed.
  named("OLD 3", 3, 0);
  named("Never mind", 99, 1);
  records.push(
    ...records.splice(-2).map((r) => ({ ...r, archived: true }) as Rec),
  );
  // More text of one kind than fits on a page, much of it on the same day.
  const note = "Stiff in the morning and better after a walk. ".repeat(40);
  for (let i = 0; i < 1200; i++)
    records.push(
      record("symptom", "old-symptom-" + i, {
        day: shift(day, -(i % 7)),
        time: "",
        area: "Left knee",
        type: "Pain",
        severity: i % 3 ? i % 10 : null,
        when: "",
        entry: "",
        note,
      }),
    );
  const titles = [
    "Finish 100% of it",
    "Finish 100 of it",
    "Read snake_case notes",
    "Read snakeXcase notes",
    "Back\\slash",
    "ÉCOLE visit",
    "école letter",
    'It\'s "quoted"',
  ];
  return {
    modes: {},
    records,
    items: titles.map((title, i) => ({
      id: "old-name-" + i,
      title,
      area: "Create",
      date: i % 3 ? shift(day, -i) : "",
      time: "",
      status: "Done",
      note: i === 0 ? "Ends with marker" : i === 1 ? "marker first" : "",
    })),
  };
}
