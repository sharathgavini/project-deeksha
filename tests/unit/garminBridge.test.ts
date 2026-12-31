import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
const reader = readFileSync("scripts/nas/garmin.mjs", "utf8");
const fixture = `
globalThis.fetch=async(url,init)=>{
if(url!=="http://127.0.0.1:3000/mcp"||init.headers.Authorization!=="Bearer private-fixture")throw Error();
const {name,arguments:args}=JSON.parse(init.body).params;
const recovery=name==="get_recovery_for_date";
const recent=name==="get_recent_activities";
if(!recovery&&!recent&&name!=="get_activities_by_date_range")throw Error();
if("fields" in args || (recovery && args.source!=="auto"))throw Error();
const today=new Date(Date.now()+19800000).toISOString().slice(0,10);
const data=recovery?{date:args.date,sleep:{sleep_score:85},hrv:{last_night_avg:52},body_battery:{high:71,low:9},note:"private-fixture"}:recent?{activities:[{id:"123",date:today,type:"duplicate"},{id:"456",date:today,type:"walking",gps:"private-fixture"},{id:"789",date:"2001-01-01",type:"old"}]}:{total_matches:1,activities:[{id:123,date:args.start_date,type:"cycling",gps:"private-fixture"}]};
const response=JSON.stringify({id:1,result:{structuredContent:data}});
return recovery?new Response("event: message\\ndata: "+response+"\\n\\n",{headers:{"content-type":"text/event-stream"}}):new Response(response);
};
`;
test("local Garmin bridge reads SSE and JSON, strips private fields and aborts on incomplete responses", () => {
  const run = (mock: string, start = "", end = "") =>
    spawnSync(process.execPath, ["--input-type=module"], {
      input: mock + reader,
      encoding: "utf8",
      env: {
        ...process.env,
        PORT: "3000",
        GARMIN_FROM: start,
        GARMIN_TO: end,
        MCP_BEARER_TOKEN: "private-fixture",
      },
    });
  const good = run(fixture);
  assert.equal(good.status, 0);
  assert.equal(JSON.parse(good.stdout).days.length, 7);
  assert.doesNotMatch(good.stdout + good.stderr, /private-fixture/);
  const packet = JSON.parse(good.stdout);
  assert.equal(packet.days[0].body_battery.body_battery_high, 71);
  assert.deepEqual(
    packet.activities.map((a: { id: unknown; type: string }) => [
      String(a.id),
      a.type,
    ]),
    [
      ["123", "cycling"],
      ["456", "walking"],
    ],
  );
  const leap = run(fixture, "2024-02-28", "2024-03-01");
  assert.equal(leap.status, 0);
  assert.deepEqual(
    JSON.parse(leap.stdout).days.map((d: { date: string }) => d.date),
    ["2024-02-28", "2024-02-29", "2024-03-01"],
  );
  for (const [from, to] of [
    ["2024-02-30", "2024-03-01"],
    ["2024-01-01", "2024-01-08"],
    ["2024-03-02", "2024-03-01"],
    ["2024-03-02", ""],
    ["2099-03-02", "2099-03-03"],
  ]) {
    const invalid = run(fixture, from, to);
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, "");
  }
  assert.equal(JSON.parse(leap.stdout).activities.length, 1);
  const empty = run(
    fixture
      .replace("sleep_score:85", "")
      .replace("last_night_avg:52", "")
      .replace("high:71,low:9", "")
      .replace(
        /total_matches:1,activities:\[.*?\]/,
        "total_matches:0,activities:[]",
      ),
    "2024-02-28",
    "2024-03-01",
  );
  assert.equal(empty.status, 1);
  assert.equal(empty.stdout, "");
  assert.match(empty.stderr, /no readings from 2024-02-28 to 2024-03-01/);
  const failed = run(fixture.replace("total_matches:1", "total_matches:2"));
  assert.equal(failed.status, 1);
  assert.equal(failed.stdout, "");
});
test("setup checks tool availability without requesting any health records", () => {
  const probe = (last: string) =>
    spawnSync(process.execPath, ["--input-type=module", "-", "check"], {
      encoding: "utf8",
      env: { ...process.env, MCP_BEARER_TOKEN: "private-fixture" },
      input:
        `globalThis.fetch=async(url,init)=>{
 const {method,params}=JSON.parse(init.body);
 if(method!=="tools/list")throw Error();
 return Response.json({id:1,result:params.cursor?{tools:[{name:"${last}"}]}:{tools:[{name:"get_recovery_for_date"},{name:"get_recent_activities"}],nextCursor:"next"}});
 };\n` + reader,
    });
  const ok = probe("get_activities_by_date_range");
  assert.equal(ok.status, 0);
  assert.equal(ok.stdout, "");
  assert.equal(probe("unrelated").status, 1);
});
