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
  const items = routine(day(), "Normal");
  await call("save", { rev: 0, data: { items, modes: {} } });
  await call("track", {
    rev: 1,
    changes: [
      ...sampleChanges(day()),
      ...sampleRoutine,
      ...sampleGym,
      ...sampleRehab,
    ],
  });
  const plans = [
    [sampleGym, "Gym"],
    [sampleRehab, "Rehab"],
  ].map(([records, block]) =>
    planFrom(
      records.at(-1),
      records,
      items.find((i) => i.title.startsWith(block)),
    ),
  );
  await call("track", { rev: 2, changes: plans });
  console.log("Sample account: sample / " + password);
}
