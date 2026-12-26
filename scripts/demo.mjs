import { randomBytes } from "node:crypto";
process.env.ORIGIN = "http://127.0.0.1:" + (process.env.PORT || 3000);
process.env.DEMO = "1";
process.env.INVITE = randomBytes(12).toString("hex");
console.log("Disposable demo. Use invitation:", process.env.INVITE);
await import("../src/server.ts");

// npm run demo -- --sample adds one account filled with synthetic records.
if (process.argv.includes("--sample")) {
  const { sampleChanges, sampleRoutine, sampleGym, sampleRehab } =
    await import("./sample.ts");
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
  // Two weeks of logs up to today, and next week with only its fixed points, so
  // that a week can be planned.
  const { monday, shift, weekOf } = await import("../web/week.ts");
  const { defaults } = await import("../web/plan.ts");
  const start = monday(day());
  const [last, next] = [shift(start, -7), shift(start, 7)];
  const past = [...weekOf(last), ...weekOf(start)]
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
  const plans = [
    [sampleGym, "Gym", day()],
    [sampleRehab, "Rehab", day()],
    [sampleGym, "Gym", last],
    [sampleRehab, "Rehab", shift(last, 1)],
    [sampleGym, "Gym", start],
    [sampleRehab, "Rehab", shift(start, 1)],
  ]
    .filter(([, , date], i) => i < 4 || date < day())
    .map(([records, block, date]) =>
      planFrom(
        records.at(-1),
        records,
        items.find((i) => i.date === date && i.title.startsWith(block)),
      ),
    );
  await call("track", { rev: 2, changes: plans });
  console.log("Sample account: sample / " + password);
}
