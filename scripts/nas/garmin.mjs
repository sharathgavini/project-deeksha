// Run over stdin inside garmin-mcp (Node 20). Its bearer token stays there.
// Only the normalized allowlist below crosses to the Deeksha importer.
const endpoint =
  "http://127.0.0.1:" + Number(process.env.PORT ?? 3000) + "/mcp";
async function request(method, params) {
  const token = process.env.MCP_BEARER_TOKEN;
  if (!token) throw Error();
  const response = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params,
    }),
  });
  if (!response.ok) throw Error();
  let raw = "";
  const decoder = new TextDecoder();
  for await (const chunk of response.body) {
    raw += decoder.decode(chunk, { stream: true });
    if (raw.length > 2000000) throw Error();
  }
  raw += decoder.decode();
  const reply = response.headers
    .get("content-type")
    ?.includes("text/event-stream")
    ? raw
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => JSON.parse(line.slice(5)))
        .find((r) => r.id === 1)
    : JSON.parse(raw);
  if (reply?.id !== 1 || !reply.result || reply.result.isError) throw Error();
  return reply.result;
}

async function checkTools() {
  const required = new Set([
    "get_recovery_for_date",
    "get_activities_by_date_range",
    "get_recent_activities",
  ]);
  let cursor;
  for (let page = 0; page < 10; page++) {
    const result = await request("tools/list", { cursor });
    for (const tool of result.tools) required.delete(tool.name);
    if (!required.size) return;
    cursor = result.nextCursor;
    if (!cursor) break;
  }
  throw Error();
}

async function call(name, args) {
  const result = await request("tools/call", { name, arguments: args });
  const data = result.structuredContent ?? JSON.parse(result.content[0].text);
  if (!data || data.error) throw Error();
  return data;
}
async function readWindow() {
  const ms = 86400000;
  const iso = (stamp) => new Date(stamp).toISOString().slice(0, 10);
  const today = iso(Date.now() + 19800000);
  const from = process.env.GARMIN_FROM || "",
    to = process.env.GARMIN_TO || "";
  if (Boolean(from) !== Boolean(to)) throw Error();
  const last = Date.parse(to || today);
  const first = from ? Date.parse(from) : last - 6 * ms;
  if (
    (from &&
      (iso(first) !== from ||
        iso(last) !== to ||
        from < "2000-01-01" ||
        to > today)) ||
    first > last ||
    last - first > 6 * ms
  )
    throw Error();
  const dates = Array.from({ length: 1 + (last - first) / ms }, (_, i) =>
    iso(first + i * ms),
  );
  const days = [];
  for (const date of dates) {
    // The archive grows only on a backfill. "auto" also finds recent days.
    const r = await call("get_recovery_for_date", {
      date,
      include_readings: false,
      source: "auto",
    });
    if (r.date !== date || !r.sleep || !r.hrv) throw Error();
    const b = r.body_battery;
    const s = r.stress;
    days.push({
      date,
      sleep: {
        sleep_duration_seconds: r.sleep.sleep_duration_seconds,
        sleep_score: r.sleep.sleep_score,
        deep_sleep_seconds: r.sleep.deep_sleep_seconds,
        light_sleep_seconds: r.sleep.light_sleep_seconds,
        rem_sleep_seconds: r.sleep.rem_sleep_seconds,
        awake_sleep_seconds: r.sleep.awake_sleep_seconds,
        nap_time_seconds: r.sleep.nap_time_seconds,
        avg_sleep_stress: r.sleep.avg_sleep_stress,
        avg_heart_rate: r.sleep.avg_heart_rate,
        avg_spo2: r.sleep.avg_spo2,
        lowest_spo2: r.sleep.lowest_spo2,
        avg_respiration: r.sleep.avg_respiration,
        body_battery_change: r.sleep.body_battery_change,
        sleep_need: r.sleep.sleep_need
          ? {
              actual: r.sleep.sleep_need.actual,
              baseline: r.sleep.sleep_need.baseline,
            }
          : undefined,
      },
      hrv: {
        avg_overnight_hrv: r.hrv.avg_overnight_hrv,
        last_night_avg: r.hrv.last_night_avg,
        last_night_5min_high: r.hrv.last_night_5min_high,
        weekly_avg: r.hrv.weekly_avg,
        min_hrv: r.hrv.min_hrv,
        max_hrv: r.hrv.max_hrv,
        hrv_status: r.hrv.hrv_status,
      },
      body_battery: {
        body_battery_high:
          b?.body_battery_high ??
          b?.max_body_battery ??
          b?.high ??
          b?.body_battery,
        low: b?.low,
        morning: b?.morning,
        evening: b?.evening,
      },
      stress: s ? { max_stress: s.max_stress } : undefined,
      resting_hr: r.resting_hr,
      avg_stress: r.avg_stress,
      training_readiness: r.training_readiness,
      recovery_hours: r.recovery_hours,
      acute_load: r.acute_load,
    });
  }
  const a = await call("get_activities_by_date_range", {
    start_date: dates[0],
    end_date: dates.at(-1),
    limit: 500,
    include_details: false,
    include_stream_availability: false,
  });
  if (!Array.isArray(a.activities) || a.total_matches !== a.activities.length)
    throw Error();
  // The date-range tool never reads recent data, so merge that in by ID.
  const found = new Map();
  if (Date.parse(today) - last < 30 * ms) {
    const recent = await call("get_recent_activities", { days: 30 });
    if (!Array.isArray(recent.activities)) throw Error();
    for (const r of recent.activities)
      if (dates.includes(String(r.date).slice(0, 10)))
        found.set(String(r.id), r);
  }
  for (const r of a.activities) found.set(String(r.id), r);
  const activities = [...found.values()].map(
    ({
      id,
      date,
      type,
      sport_category,
      duration_seconds,
      distance_meters,
      avg_hr,
    }) => ({
      id,
      date,
      type: typeof type === "string" ? type : sport_category,
      duration_seconds,
      distance_meters,
      avg_hr,
    }),
  );
  if (
    !activities.length &&
    !days.some((d) =>
      [
        d.sleep.sleep_duration_seconds,
        d.hrv.avg_overnight_hrv,
        d.hrv.last_night_avg,
        d.body_battery.body_battery_high,
        d.resting_hr,
        d.avg_stress,
        d.training_readiness,
        d.recovery_hours,
        d.acute_load,
      ].some(Number.isFinite),
    )
  ) {
    console.error(
      "Garmin has no readings from " +
        dates[0] +
        " to " +
        dates.at(-1) +
        ". The service answered, but neither its archive nor its recent data covers these days.",
    );
    process.exitCode = 1;
    return;
  }
  process.stdout.write(JSON.stringify({ days, activities }));
}
try {
  if (process.argv[2] === "check") await checkTools();
  else await readWindow();
} catch {
  console.error(
    "Garmin read failed. Check MCP_BEARER_TOKEN and Garmin service status.",
  );
  process.exitCode = 1;
}
