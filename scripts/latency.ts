// Run on a LAN client. Credentials belong to a synthetic account only.
import { monday, shift, today } from "../src/dates.ts";

const origin = process.env.ORIGIN ?? "";
if (
  !origin ||
  !(origin.startsWith("https://") || origin === "http://127.0.0.1:3000") ||
  new URL(origin).origin !== origin ||
  !process.env.TEST_USER ||
  !process.env.TEST_PASSWORD
)
  throw Error(
    "Specify ORIGIN, TEST_USER and TEST_PASSWORD for a synthetic account",
  );
let cookie = "";
// What a page starts with.
const from = shift(monday(today()), -49);
async function post(path: string, body = {}) {
  const res = await fetch(origin + path, {
    method: "POST",
    redirect: "error",
    headers: { origin, cookie, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw Error(path + " failed: " + res.status);
  await res.arrayBuffer();
  return res;
}
cookie =
  (
    await post("/login", {
      name: process.env.TEST_USER,
      password: process.env.TEST_PASSWORD,
    })
  ).headers
    .get("set-cookie")
    ?.split(";")[0] ?? "";
if (!cookie) throw Error("No session cookie");
try {
  const times: number[] = [];
  await post("/read", { from });
  for (let i = 0; i < 30; i++) {
    const start = performance.now();
    await post("/read", { from });
    times.push(performance.now() - start);
    await new Promise((done) => setTimeout(done, 500));
  }
  times.sort((a, b) => a - b);
  console.log("30 planner reads in ms", {
    p50: times[14].toFixed(1),
    p95: times[28].toFixed(1),
    max: times[29].toFixed(1),
  });
} finally {
  await post("/logout");
}
