import { randomBytes } from "node:crypto";
import type { Account } from "../src/contracts/api.ts";
import type { Home } from "../src/contracts/household.ts";
import type { Data, Item } from "../src/contracts/plan.ts";
import type { Rec } from "../src/contracts/records.ts";

process.env.ORIGIN = "http://127.0.0.1:" + (process.env.PORT || 3000);
process.env.DEMO = "1";
process.env.INVITE = randomBytes(12).toString("hex");
console.log("Disposable demo. Use invitation:", process.env.INVITE);
await import("../src/server.ts");

// npm run demo -- --sample adds two accounts that share a
// household, filled with synthetic records.
if (process.argv.includes("--sample")) {
  const {
    sampleChanges,
    sampleRoutine,
    sampleGym,
    sampleRehab,
    sampleLogs,
    sampleTraining,
    sampleFood,
    sampleHome,
  } = await import("./sample.ts");
  const { sampleContent } = await import("./sampleContent.ts");
  const { routine, defaults } =
    await import("../web/features/planner/schedule.ts");
  const { day, monday, shift, weekOf } = await import("../web/shared/dates.ts");
  const { planFrom } = await import("../web/features/agenda/routines.ts");
  const origin = process.env.ORIGIN;
  const password = randomBytes(9).toString("hex");
  let cookie = "";
  const call = async (path: string, body: object) => {
    const r = await fetch(origin + "/" + path, {
      method: "POST",
      headers: { origin, "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw Error(path + " failed with " + r.status);
    return r;
  };
  const joined = await call("join", {
    name: "sample",
    password,
    invite: process.env.INVITE,
  });
  const sessionOf = (answer: Response) =>
    answer.headers.get("set-cookie")!.split(";")[0];
  cookie = sessionOf(joined);
  // Four weeks of logs up to today, and next week with only its fixed points, so
  // that a week can be planned.
  const start = monday(day());
  const [last, next] = [shift(start, -7), shift(start, 7)];
  const past = [-21, -14, -7, 0]
    .flatMap((days) => weekOf(shift(start, days)))
    .filter((d) => d < day())
    .flatMap((date, n): Item[] => {
      const i = n % 7;
      const slots = defaults(
        (
          [
            "Work",
            "No ride",
            "Work",
            "No ride",
            "Work",
            "Long ride",
            "Rest",
          ] as const
        )[i],
      );
      const office: Item = {
        id: "office-" + date,
        title: "Office",
        area: "Planner",
        date,
        time: "10:30",
        status: "Pending",
        note: "",
        kind: "block",
        timing: { minutes: 420 },
      };
      return [
        ...routine(date, i === 2 ? "Minimum" : "Normal", [], slots),
        ...(i < 5 ? [office] : []),
      ].map((item) => ({
        ...item,
        status: i === 3 ? "Skipped" : "Done",
        note: item.title === "Office" ? "Synthetic log" : "",
      }));
    });
  for (const block of past)
    if (block.area === "Learn" && block.timing && block.status === "Done") {
      block.timing = {
        ...block.timing,
        actual: Math.min(
          block.timing.minutes,
          60 + (Number(block.date.slice(-2)) % 4) * 10,
        ),
        focused: true,
      };
    }
  const items: Item[] = [...past, ...routine(day(), "Normal")];
  for (let i = 1; i <= 52; i += 3)
    items.push({
      id: "sample-edit-" + i,
      title: "Edit short film",
      area: "Create",
      date: day(-i),
      time: "15:00",
      status: "Done",
      note: "",
      kind: "block",
      timing: { minutes: 60, actual: 30 + (i % 5) * 10 },
    });
  const modes: Data["modes"] = {
    [shift(last, 2)]: "Minimum",
    [shift(start, 2)]: "Minimum",
    [shift(next, 1)]: "Minimum",
  };
  await call("save", { rev: 0, data: { items, modes } });
  await call("track", {
    rev: 1,
    changes: [
      ...sampleChanges(day()),
      {
        kind: "weeklyTarget",
        id: "weeklyTarget-" + monday(day()),
        parent: null,
        archived: false,
        body: {
          day: monday(day()),
          targets: { cycling: 75, focus: 6 },
          exercise: "",
        },
      },
      ...sampleRoutine,
      ...sampleGym,
      ...sampleRehab,
      ...sampleContent((days) => shift(day(), days)),
      {
        kind: "round",
        id: "northstar-manager",
        parent: "northstar-referral",
        archived: false,
        body: {
          title: "Hiring manager",
          day: shift(next, 2),
          time: "09:30",
          zone: "Asia/Kolkata",
          minutes: 45,
          link: "",
          interviewer: "",
          prep: "",
          outcome: "Scheduled",
          questions: "",
          feedback: "",
          mistakes: "",
        },
      },
    ],
  });
  // Gym on Monday, Wednesday and Friday, and rehab on the other days.
  const plans = [...new Set(items.map((i) => i.date))].sort().flatMap((date) =>
    (
      [
        [sampleGym, "Gym"],
        [sampleRehab, "Rehab"],
      ] as const
    )
      .filter(
        ([, block]) =>
          date === day() ||
          [1, 3, 5].includes(new Date(date).getUTCDay()) === (block === "Gym"),
      )
      .flatMap(([records, block]) => {
        const entry = items.find(
          (i) => i.date === date && i.title.startsWith(block),
        );
        return entry && entry.status !== "Skipped"
          ? [planFrom(records.at(-1) as Rec<"routine">, records, entry)]
          : [];
      }),
  );
  await call("track", { rev: 2, changes: plans });
  const cycling = (date: string) =>
    items.find((i) => i.date === date && /^(Cycling|Long ride)/.test(i.title));
  const training = sampleTraining(day()).map((r) => {
    if (r.kind !== "ride") return r;
    const ridden = cycling(r.body.day);
    return ridden?.status === "Done"
      ? { ...r, body: { ...r.body, entry: ridden.id } }
      : r;
  });
  const targets = [day(-1), day()].flatMap((date) => {
    const entry = cycling(date);
    return entry
      ? [
          {
            kind: "rideTarget",
            id: "sample-target-" + date,
            parent: null,
            archived: false,
            body: {
              entry: entry.id,
              day: date,
              km: 25,
              minutes: 60,
              power: 140,
              note: "Steady. Keep the last ten minutes easy.",
            },
          },
        ]
      : [];
  });
  await call("track", {
    rev: 3,
    changes: [
      ...training,
      ...targets,
      ...sampleLogs(plans.filter((p) => p.body.day < day())),
    ],
  });
  await call("track", { rev: 4, changes: sampleFood(day()) });
  const historyTopic: Rec<"topic"> = {
    kind: "topic",
    id: "sample-weekly-study",
    parent: null,
    archived: false,
    body: {
      subject: "System design",
      title: "Queue delivery",
      cue: "Describe retries",
      learned: day(-65),
      minutes: 20,
      confidence: null,
      notebook: "",
      link: "",
      mistakes: "",
    },
  };
  const { missingLessons } = await import("../web/features/learn/interview.ts");
  const progress: Rec[] = [historyTopic, ...missingLessons([])];
  for (let i = 0; i < 56; i++) {
    const date = day(-i);
    progress.push({
      kind: "log",
      id: "sample-recall-" + i,
      parent: historyTopic.id,
      archived: false,
      body: {
        type: "Recall",
        day: date,
        time: i % 2 ? "09:10" : "18:15",
        direction: "Cue to term",
        passed: i % 5 !== 1 && i % 7 !== 4,
        independent: true,
        minutes: 5,
        note: "",
      },
    });
    if (i >= 28 && i % 3 === 0)
      progress.push({
        kind: "ride",
        id: "sample-ride-" + i,
        parent: null,
        archived: false,
        body: {
          day: date,
          time: "06:00",
          km: 20 + (i % 11),
          minutes: 60,
          power: 130,
          entry: "",
          note: "",
        },
      });
    if (i >= 21)
      progress.push({
        kind: "sleep",
        id: "sleep-" + date,
        parent: null,
        archived: false,
        body: {
          day: date,
          minutes: 400 + ((i * 19) % 74),
          bed: "",
          wake: "",
          quality: null,
          note: "",
        },
      });
    progress.push({
      kind: "checkin",
      id: "checkin-" + date,
      parent: null,
      archived: false,
      body: {
        day: date,
        kg: Math.round((78.2 + i * 0.06 + Math.sin(i * 0.65) * 0.6) * 10) / 10,
        life: i % 7 === 0 ? 65 - (5 * i) / 7 : null,
        foodComplete: i > 0 && i < 14 && i !== 4,
        dayType: "",
      },
    });
  }
  for (const [metric, base, target] of [
    ["weight", 85, 75],
    ["life", 0, 100],
    ["focus", 2, 9],
    ["learning", 60, 90],
  ] as const) {
    progress.push({
      kind: "milestone",
      id: "sample-" + metric,
      parent: null,
      archived: false,
      body: {
        metric,
        start: base,
        target,
        from: day(-70),
        due: day(70),
        exercise: "",
      },
    });
  }
  await call("track", { rev: 5, changes: progress });
  // A second account in the same household, with a private log of its own.
  const own = cookie;
  const read = async (): Promise<Account> =>
    (await call("read", { from: "0001-01-01" })).json();
  type Joined = { home: Home };
  const { home }: Joined = await (
    await call("home", { action: "start" })
  ).json();
  const { code } = await (await call("home", { action: "invite" })).json();
  const partnerPassword = randomBytes(9).toString("hex");
  cookie = "";
  cookie = sessionOf(
    await call("join", {
      name: "partner",
      password: partnerPassword,
      invite: process.env.INVITE,
    }),
  );
  const paired: Joined = await (
    await call("home", { action: "join", code })
  ).json();
  const { shared, log } = sampleHome(day(), home.me, paired.home.me);
  await call("track", { rev: 0, changes: [log] });
  await call("share", {
    home: paired.home.id,
    rev: paired.home.rev,
    changes: shared,
  });
  // A few things already bought by the partner.
  const { groceries, tickId } =
    await import("../web/features/household/groceryLines.ts");
  const now = (await read()).home!;
  for (const line of groceries(now, start).slice(0, 3))
    await call("tick", {
      home: now.id,
      id: tickId(start, line),
      body: {
        week: start,
        done: true,
        quantity: line.quantity,
        unknown: line.unknown,
      },
      client: "sample",
      n: 1,
    });
  cookie = own;
  console.log("Sample account: sample / " + password);
  console.log("Partner account: partner / " + partnerPassword);
}
