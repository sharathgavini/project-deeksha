import { randomBytes } from "node:crypto";
process.env.ORIGIN = "http://127.0.0.1:" + (process.env.PORT || 3000);
process.env.DEMO = "1";
process.env.INVITE = randomBytes(12).toString("hex");
console.log("Disposable demo. Use invitation:", process.env.INVITE);
await import("../src/server.ts");

// npm run demo -- --sample adds one account filled with synthetic records.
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
  const { routine, day } = await import("../web/plan.ts");
  const { planFrom } = await import("../web/track.ts");
  const origin = process.env.ORIGIN;
  const password = randomBytes(9).toString("hex");
  let cookie = "";
  const call = async (path, body) => {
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
  cookie = joined.headers.get("set-cookie").split(";")[0];
  // Four weeks of logs up to today, and next week with only its fixed points, so
  // that a week can be planned.
  const { monday, shift, weekOf } = await import("../web/week.ts");
  const { defaults } = await import("../web/plan.ts");
  const start = monday(day());
  const [last, next] = [shift(start, -7), shift(start, 7)];
  const past = [-21, -14, -7, 0]
    .flatMap((days) => weekOf(shift(start, days)))
    .filter((d) => d < day())
    .flatMap((date, n) => {
      const i = n % 7;
      const slots = defaults(
        ["Work", "No ride", "Work", "No ride", "Work", "Long ride", "Rest"][i],
      );
      const office = {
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
  const items = [...past, ...routine(day(), "Normal")];
  const modes = {
    [shift(last, 2)]: "Minimum",
    [shift(start, 2)]: "Minimum",
    [shift(next, 1)]: "Minimum",
  };
  await call("save", { rev: 0, data: { items, modes } });
  await call("track", {
    rev: 1,
    changes: [
      ...sampleChanges(day()),
      ...sampleRoutine,
      ...sampleGym,
      ...sampleRehab,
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
    [
      [sampleGym, "Gym"],
      [sampleRehab, "Rehab"],
    ]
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
          ? [planFrom(records.at(-1), records, entry)]
          : [];
      }),
  );
  await call("track", { rev: 2, changes: plans });
  const cycling = (date) =>
    items.find((i) => i.date === date && /^(Cycling|Long ride)/.test(i.title));
  const training = sampleTraining(day()).map((r) =>
    r.kind === "ride" && cycling(r.body.day)?.status === "Done"
      ? { ...r, body: { ...r.body, entry: cycling(r.body.day).id } }
      : r,
  );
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
  // A second account in the same household, with a private log of its own.
  const own = cookie;
  const read = async () => (await call("read", {})).json();
  const { home } = await (await call("home", { action: "start" })).json();
  const { code } = await (await call("home", { action: "invite" })).json();
  const partnerPassword = randomBytes(9).toString("hex");
  cookie = "";
  cookie = (
    await call("join", {
      name: "partner",
      password: partnerPassword,
      invite: process.env.INVITE,
    })
  ).headers
    .get("set-cookie")
    .split(";")[0];
  const paired = await (await call("home", { action: "join", code })).json();
  const { shared, log } = sampleHome(day(), home.me, paired.home.me);
  await call("track", { rev: 0, changes: [log] });
  await call("share", {
    home: paired.home.id,
    rev: paired.home.rev,
    changes: shared,
  });
  // A few things already bought by the partner.
  const { groceries, tickId } = await import("../web/household.ts");
  const now = (await read()).home;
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
    });
  cookie = own;
  console.log("Sample account: sample / " + password);
  console.log("Partner account: partner / " + partnerPassword);
}
